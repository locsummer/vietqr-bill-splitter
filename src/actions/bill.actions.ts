"use server";

import crypto from "node:crypto";
import { and, eq, notInArray } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { bills, itemAssignments, items, participants } from "@/db/schema";
import { calculateBill } from "@/lib/calculator";
import {
  billFormSchema,
  MAX_BILL_AMOUNT,
  togglePaidInputSchema,
  updateBillInputSchema,
  type BillFormInput,
  type BillFormValues,
  type TogglePaidInput,
  type UpdateBillInput,
} from "@/lib/validation";

export type ActionErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "CONFLICT"
  | "INTERNAL_ERROR";

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: ActionErrorCode;
      error: string;
      fieldErrors?: Record<string, string[]>;
    };

const SLUG_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const SLUG_LENGTH = 8;
const MAX_SLUG_RETRIES = 5;

const generateSlug = customAlphabet(SLUG_ALPHABET, SLUG_LENGTH);

function generateEditSecret(): string {
  // 16 random bytes => 32 lowercase hex characters (128-bit entropy)
  return crypto.randomBytes(16).toString("hex");
}

function isTimingSafeEqual(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  return err.code === "23505" || err.cause?.code === "23505";
}

function formatNumeric(value: number): string {
  return value.toFixed(2);
}

function validateServerCalculation(data: BillFormValues): string | null {
  const calcResult = calculateBill({
    participants: data.participants.map((p) => ({ id: p.id, name: p.name })),
    items: data.items.map((item, idx) => ({
      id: item.id ?? `item-${idx}`,
      name: item.name,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      assignments: item.assignments,
    })),
    taxPercent: data.taxPercent,
    serviceFeePercent: data.serviceFeePercent,
    discountValue: data.discountValue,
    discountType: data.discountType,
    roundingMode: data.roundingMode,
  });

  if (calcResult.unassignedItemIds.length > 0) {
    return "Có món ăn chưa được phân bổ cho thành viên nào.";
  }

  if (
    !Number.isFinite(calcResult.grandTotal) ||
    calcResult.grandTotal < 0 ||
    !Number.isFinite(calcResult.totalCollected) ||
    calcResult.totalCollected < 0
  ) {
    return "Tổng tiền hóa đơn không hợp lệ.";
  }

  if (
    calcResult.grandTotal > MAX_BILL_AMOUNT ||
    calcResult.totalCollected > MAX_BILL_AMOUNT
  ) {
    return "Tổng tiền hóa đơn sau thuế/phí vượt quá giới hạn 1 tỷ VNĐ.";
  }

  return null;
}

function validationErrorResult<T>(
  fieldErrors: Record<string, string[] | undefined>,
  fallbackMessage = "Dữ liệu hóa đơn chưa hợp lệ. Vui lòng kiểm tra lại."
): ActionResult<T> {
  const cleaned: Record<string, string[]> = {};
  let firstMessage = fallbackMessage;

  for (const [key, messages] of Object.entries(fieldErrors)) {
    if (messages && messages.length > 0) {
      cleaned[key] = messages;
      if (firstMessage === fallbackMessage) {
        firstMessage = messages[0];
      }
    }
  }

  return {
    ok: false,
    code: "VALIDATION_ERROR",
    error: firstMessage,
    fieldErrors: cleaned,
  };
}

/**
 * Creates a new bill along with its participants, items, and item assignments
 * inside a single PostgreSQL transaction. Returns `{ slug, editSecret }` so the
 * creator can save `editSecret` to `localStorage`.
 */
export async function createBillAction(
  input: BillFormInput
): Promise<ActionResult<{ slug: string; editSecret: string }>> {
  const parsed = billFormSchema.safeParse(input);
  if (!parsed.success) {
    return validationErrorResult(parsed.error.flatten().fieldErrors);
  }

  const data = parsed.data;
  const calcError = validateServerCalculation(data);
  if (calcError) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: calcError,
    };
  }

  const db = getDb();
  const editSecret = generateEditSecret();

  for (let attempt = 0; attempt < MAX_SLUG_RETRIES; attempt++) {
    const slug = generateSlug();
    try {
      await db.transaction(async (tx) => {
        const [insertedBill] = await tx
          .insert(bills)
          .values({
            slug,
            title: data.title,
            bankBin: data.bankBin,
            accountNo: data.accountNo,
            accountName: data.accountName ? data.accountName : null,
            taxPercent: formatNumeric(data.taxPercent),
            serviceFeePercent: formatNumeric(data.serviceFeePercent),
            discountValue: data.discountValue,
            discountType: data.discountType,
            roundingMode: data.roundingMode,
            editSecret,
          })
          .returning({ id: bills.id });

        const insertedParticipants = await tx
          .insert(participants)
          .values(
            data.participants.map((p) => ({
              billId: insertedBill.id,
              name: p.name,
              isPaid: false,
              paidAt: null,
            }))
          )
          .returning({ id: participants.id });

        const participantIdMap = new Map<string, string>();
        data.participants.forEach((p, idx) => {
          participantIdMap.set(p.id, insertedParticipants[idx].id);
        });

        const insertedItems = await tx
          .insert(items)
          .values(
            data.items.map((item) => ({
              billId: insertedBill.id,
              name: item.name,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
            }))
          )
          .returning({ id: items.id });

        const assignmentRows = data.items.flatMap((item, itemIdx) => {
          const dbItemId = insertedItems[itemIdx].id;
          return item.assignments.map((assignment) => {
            const dbParticipantId = participantIdMap.get(
              assignment.participantId
            );
            if (!dbParticipantId) {
              throw new Error("Participant mapping mismatch during bill create");
            }
            return {
              itemId: dbItemId,
              participantId: dbParticipantId,
              shareWeight: formatNumeric(assignment.shareWeight),
            };
          });
        });

        if (assignmentRows.length > 0) {
          await tx.insert(itemAssignments).values(assignmentRows);
        }
      });

      return {
        ok: true,
        data: { slug, editSecret },
      };
    } catch (error) {
      if (isUniqueConstraintError(error) && attempt < MAX_SLUG_RETRIES - 1) {
        continue;
      }
      console.error("[createBillAction] Failed to create bill:", error);
      return {
        ok: false,
        code: isUniqueConstraintError(error) ? "CONFLICT" : "INTERNAL_ERROR",
        error: "Không thể tạo hóa đơn lúc này. Vui lòng thử lại.",
      };
    }
  }

  return {
    ok: false,
    code: "CONFLICT",
    error: "Không thể tạo mã hóa đơn duy nhất. Vui lòng thử lại.",
  };
}

/**
 * Updates an entire bill (metadata, participants, items, assignments) in a single
 * transaction after verifying `editSecret` with constant-time comparison.
 * Preserves `isPaid` and `paidAt` for existing participants matched by `id`.
 */
export async function updateBillAction(
  input: UpdateBillInput
): Promise<ActionResult<{ slug: string }>> {
  const parsed = updateBillInputSchema.safeParse(input);
  if (!parsed.success) {
    return validationErrorResult(parsed.error.flatten().fieldErrors);
  }

  const { slug, editSecret, data } = parsed.data;
  const calcError = validateServerCalculation(data);
  if (calcError) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      error: calcError,
    };
  }

  const db = getDb();

  try {
    const txResult = await db.transaction<ActionResult<{ slug: string }>>(
      async (tx) => {
        const [existingBill] = await tx
          .select({
            id: bills.id,
            editSecret: bills.editSecret,
          })
          .from(bills)
          .where(eq(bills.slug, slug))
          .limit(1);

        if (!existingBill) {
          return {
            ok: false,
            code: "NOT_FOUND",
            error: "Không tìm thấy hóa đơn.",
          };
        }

        if (!isTimingSafeEqual(editSecret, existingBill.editSecret)) {
          return {
            ok: false,
            code: "FORBIDDEN",
            error: "Bạn không có quyền chỉnh sửa hóa đơn này.",
          };
        }

        const existingParticipants = await tx
          .select({ id: participants.id })
          .from(participants)
          .where(eq(participants.billId, existingBill.id));

        const existingParticipantIdSet = new Set(
          existingParticipants.map((p) => p.id)
        );

        await tx
          .update(bills)
          .set({
            title: data.title,
            bankBin: data.bankBin,
            accountNo: data.accountNo,
            accountName: data.accountName ? data.accountName : null,
            taxPercent: formatNumeric(data.taxPercent),
            serviceFeePercent: formatNumeric(data.serviceFeePercent),
            discountValue: data.discountValue,
            discountType: data.discountType,
            roundingMode: data.roundingMode,
          })
          .where(eq(bills.id, existingBill.id));

        // Clear existing items (cascades to item_assignments) before re-syncing
        await tx.delete(items).where(eq(items.billId, existingBill.id));

        const keptParticipants = data.participants.filter((p) =>
          existingParticipantIdSet.has(p.id)
        );
        const newParticipants = data.participants.filter(
          (p) => !existingParticipantIdSet.has(p.id)
        );
        const keptIds = keptParticipants.map((p) => p.id);

        if (keptIds.length > 0) {
          await tx
            .delete(participants)
            .where(
              and(
                eq(participants.billId, existingBill.id),
                notInArray(participants.id, keptIds)
              )
            );
        } else {
          await tx
            .delete(participants)
            .where(eq(participants.billId, existingBill.id));
        }

        const participantIdMap = new Map<string, string>();

        // Update names for kept participants while preserving `isPaid` and `paidAt`
        for (const p of keptParticipants) {
          await tx
            .update(participants)
            .set({ name: p.name })
            .where(
              and(
                eq(participants.id, p.id),
                eq(participants.billId, existingBill.id)
              )
            );
          participantIdMap.set(p.id, p.id);
        }

        if (newParticipants.length > 0) {
          const insertedNewParticipants = await tx
            .insert(participants)
            .values(
              newParticipants.map((p) => ({
                billId: existingBill.id,
                name: p.name,
                isPaid: false,
                paidAt: null,
              }))
            )
            .returning({ id: participants.id });

          newParticipants.forEach((p, idx) => {
            participantIdMap.set(p.id, insertedNewParticipants[idx].id);
          });
        }

        const insertedItems = await tx
          .insert(items)
          .values(
            data.items.map((item) => ({
              billId: existingBill.id,
              name: item.name,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
            }))
          )
          .returning({ id: items.id });

        const assignmentRows = data.items.flatMap((item, itemIdx) => {
          const dbItemId = insertedItems[itemIdx].id;
          return item.assignments.map((assignment) => {
            const dbParticipantId = participantIdMap.get(
              assignment.participantId
            );
            if (!dbParticipantId) {
              throw new Error("Participant mapping mismatch during bill update");
            }
            return {
              itemId: dbItemId,
              participantId: dbParticipantId,
              shareWeight: formatNumeric(assignment.shareWeight),
            };
          });
        });

        if (assignmentRows.length > 0) {
          await tx.insert(itemAssignments).values(assignmentRows);
        }

        return {
          ok: true,
          data: { slug },
        };
      }
    );

    if (txResult.ok) {
      revalidatePath(`/b/${slug}`);
      revalidatePath(`/b/${slug}/edit`);
    }

    return txResult;
  } catch (error) {
    console.error("[updateBillAction] Failed to update bill:", error);
    return {
      ok: false,
      code: "INTERNAL_ERROR",
      error: "Không thể cập nhật hóa đơn lúc này. Vui lòng thử lại.",
    };
  }
}

/**
 * Toggles a participant's payment status (`isPaid` & `paidAt`) after verifying
 * the bill's `editSecret` and ensuring the participant belongs to that bill.
 */
export async function togglePaidStatusAction(
  input: TogglePaidInput
): Promise<
  ActionResult<{ participantId: string; isPaid: boolean; paidAt: Date | null }>
> {
  const parsed = togglePaidInputSchema.safeParse(input);
  if (!parsed.success) {
    return validationErrorResult(parsed.error.flatten().fieldErrors);
  }

  const { slug, participantId, isPaid, editSecret } = parsed.data;
  const db = getDb();

  try {
    const [existingBill] = await db
      .select({
        id: bills.id,
        editSecret: bills.editSecret,
      })
      .from(bills)
      .where(eq(bills.slug, slug))
      .limit(1);

    if (!existingBill) {
      return {
        ok: false,
        code: "NOT_FOUND",
        error: "Không tìm thấy hóa đơn.",
      };
    }

    if (!isTimingSafeEqual(editSecret, existingBill.editSecret)) {
      return {
        ok: false,
        code: "FORBIDDEN",
        error: "Bạn không có quyền cập nhật trạng thái thanh toán của hóa đơn này.",
      };
    }

    const paidAt = isPaid ? new Date() : null;
    const [updated] = await db
      .update(participants)
      .set({ isPaid, paidAt })
      .where(
        and(
          eq(participants.id, participantId),
          eq(participants.billId, existingBill.id)
        )
      )
      .returning({
        id: participants.id,
        isPaid: participants.isPaid,
        paidAt: participants.paidAt,
      });

    if (!updated) {
      return {
        ok: false,
        code: "NOT_FOUND",
        error: "Không tìm thấy thành viên trong hóa đơn này.",
      };
    }

    revalidatePath(`/b/${slug}`);

    return {
      ok: true,
      data: {
        participantId: updated.id,
        isPaid: updated.isPaid,
        paidAt: updated.paidAt,
      },
    };
  } catch (error) {
    console.error("[togglePaidStatusAction] Failed to update status:", error);
    return {
      ok: false,
      code: "INTERNAL_ERROR",
      error: "Không thể cập nhật trạng thái thanh toán. Vui lòng thử lại.",
    };
  }
}
