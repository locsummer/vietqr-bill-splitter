import { z } from "zod";

/**
 * Upper bound for bill totals (1 billion VND) to prevent PostgreSQL INTEGER overflow
 * and accidental extra zeros when typing on mobile.
 */
export const MAX_BILL_AMOUNT = 1_000_000_000;

export const discountTypeSchema = z.enum(["amount", "percent"]);
export const roundingModeSchema = z.enum(["exact", "ceil_1000"]);

export const participantInputSchema = z.object({
  /** Client temporary ID (on create) or existing DB UUID (on update) */
  id: z.string().trim().min(1, "Thiếu mã thành viên").max(64),
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên thành viên")
    .max(80, "Tên thành viên tối đa 80 ký tự"),
});

export const itemAssignmentInputSchema = z.object({
  participantId: z.string().trim().min(1, "Thiếu mã thành viên"),
  shareWeight: z
    .number({ invalid_type_error: "Tỷ trọng phải là số" })
    .finite("Tỷ trọng không hợp lệ")
    .gt(0, "Tỷ trọng phải lớn hơn 0")
    .max(100, "Tỷ trọng tối đa 100")
    .transform((v) => Math.round(v * 100) / 100),
});

export const itemInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên món")
    .max(160, "Tên món tối đa 160 ký tự"),
  unitPrice: z
    .number({ invalid_type_error: "Đơn giá phải là số nguyên" })
    .int("Đơn giá phải là số nguyên VNĐ")
    .min(0, "Đơn giá không được âm")
    .max(MAX_BILL_AMOUNT, "Đơn giá vượt quá giới hạn 1 tỷ VNĐ"),
  quantity: z
    .number({ invalid_type_error: "Số lượng phải là số nguyên" })
    .int("Số lượng phải là số nguyên")
    .min(1, "Số lượng tối thiểu là 1")
    .max(999, "Số lượng tối đa là 999"),
  assignments: z
    .array(itemAssignmentInputSchema)
    .min(1, "Mỗi món phải chọn ít nhất 1 người ăn"),
});

export const billFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập tên hóa đơn")
      .max(160, "Tên hóa đơn tối đa 160 ký tự"),
    bankBin: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Vui lòng chọn ngân hàng (mã BIN 6 chữ số)"),
    accountNo: z
      .string()
      .trim()
      .min(4, "Số tài khoản tối thiểu 4 ký tự")
      .max(40, "Số tài khoản tối đa 40 ký tự")
      .regex(/^[A-Za-z0-9]+$/, "Số tài khoản chỉ gồm chữ cái và số"),
    accountName: z
      .string()
      .trim()
      .max(120, "Tên chủ tài khoản tối đa 120 ký tự")
      .optional()
      .or(z.literal("")),
    taxPercent: z
      .number({ invalid_type_error: "Thuế VAT phải là số" })
      .finite("Thuế VAT không hợp lệ")
      .min(0, "Thuế VAT không được âm")
      .max(100, "Thuế VAT tối đa 100%")
      .transform((v) => Math.round(v * 100) / 100),
    serviceFeePercent: z
      .number({ invalid_type_error: "Phí dịch vụ phải là số" })
      .finite("Phí dịch vụ không hợp lệ")
      .min(0, "Phí dịch vụ không được âm")
      .max(100, "Phí dịch vụ tối đa 100%")
      .transform((v) => Math.round(v * 100) / 100),
    discountValue: z
      .number({ invalid_type_error: "Giảm giá phải là số nguyên" })
      .int("Giảm giá phải là số nguyên")
      .min(0, "Giảm giá không được âm")
      .max(MAX_BILL_AMOUNT, "Giảm giá vượt quá giới hạn"),
    discountType: discountTypeSchema,
    roundingMode: roundingModeSchema.default("exact"),
    participants: z
      .array(participantInputSchema)
      .min(1, "Cần ít nhất 1 thành viên")
      .max(50, "Tối đa 50 thành viên trong một hóa đơn"),
    items: z
      .array(itemInputSchema)
      .min(1, "Cần ít nhất 1 món ăn")
      .max(200, "Tối đa 200 món trong một hóa đơn"),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === "percent" && data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Phần trăm giảm giá tối đa là 100%",
      });
    }

    const participantIds = new Set<string>();
    data.participants.forEach((p, idx) => {
      if (participantIds.has(p.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["participants", idx, "id"],
          message: "Mã thành viên bị trùng",
        });
      }
      participantIds.add(p.id);
    });

    let totalSubtotal = 0;
    data.items.forEach((item, itemIdx) => {
      const itemTotal = item.unitPrice * item.quantity;
      totalSubtotal += itemTotal;

      const assignedInItem = new Set<string>();
      item.assignments.forEach((assignment, aIdx) => {
        if (!participantIds.has(assignment.participantId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["items", itemIdx, "assignments", aIdx, "participantId"],
            message: "Thành viên được gán không tồn tại trong danh sách",
          });
        }
        if (assignedInItem.has(assignment.participantId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["items", itemIdx, "assignments", aIdx, "participantId"],
            message: "Thành viên bị gán trùng trong cùng một món",
          });
        }
        assignedInItem.add(assignment.participantId);
      });
    });

    if (totalSubtotal > MAX_BILL_AMOUNT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["items"],
        message: "Tổng tiền hóa đơn vượt quá giới hạn 1 tỷ VNĐ",
      });
    }
  });

export const updateBillInputSchema = z.object({
  slug: z.string().trim().min(1).max(32),
  editSecret: z.string().trim().min(16).max(64),
  data: billFormSchema,
});

export const togglePaidInputSchema = z.object({
  slug: z.string().trim().min(1).max(32),
  participantId: z.string().uuid("Mã thành viên không hợp lệ"),
  isPaid: z.boolean(),
  editSecret: z.string().trim().min(16).max(64),
});

export type BillFormInput = z.input<typeof billFormSchema>;
export type BillFormValues = z.output<typeof billFormSchema>;
export type UpdateBillInput = z.input<typeof updateBillInputSchema>;
export type TogglePaidInput = z.input<typeof togglePaidInputSchema>;
