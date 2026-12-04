import { describe, expect, it, vi } from "vitest";
import type { Database } from "../index";
import { getBillBySlug } from "../queries";

describe("getBillBySlug", () => {
  it("returns null immediately for empty or whitespace slug without querying DB", async () => {
    const findFirst = vi.fn();
    const mockDb = {
      query: { bills: { findFirst } },
    } as unknown as Database;

    expect(await getBillBySlug("", mockDb)).toBeNull();
    expect(await getBillBySlug("   ", mockDb)).toBeNull();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("returns null when no bill matches the slug", async () => {
    const findFirst = vi.fn().mockResolvedValue(undefined);
    const mockDb = {
      query: { bills: { findFirst } },
    } as unknown as Database;

    const result = await getBillBySlug("notfound", mockDb);
    expect(result).toBeNull();
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it("excludes editSecret from the query and parses numeric fields to numbers", async () => {
    const createdAt = new Date("2026-12-03T12:00:00Z");
    const paidAt = new Date("2026-12-03T13:00:00Z");

    const findFirst = vi.fn().mockResolvedValue({
      id: "11111111-1111-4111-8111-111111111111",
      slug: "lau88abc",
      title: "Lẩu Haidilao",
      bankBin: "970436",
      accountNo: "0011001234567",
      accountName: "NGUYEN VAN A",
      taxPercent: "8.50",
      serviceFeePercent: "5.00",
      discountValue: 50000,
      discountType: "amount",
      roundingMode: "exact",
      createdAt,
      participants: [
        {
          id: "22222222-2222-4222-8222-222222222222",
          name: "An",
          isPaid: true,
          paidAt,
        },
        {
          id: "33333333-3333-4333-8333-333333333333",
          name: "Bình",
          isPaid: false,
          paidAt: null,
        },
      ],
      items: [
        {
          id: "44444444-4444-4444-8444-444444444444",
          name: "Nồi lẩu 2 ngăn",
          unitPrice: 250000,
          quantity: 1,
          assignments: [
            {
              id: "55555555-5555-4555-8555-555555555555",
              participantId: "22222222-2222-4222-8222-222222222222",
              shareWeight: "1.50",
            },
            {
              id: "66666666-6666-4666-8666-666666666666",
              participantId: "33333333-3333-4333-8333-333333333333",
              shareWeight: "0.50",
            },
          ],
        },
      ],
    });

    const mockDb = {
      query: { bills: { findFirst } },
    } as unknown as Database;

    const bill = await getBillBySlug("  lau88abc  ", mockDb);

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        columns: { editSecret: false },
      })
    );
    expect(bill).not.toBeNull();
    expect(bill).not.toHaveProperty("editSecret");
    expect(bill?.slug).toBe("lau88abc");
    expect(bill?.taxPercent).toBe(8.5);
    expect(bill?.serviceFeePercent).toBe(5);
    expect(bill?.items[0].assignments[0].shareWeight).toBe(1.5);
    expect(bill?.items[0].assignments[1].shareWeight).toBe(0.5);
    expect(bill?.participants[0].isPaid).toBe(true);
    expect(bill?.participants[0].paidAt).toEqual(paidAt);
  });
});
