import { describe, expect, it } from "vitest";
import { calculateBill } from "@/lib/calculator";
import { billFormSchema } from "@/lib/validation";

describe("calculateBill", () => {
  it("splits 100,000 VND equally among 3 people using Largest Remainder Method", () => {
    const result = calculateBill({
      participants: [
        { id: "p1", name: "An" },
        { id: "p2", name: "Bình" },
        { id: "p3", name: "Chi" },
      ],
      items: [
        {
          id: "i1",
          name: "Lẩu Thái",
          unitPrice: 100_000,
          quantity: 1,
          assignments: [
            { participantId: "p1", shareWeight: 1 },
            { participantId: "p2", shareWeight: 1 },
            { participantId: "p3", shareWeight: 1 },
          ],
        },
      ],
      taxPercent: 0,
      serviceFeePercent: 0,
      discountValue: 0,
      discountType: "amount",
      roundingMode: "exact",
    });

    expect(result.grandTotal).toBe(100_000);
    expect(result.totalCollected).toBe(100_000);
    expect(result.roundingDelta).toBe(0);

    const amounts = result.participants.map((p) => p.finalAmount);
    expect(amounts).toEqual([33_334, 33_333, 33_333]);
    expect(amounts.reduce((a, b) => a + b, 0)).toBe(100_000);
  });

  it("splits items by integer and decimal share weights accurately", () => {
    const result = calculateBill({
      participants: [
        { id: "p1", name: "An" },
        { id: "p2", name: "Bình" },
      ],
      items: [
        {
          id: "i1",
          name: "Bia tháp",
          unitPrice: 300_000,
          quantity: 1,
          assignments: [
            { participantId: "p1", shareWeight: 1 },
            { participantId: "p2", shareWeight: 2 },
          ],
        },
        {
          id: "i2",
          name: "Khoai chiên",
          unitPrice: 100_000,
          quantity: 1,
          assignments: [
            { participantId: "p1", shareWeight: 0.5 },
            { participantId: "p2", shareWeight: 1.5 },
          ],
        },
      ],
      taxPercent: 0,
      serviceFeePercent: 0,
      discountValue: 0,
      discountType: "amount",
      roundingMode: "exact",
    });

    // p1: 100k + 25k = 125k; p2: 200k + 75k = 275k
    expect(result.grandTotal).toBe(400_000);
    expect(result.participants[0].finalAmount).toBe(125_000);
    expect(result.participants[1].finalAmount).toBe(275_000);
  });

  it("applies Discount -> Service Fee -> VAT order and allocates proportionally by food subtotal", () => {
    // Subtotal = 400,000 (An: 300,000 [75%], Binh: 100,000 [25%])
    // Discount = 40,000 (10%) -> AfterDiscount = 360,000
    // Service Fee = 5% of 360,000 = 18,000 -> AfterService = 378,000
    // VAT = 10% of 378,000 = 37,800 -> GrandTotal = 415,800
    const result = calculateBill({
      participants: [
        { id: "p1", name: "An" },
        { id: "p2", name: "Bình" },
      ],
      items: [
        {
          id: "i1",
          name: "Bò bít tết",
          unitPrice: 300_000,
          quantity: 1,
          assignments: [{ participantId: "p1", shareWeight: 1 }],
        },
        {
          id: "i2",
          name: "Nước ép",
          unitPrice: 50_000,
          quantity: 2,
          assignments: [{ participantId: "p2", shareWeight: 1 }],
        },
      ],
      taxPercent: 10,
      serviceFeePercent: 5,
      discountValue: 10,
      discountType: "percent",
      roundingMode: "exact",
    });

    expect(result.subtotal).toBe(400_000);
    expect(result.discountAmount).toBe(40_000);
    expect(result.afterDiscount).toBe(360_000);
    expect(result.serviceFeeAmount).toBe(18_000);
    expect(result.taxAmount).toBe(37_800);
    expect(result.grandTotal).toBe(415_800);

    // An = 75% of 415,800 = 311,850; Binh = 25% of 415,800 = 103,950
    expect(result.participants[0].finalAmount).toBe(311_850);
    expect(result.participants[1].finalAmount).toBe(103_950);
    expect(result.totalCollected).toBe(415_800);
    expect(result.roundingDelta).toBe(0);
  });

  it("supports fixed VND discount and decimal tax/service fee percentages", () => {
    // Subtotal = 250,000; Discount = 50,000 -> AfterDiscount = 200,000
    // ServiceFee = 7.5% of 200,000 = 15,000 -> 215,000
    // VAT = 8% of 215,000 = 17,200 -> GrandTotal = 232,200
    const result = calculateBill({
      participants: [
        { id: "p1", name: "An" },
        { id: "p2", name: "Bình" },
      ],
      items: [
        {
          id: "i1",
          name: "Combo nướng",
          unitPrice: 250_000,
          quantity: 1,
          assignments: [
            { participantId: "p1", shareWeight: 1 },
            { participantId: "p2", shareWeight: 1 },
          ],
        },
      ],
      taxPercent: 8,
      serviceFeePercent: 7.5,
      discountValue: 50_000,
      discountType: "amount",
      roundingMode: "exact",
    });

    expect(result.afterDiscount).toBe(200_000);
    expect(result.serviceFeeAmount).toBe(15_000);
    expect(result.taxAmount).toBe(17_200);
    expect(result.grandTotal).toBe(232_200);
    expect(result.participants[0].finalAmount).toBe(116_100);
    expect(result.participants[1].finalAmount).toBe(116_100);
  });

  it("rounds each participant up to the nearest 1,000 VND in ceil_1000 mode without over-rounding exact multiples", () => {
    const result = calculateBill({
      participants: [
        { id: "p1", name: "An" },
        { id: "p2", name: "Bình" },
        { id: "p3", name: "Chi" },
      ],
      items: [
        {
          id: "i1",
          name: "Lẩu",
          unitPrice: 100_000,
          quantity: 1,
          assignments: [
            { participantId: "p1", shareWeight: 1 },
            { participantId: "p2", shareWeight: 1 },
            { participantId: "p3", shareWeight: 1 },
          ],
        },
      ],
      taxPercent: 0,
      serviceFeePercent: 0,
      discountValue: 0,
      discountType: "amount",
      roundingMode: "ceil_1000",
    });

    expect(result.participants.map((p) => p.finalAmount)).toEqual([
      34_000, 34_000, 34_000,
    ]);
    expect(result.totalCollected).toBe(102_000);
    expect(result.roundingDelta).toBe(2_000);

    // Exact multiple of 1,000 should remain untouched
    const exactMultiple = calculateBill({
      participants: [
        { id: "p1", name: "An" },
        { id: "p2", name: "Bình" },
        { id: "p3", name: "Chi" },
      ],
      items: [
        {
          id: "i1",
          name: "Set 3 người",
          unitPrice: 150_000,
          quantity: 1,
          assignments: [
            { participantId: "p1", shareWeight: 1 },
            { participantId: "p2", shareWeight: 1 },
            { participantId: "p3", shareWeight: 1 },
          ],
        },
      ],
      taxPercent: 0,
      serviceFeePercent: 0,
      discountValue: 0,
      discountType: "amount",
      roundingMode: "ceil_1000",
    });

    expect(exactMultiple.participants.map((p) => p.finalAmount)).toEqual([
      50_000, 50_000, 50_000,
    ]);
    expect(exactMultiple.roundingDelta).toBe(0);
  });

  it("handles edge cases: zero-eating participant, discount > subtotal, zero bill, unassigned item", () => {
    // 1. Participant with 0 items pays 0 even with VAT & ceil_1000
    const withZeroEater = calculateBill({
      participants: [
        { id: "p1", name: "An" },
        { id: "p2", name: "Bình (không ăn)" },
      ],
      items: [
        {
          id: "i1",
          name: "Phở",
          unitPrice: 60_000,
          quantity: 1,
          assignments: [{ participantId: "p1", shareWeight: 1 }],
        },
      ],
      taxPercent: 8,
      serviceFeePercent: 5,
      discountValue: 0,
      discountType: "amount",
      roundingMode: "ceil_1000",
    });

    expect(withZeroEater.participants[1].finalAmount).toBe(0);
    expect(withZeroEater.participants[0].finalAmount).toBe(69_000); // 60k * 1.05 * 1.08 = 68,040 -> 69,000

    // 2. Discount larger than subtotal clamps to 0
    const overDiscount = calculateBill({
      participants: [{ id: "p1", name: "An" }],
      items: [
        {
          id: "i1",
          name: "Trà đá",
          unitPrice: 10_000,
          quantity: 1,
          assignments: [{ participantId: "p1", shareWeight: 1 }],
        },
      ],
      taxPercent: 10,
      serviceFeePercent: 5,
      discountValue: 500_000,
      discountType: "amount",
      roundingMode: "exact",
    });

    expect(overDiscount.grandTotal).toBe(0);
    expect(overDiscount.participants[0].finalAmount).toBe(0);

    // 3. Zero-price bill never produces NaN
    const zeroBill = calculateBill({
      participants: [{ id: "p1", name: "An" }],
      items: [
        {
          id: "i1",
          name: "Khăn lạnh miễn phí",
          unitPrice: 0,
          quantity: 2,
          assignments: [{ participantId: "p1", shareWeight: 1 }],
        },
      ],
      taxPercent: 10,
      serviceFeePercent: 5,
      discountValue: 10,
      discountType: "percent",
      roundingMode: "exact",
    });

    expect(zeroBill.grandTotal).toBe(0);
    expect(zeroBill.participants[0].finalAmount).toBe(0);
    expect(Number.isNaN(zeroBill.participants[0].exactTotal)).toBe(false);

    // 4. Unassigned item is flagged
    const withUnassigned = calculateBill({
      participants: [{ id: "p1", name: "An" }],
      items: [
        {
          id: "i1",
          name: "Món chưa gán",
          unitPrice: 50_000,
          quantity: 1,
          assignments: [],
        },
      ],
      taxPercent: 0,
      serviceFeePercent: 0,
      discountValue: 0,
      discountType: "amount",
      roundingMode: "exact",
    });

    expect(withUnassigned.unassignedItemIds).toEqual(["i1"]);
    expect(withUnassigned.participants[0].finalAmount).toBe(0);
  });
});

describe("billFormSchema validation", () => {
  it("preserves leading zeros in accountNo and rejects overflow totals", () => {
    const valid = billFormSchema.safeParse({
      title: "Ăn trưa nhóm",
      bankBin: "970436",
      accountNo: "0011001234567",
      accountName: "NGUYEN VAN A",
      taxPercent: 8,
      serviceFeePercent: 5.5,
      discountValue: 20_000,
      discountType: "amount",
      roundingMode: "exact",
      participants: [{ id: "p1", name: "An" }],
      items: [
        {
          name: "Bún chả",
          unitPrice: 55_000,
          quantity: 1,
          assignments: [{ participantId: "p1", shareWeight: 1 }],
        },
      ],
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.accountNo).toBe("0011001234567");
    }

    const overflow = billFormSchema.safeParse({
      title: "Hóa đơn lỗi",
      bankBin: "970436",
      accountNo: "0011001234567",
      taxPercent: 0,
      serviceFeePercent: 0,
      discountValue: 0,
      discountType: "amount",
      roundingMode: "exact",
      participants: [{ id: "p1", name: "An" }],
      items: [
        {
          name: "Món siêu đắt",
          unitPrice: 600_000_000,
          quantity: 2,
          assignments: [{ participantId: "p1", shareWeight: 1 }],
        },
      ],
    });

    expect(overflow.success).toBe(false);
  });
});
