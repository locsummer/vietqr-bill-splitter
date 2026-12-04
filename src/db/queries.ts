import { eq } from "drizzle-orm";
import { getDb, type Database } from "./index";
import { bills, type DiscountType, type RoundingMode } from "./schema";

export interface PublicParticipant {
  id: string;
  name: string;
  isPaid: boolean;
  paidAt: Date | null;
}

export interface PublicItemAssignment {
  id: string;
  participantId: string;
  shareWeight: number;
}

export interface PublicItem {
  id: string;
  name: string;
  unitPrice: number;
  quantity: number;
  assignments: PublicItemAssignment[];
}

/**
 * Public bill DTO returned to Server Components and Client Components.
 * Intentionally omits `editSecret` so it can never leak into HTML or RSC payloads.
 */
export interface PublicBill {
  id: string;
  slug: string;
  title: string;
  bankBin: string;
  accountNo: string;
  accountName: string | null;
  taxPercent: number;
  serviceFeePercent: number;
  discountValue: number;
  discountType: DiscountType;
  roundingMode: RoundingMode;
  createdAt: Date;
  participants: PublicParticipant[];
  items: PublicItem[];
}

function parseNumeric(value: string | number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Fetches a bill and all its relations (`participants`, `items`, `assignments`)
 * by public `slug`. Never selects or returns `editSecret`.
 */
export async function getBillBySlug(
  slug: string,
  db: Database = getDb()
): Promise<PublicBill | null> {
  const normalizedSlug = slug.trim();
  if (!normalizedSlug) {
    return null;
  }

  const row = await db.query.bills.findFirst({
    where: eq(bills.slug, normalizedSlug),
    columns: {
      editSecret: false,
    },
    with: {
      participants: {
        columns: {
          id: true,
          name: true,
          isPaid: true,
          paidAt: true,
        },
      },
      items: {
        columns: {
          id: true,
          name: true,
          unitPrice: true,
          quantity: true,
        },
        with: {
          assignments: {
            columns: {
              id: true,
              participantId: true,
              shareWeight: true,
            },
          },
        },
      },
    },
  });

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    bankBin: row.bankBin,
    accountNo: row.accountNo,
    accountName: row.accountName,
    taxPercent: parseNumeric(row.taxPercent),
    serviceFeePercent: parseNumeric(row.serviceFeePercent),
    discountValue: row.discountValue,
    discountType: row.discountType,
    roundingMode: row.roundingMode,
    createdAt: row.createdAt,
    participants: row.participants.map((participant) => ({
      id: participant.id,
      name: participant.name,
      isPaid: participant.isPaid,
      paidAt: participant.paidAt,
    })),
    items: row.items.map((item) => ({
      id: item.id,
      name: item.name,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      assignments: item.assignments.map((assignment) => ({
        id: assignment.id,
        participantId: assignment.participantId,
        shareWeight: parseNumeric(assignment.shareWeight),
      })),
    })),
  };
}
