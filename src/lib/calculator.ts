import type { DiscountType, RoundingMode } from "@/db/schema";

export interface CalcParticipant {
  id: string;
  name: string;
}

export interface CalcAssignment {
  participantId: string;
  shareWeight: number;
}

export interface CalcItem {
  id: string;
  name: string;
  unitPrice: number;
  quantity: number;
  assignments: CalcAssignment[];
}

export interface CalcBillInput {
  participants: CalcParticipant[];
  items: CalcItem[];
  taxPercent: number;
  serviceFeePercent: number;
  discountValue: number;
  discountType: DiscountType;
  roundingMode: RoundingMode;
}

export interface ParticipantItemBreakdown {
  itemId: string;
  itemName: string;
  itemTotal: number;
  shareWeight: number;
  totalWeight: number;
  /** Exact unrounded share for this item */
  exactAmount: number;
  /** Rounded integer VND share for display */
  amount: number;
}

export interface ParticipantCalculation {
  participantId: string;
  name: string;
  /** Rounded integer VND food subtotal for display */
  subtotal: number;
  /** Exact unrounded food subtotal */
  exactSubtotal: number;
  /** Rounded integer VND discount share for display */
  discountShare: number;
  /** Rounded integer VND service fee share for display */
  serviceFeeShare: number;
  /** Rounded integer VND VAT share for display */
  taxShare: number;
  /** Exact unrounded final amount before rounding mode is applied */
  exactTotal: number;
  /** Final integer VND amount the participant needs to pay */
  finalAmount: number;
  /** Difference between finalAmount and Math.round(exactTotal) */
  roundingAdjustment: number;
  items: ParticipantItemBreakdown[];
}

export interface BillCalculationResult {
  subtotal: number;
  discountAmount: number;
  afterDiscount: number;
  serviceFeeAmount: number;
  taxAmount: number;
  /** Exact rounded grand total of the bill (integer VND) */
  grandTotal: number;
  /** Sum of all participants' finalAmount */
  totalCollected: number;
  /** Difference: totalCollected - grandTotal (0 in exact mode when all items assigned; >= 0 in ceil_1000 mode) */
  roundingDelta: number;
  roundingMode: RoundingMode;
  /** IDs of items that currently have no valid participant assigned */
  unassignedItemIds: string[];
  participants: ParticipantCalculation[];
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function sanitizeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

/**
 * Largest Remainder Method (Hamilton method):
 * Distributes integer VND amounts so that their sum matches `targetTotal` exactly.
 */
function allocateLargestRemainder(
  exactTotals: number[],
  targetTotal: number
): number[] {
  const floored = exactTotals.map((val) =>
    val > 0 ? Math.floor(val + 1e-9) : 0
  );
  const currentSum = floored.reduce((acc, v) => acc + v, 0);
  let remainderUnits = targetTotal - currentSum;

  if (remainderUnits === 0) {
    return floored;
  }

  if (remainderUnits > 0) {
    const candidates = exactTotals
      .map((val, index) => ({
        index,
        val,
        fraction: val > 0 ? val - floored[index] : -1,
      }))
      .filter((c) => c.val > 0)
      .sort((a, b) => {
        if (Math.abs(b.fraction - a.fraction) > 1e-12) {
          return b.fraction - a.fraction;
        }
        return a.index - b.index;
      });

    if (candidates.length > 0) {
      let ptr = 0;
      while (remainderUnits > 0) {
        floored[candidates[ptr % candidates.length].index] += 1;
        remainderUnits -= 1;
        ptr += 1;
      }
    }
  } else {
    // Edge case: floating-point epsilon pushed floor sum above targetTotal
    const candidates = exactTotals
      .map((val, index) => ({
        index,
        val,
        fraction: val - floored[index],
      }))
      .filter((c) => floored[c.index] > 0)
      .sort((a, b) => {
        if (Math.abs(a.fraction - b.fraction) > 1e-12) {
          return a.fraction - b.fraction;
        }
        return b.index - a.index;
      });

    let ptr = 0;
    while (remainderUnits < 0 && candidates.length > 0) {
      const targetIdx = candidates[ptr % candidates.length].index;
      if (floored[targetIdx] > 0) {
        floored[targetIdx] -= 1;
        remainderUnits += 1;
      }
      ptr += 1;
      if (ptr > candidates.length * 10) break;
    }
  }

  return floored;
}

/**
 * Shared Calculation Engine (used identically on both Client & Server).
 *
 * Confirmed Formula:
 * - Subtotal = sum(unitPrice * quantity)
 * - Discount = percent of Subtotal OR fixed VND amount (capped at Subtotal)
 * - AfterDiscount = max(0, Subtotal - Discount)
 * - ServiceFee = AfterDiscount * (serviceFeePercent / 100)
 * - VAT = (AfterDiscount + ServiceFee) * (taxPercent / 100)
 * - GrandTotal = round(AfterDiscount + ServiceFee + VAT)
 *
 * Per-participant allocation:
 * - Each item is split by shareWeight / sum(shareWeights).
 * - Discount, ServiceFee, and VAT are allocated proportionally to each participant's food subtotal ratio (subtotal_i / Subtotal).
 */
export function calculateBill(input: CalcBillInput): BillCalculationResult {
  const participantMap = new Map<
    string,
    {
      participantId: string;
      name: string;
      exactSubtotal: number;
      items: ParticipantItemBreakdown[];
    }
  >();

  for (const p of input.participants) {
    participantMap.set(p.id, {
      participantId: p.id,
      name: p.name,
      exactSubtotal: 0,
      items: [],
    });
  }

  let subtotal = 0;
  const unassignedItemIds: string[] = [];

  for (const item of input.items) {
    const unitPrice = Math.round(sanitizeNonNegative(item.unitPrice));
    const quantity = Math.round(sanitizeNonNegative(item.quantity));
    const itemTotal = unitPrice * quantity;
    subtotal += itemTotal;

    const validAssignments = item.assignments.filter(
      (a) =>
        participantMap.has(a.participantId) &&
        Number.isFinite(a.shareWeight) &&
        a.shareWeight > 0
    );

    const totalWeight = validAssignments.reduce(
      (sum, a) => sum + a.shareWeight,
      0
    );

    if (totalWeight <= 0) {
      unassignedItemIds.push(item.id);
      continue;
    }

    for (const assignment of validAssignments) {
      const entry = participantMap.get(assignment.participantId)!;
      const exactAmount = itemTotal * (assignment.shareWeight / totalWeight);
      entry.exactSubtotal += exactAmount;
      entry.items.push({
        itemId: item.id,
        itemName: item.name,
        itemTotal,
        shareWeight: assignment.shareWeight,
        totalWeight,
        exactAmount,
        amount: Math.round(exactAmount),
      });
    }
  }

  // Bill-level charges calculation
  const safeTaxPercent = sanitizeNonNegative(input.taxPercent);
  const safeServiceFeePercent = sanitizeNonNegative(input.serviceFeePercent);
  const safeDiscountValue = sanitizeNonNegative(input.discountValue);

  const rawDiscount =
    input.discountType === "percent"
      ? subtotal * (clamp(safeDiscountValue, 0, 100) / 100)
      : Math.min(subtotal, safeDiscountValue);

  const rawAfterDiscount = Math.max(0, subtotal - rawDiscount);
  const rawServiceFee = rawAfterDiscount * (safeServiceFeePercent / 100);
  const rawTax = (rawAfterDiscount + rawServiceFee) * (safeTaxPercent / 100);
  const rawGrandTotal = Math.max(0, rawAfterDiscount + rawServiceFee + rawTax);
  const grandTotal = Math.round(rawGrandTotal);

  // Per-participant proportional allocation
  const rawParticipantCalcs = input.participants.map((p) => {
    const entry = participantMap.get(p.id)!;
    const ratio =
      subtotal > 0 && entry.exactSubtotal > 0
        ? entry.exactSubtotal / subtotal
        : 0;

    const exactDiscountShare = rawDiscount * ratio;
    const exactServiceFeeShare = rawServiceFee * ratio;
    const exactTaxShare = rawTax * ratio;
    const exactTotal = Math.max(
      0,
      entry.exactSubtotal -
        exactDiscountShare +
        exactServiceFeeShare +
        exactTaxShare
    );

    return {
      participantId: entry.participantId,
      name: entry.name,
      exactSubtotal: entry.exactSubtotal,
      subtotal: Math.round(entry.exactSubtotal),
      discountShare: Math.round(exactDiscountShare),
      serviceFeeShare: Math.round(exactServiceFeeShare),
      taxShare: Math.round(exactTaxShare),
      exactTotal,
      items: entry.items,
    };
  });

  const exactTotals = rawParticipantCalcs.map((p) => p.exactTotal);
  const allItemsAssigned = unassignedItemIds.length === 0;
  const targetAssignedTotal = allItemsAssigned
    ? grandTotal
    : Math.round(exactTotals.reduce((acc, v) => acc + v, 0));

  let finalAmounts: number[];
  if (input.roundingMode === "ceil_1000") {
    finalAmounts = exactTotals.map((val) => {
      if (val <= 0) return 0;
      // Round to 6 decimal places first to avoid floating-point dust (e.g. 50000.00000000001 -> 51000)
      const cleaned = Math.round(val * 1e6) / 1e6;
      return Math.ceil(cleaned / 1000) * 1000;
    });
  } else {
    finalAmounts = allocateLargestRemainder(exactTotals, targetAssignedTotal);
  }

  const participants: ParticipantCalculation[] = rawParticipantCalcs.map(
    (p, idx) => {
      const finalAmount = finalAmounts[idx] ?? 0;
      return {
        participantId: p.participantId,
        name: p.name,
        subtotal: p.subtotal,
        exactSubtotal: p.exactSubtotal,
        discountShare: p.discountShare,
        serviceFeeShare: p.serviceFeeShare,
        taxShare: p.taxShare,
        exactTotal: p.exactTotal,
        finalAmount,
        roundingAdjustment: finalAmount - Math.round(p.exactTotal),
        items: p.items,
      };
    }
  );

  const totalCollected = participants.reduce(
    (sum, p) => sum + p.finalAmount,
    0
  );
  const roundingDelta = totalCollected - targetAssignedTotal;

  return {
    subtotal,
    discountAmount: Math.round(rawDiscount),
    afterDiscount: Math.round(rawAfterDiscount),
    serviceFeeAmount: Math.round(rawServiceFee),
    taxAmount: Math.round(rawTax),
    grandTotal,
    totalCollected,
    roundingDelta,
    roundingMode: input.roundingMode,
    unassignedItemIds,
    participants,
  };
}
