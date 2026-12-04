import type { DiscountType, RoundingMode } from "@/db/schema";

export interface FormParticipant {
  id: string;
  name: string;
}

export interface FormAssignment {
  participantId: string;
  shareWeight: number;
}

export interface FormItem {
  id: string;
  name: string;
  /** Raw formatted string in input (e.g. "150,000") or empty */
  unitPriceRaw: string;
  /** Parsed integer VND unit price */
  unitPrice: number;
  quantity: number;
  assignments: FormAssignment[];
  /** Whether custom share weights UI is expanded for this item */
  customWeightsOpen?: boolean;
}

export interface BillFormState {
  title: string;
  bankBin: string;
  accountNo: string;
  accountName: string;
  taxPercent: number;
  serviceFeePercent: number;
  discountValue: number;
  discountType: DiscountType;
  roundingMode: RoundingMode;
  participants: FormParticipant[];
  items: FormItem[];
}
