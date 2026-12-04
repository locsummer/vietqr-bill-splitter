import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BillFormInput } from "@/lib/validation";

const revalidatePathMock = vi.fn();
const getDbMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/db", () => ({
  getDb: () => getDbMock(),
}));

import {
  createBillAction,
  togglePaidStatusAction,
  updateBillAction,
} from "../bill.actions";

const VALID_BILL_INPUT: BillFormInput = {
  title: "Bữa trưa team",
  bankBin: "970436",
  accountNo: "0011001234567",
  accountName: "NGUYEN VAN A",
  taxPercent: 8,
  serviceFeePercent: 5,
  discountValue: 10000,
  discountType: "amount",
  roundingMode: "exact",
  participants: [
    { id: "p-1", name: "An" },
    { id: "p-2", name: "Bình" },
  ],
  items: [
    {
      name: "Bún chả",
      unitPrice: 50000,
      quantity: 2,
      assignments: [
        { participantId: "p-1", shareWeight: 1 },
        { participantId: "p-2", shareWeight: 1 },
      ],
    },
  ],
};

describe("bill.actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createBillAction", () => {
    it("rejects invalid input before touching the database", async () => {
      const result = await createBillAction({
        ...VALID_BILL_INPUT,
        title: "",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("VALIDATION_ERROR");
      }
      expect(getDbMock).not.toHaveBeenCalled();
    });

    it("rejects bills whose post-tax grand total exceeds 1 billion VND", async () => {
      const result = await createBillAction({
        ...VALID_BILL_INPUT,
        taxPercent: 10,
        serviceFeePercent: 5,
        discountValue: 0,
        items: [
          {
            name: "Tiệc lớn",
            unitPrice: 950_000_000,
            quantity: 1,
            assignments: [{ participantId: "p-1", shareWeight: 1 }],
          },
        ],
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("VALIDATION_ERROR");
      }
      expect(getDbMock).not.toHaveBeenCalled();
    });

    it("inserts bill, participants, items, and assignments inside a transaction", async () => {
      const insertedTables: unknown[] = [];

      const tx = {
        insert: vi.fn((table: unknown) => {
          insertedTables.push(table);
          const callIndex = insertedTables.length;
          return {
            values: vi.fn((vals: unknown) => {
              if (callIndex === 1) {
                return {
                  returning: vi.fn().mockResolvedValue([{ id: "bill-uuid-1" }]),
                };
              }
              if (callIndex === 2) {
                return {
                  returning: vi
                    .fn()
                    .mockResolvedValue([
                      { id: "db-p-1" },
                      { id: "db-p-2" },
                    ]),
                };
              }
              if (callIndex === 3) {
                return {
                  returning: vi.fn().mockResolvedValue([{ id: "db-item-1" }]),
                };
              }
              // callIndex === 4: itemAssignments
              expect(vals).toEqual([
                {
                  itemId: "db-item-1",
                  participantId: "db-p-1",
                  shareWeight: "1.00",
                },
                {
                  itemId: "db-item-1",
                  participantId: "db-p-2",
                  shareWeight: "1.00",
                },
              ]);
              return Promise.resolve();
            }),
          };
        }),
      };

      getDbMock.mockReturnValue({
        transaction: vi.fn(async (fn: (t: typeof tx) => Promise<void>) =>
          fn(tx)
        ),
      });

      const result = await createBillAction(VALID_BILL_INPUT);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.slug).toMatch(/^[0-9a-z]{8}$/);
        expect(result.data.editSecret).toMatch(/^[0-9a-f]{32}$/);
      }
      expect(insertedTables).toHaveLength(4);
    });

    it("retries automatically when a unique slug collision (23505) occurs", async () => {
      let attempts = 0;

      const makeTx = () => {
        let step = 0;
        return {
          insert: vi.fn(() => {
            step++;
            const currentStep = step;
            return {
              values: vi.fn(() => {
                if (currentStep === 1) {
                  return {
                    returning: vi
                      .fn()
                      .mockResolvedValue([{ id: "bill-uuid-retry" }]),
                  };
                }
                if (currentStep === 2) {
                  return {
                    returning: vi
                      .fn()
                      .mockResolvedValue([
                        { id: "db-p-1" },
                        { id: "db-p-2" },
                      ]),
                  };
                }
                if (currentStep === 3) {
                  return {
                    returning: vi
                      .fn()
                      .mockResolvedValue([{ id: "db-item-1" }]),
                  };
                }
                return Promise.resolve();
              }),
            };
          }),
        };
      };

      getDbMock.mockReturnValue({
        transaction: vi.fn(async (fn: (t: ReturnType<typeof makeTx>) => Promise<void>) => {
          attempts++;
          if (attempts === 1) {
            const err = new Error("duplicate key") as Error & { code: string };
            err.code = "23505";
            throw err;
          }
          return fn(makeTx());
        }),
      });

      const result = await createBillAction(VALID_BILL_INPUT);
      expect(result.ok).toBe(true);
      expect(attempts).toBe(2);
    });
  });

  describe("updateBillAction", () => {
    const validSecret = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4";
    const wrongSecret = "00000000000000000000000000000000";

    it("returns FORBIDDEN when editSecret does not match", async () => {
      const tx = {
        select: vi.fn(() => ({
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue([
                { id: "bill-uuid-1", editSecret: validSecret },
              ]),
            })),
          })),
        })),
      };

      getDbMock.mockReturnValue({
        transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
          fn(tx)
        ),
      });

      const result = await updateBillAction({
        slug: "abc12345",
        editSecret: wrongSecret,
        data: VALID_BILL_INPUT,
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("FORBIDDEN");
      }
      expect(revalidatePathMock).not.toHaveBeenCalled();
    });

    it("returns NOT_FOUND when bill slug does not exist", async () => {
      const tx = {
        select: vi.fn(() => ({
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue([]),
            })),
          })),
        })),
      };

      getDbMock.mockReturnValue({
        transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
          fn(tx)
        ),
      });

      const result = await updateBillAction({
        slug: "missing1",
        editSecret: validSecret,
        data: VALID_BILL_INPUT,
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("NOT_FOUND");
      }
    });

    it("updates bill, preserves kept participants, adds new ones, and revalidates paths", async () => {
      const keptId = "22222222-2222-4222-8222-222222222222";
      const removedId = "33333333-3333-4333-8333-333333333333";

      let selectCall = 0;
      let insertCall = 0;
      const updateSetCalls: unknown[] = [];

      const tx = {
        select: vi.fn(() => {
          selectCall++;
          if (selectCall === 1) {
            return {
              from: vi.fn(() => ({
                where: vi.fn(() => ({
                  limit: vi.fn().mockResolvedValue([
                    { id: "bill-uuid-1", editSecret: validSecret },
                  ]),
                })),
              })),
            };
          }
          return {
            from: vi.fn(() => ({
              where: vi
                .fn()
                .mockResolvedValue([{ id: keptId }, { id: removedId }]),
            })),
          };
        }),
        update: vi.fn(() => ({
          set: vi.fn((vals: unknown) => {
            updateSetCalls.push(vals);
            return {
              where: vi.fn().mockResolvedValue(undefined),
            };
          }),
        })),
        delete: vi.fn(() => ({
          where: vi.fn().mockResolvedValue(undefined),
        })),
        insert: vi.fn(() => {
          insertCall++;
          const currentInsert = insertCall;
          return {
            values: vi.fn((vals: unknown) => {
              if (currentInsert === 1) {
                // newParticipants
                return {
                  returning: vi
                    .fn()
                    .mockResolvedValue([{ id: "new-db-p-uuid" }]),
                };
              }
              if (currentInsert === 2) {
                // items
                return {
                  returning: vi.fn().mockResolvedValue([{ id: "new-item-1" }]),
                };
              }
              // itemAssignments
              expect(vals).toEqual([
                {
                  itemId: "new-item-1",
                  participantId: keptId,
                  shareWeight: "1.00",
                },
                {
                  itemId: "new-item-1",
                  participantId: "new-db-p-uuid",
                  shareWeight: "2.00",
                },
              ]);
              return Promise.resolve();
            }),
          };
        }),
      };

      getDbMock.mockReturnValue({
        transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
          fn(tx)
        ),
      });

      const result = await updateBillAction({
        slug: "abc12345",
        editSecret: validSecret,
        data: {
          ...VALID_BILL_INPUT,
          participants: [
            { id: keptId, name: "An (Updated)" },
            { id: "temp-new-1", name: "Cường" },
          ],
          items: [
            {
              name: "Lẩu",
              unitPrice: 300000,
              quantity: 1,
              assignments: [
                { participantId: keptId, shareWeight: 1 },
                { participantId: "temp-new-1", shareWeight: 2 },
              ],
            },
          ],
        },
      });

      expect(result).toEqual({ ok: true, data: { slug: "abc12345" } });
      // Kept participant update only touches `name`, never overwriting `isPaid`/`paidAt`
      expect(updateSetCalls[1]).toEqual({ name: "An (Updated)" });
      expect(revalidatePathMock).toHaveBeenCalledWith("/b/abc12345");
      expect(revalidatePathMock).toHaveBeenCalledWith("/b/abc12345/edit");
    });
  });

  describe("togglePaidStatusAction", () => {
    const validSecret = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4";
    const participantUuid = "22222222-2222-4222-8222-222222222222";

    it("rejects non-UUID participantId", async () => {
      const result = await togglePaidStatusAction({
        slug: "abc12345",
        participantId: "not-a-uuid",
        isPaid: true,
        editSecret: validSecret,
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("VALIDATION_ERROR");
      }
      expect(getDbMock).not.toHaveBeenCalled();
    });

    it("rejects mismatched editSecret with FORBIDDEN", async () => {
      getDbMock.mockReturnValue({
        select: vi.fn(() => ({
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue([
                { id: "bill-uuid-1", editSecret: validSecret },
              ]),
            })),
          })),
        })),
      });

      const result = await togglePaidStatusAction({
        slug: "abc12345",
        participantId: participantUuid,
        isPaid: true,
        editSecret: "wrongsecret1234567890",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.code).toBe("FORBIDDEN");
      }
      expect(revalidatePathMock).not.toHaveBeenCalled();
    });

    it("updates isPaid and paidAt when editSecret matches and revalidates path", async () => {
      const updatedPaidAt = new Date("2026-12-03T15:00:00Z");

      getDbMock.mockReturnValue({
        select: vi.fn(() => ({
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue([
                { id: "bill-uuid-1", editSecret: validSecret },
              ]),
            })),
          })),
        })),
        update: vi.fn(() => ({
          set: vi.fn((vals: { isPaid: boolean; paidAt: Date | null }) => {
            expect(vals.isPaid).toBe(true);
            expect(vals.paidAt).toBeInstanceOf(Date);
            return {
              where: vi.fn(() => ({
                returning: vi.fn().mockResolvedValue([
                  {
                    id: participantUuid,
                    isPaid: true,
                    paidAt: updatedPaidAt,
                  },
                ]),
              })),
            };
          }),
        })),
      });

      const result = await togglePaidStatusAction({
        slug: "abc12345",
        participantId: participantUuid,
        isPaid: true,
        editSecret: validSecret,
      });

      expect(result).toEqual({
        ok: true,
        data: {
          participantId: participantUuid,
          isPaid: true,
          paidAt: updatedPaidAt,
        },
      });
      expect(revalidatePathMock).toHaveBeenCalledWith("/b/abc12345");
    });

    it("clears paidAt when toggling isPaid back to false", async () => {
      getDbMock.mockReturnValue({
        select: vi.fn(() => ({
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue([
                { id: "bill-uuid-1", editSecret: validSecret },
              ]),
            })),
          })),
        })),
        update: vi.fn(() => ({
          set: vi.fn((vals: { isPaid: boolean; paidAt: Date | null }) => {
            expect(vals.isPaid).toBe(false);
            expect(vals.paidAt).toBeNull();
            return {
              where: vi.fn(() => ({
                returning: vi.fn().mockResolvedValue([
                  {
                    id: participantUuid,
                    isPaid: false,
                    paidAt: null,
                  },
                ]),
              })),
            };
          }),
        })),
      });

      const result = await togglePaidStatusAction({
        slug: "abc12345",
        participantId: participantUuid,
        isPaid: false,
        editSecret: validSecret,
      });

      expect(result).toEqual({
        ok: true,
        data: {
          participantId: participantUuid,
          isPaid: false,
          paidAt: null,
        },
      });
      expect(revalidatePathMock).toHaveBeenCalledWith("/b/abc12345");
    });
  });
});
