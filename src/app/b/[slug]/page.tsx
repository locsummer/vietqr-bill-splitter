import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BillResultClient } from "@/components/bill-view/bill-result-client";
import { getBillBySlug, type PublicBill } from "@/db/queries";
import { calculateBill } from "@/lib/calculator";
import { formatVndWithSymbol } from "@/lib/format";

export const dynamic = "force-dynamic";

interface BillPageProps {
  params: Promise<{ slug: string }>;
}

function computeBillResult(bill: PublicBill) {
  return calculateBill({
    participants: bill.participants.map((p) => ({ id: p.id, name: p.name })),
    items: bill.items.map((item) => ({
      id: item.id,
      name: item.name,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      assignments: item.assignments.map((a) => ({
        participantId: a.participantId,
        shareWeight: a.shareWeight,
      })),
    })),
    taxPercent: bill.taxPercent,
    serviceFeePercent: bill.serviceFeePercent,
    discountValue: bill.discountValue,
    discountType: bill.discountType,
    roundingMode: bill.roundingMode,
  });
}

export async function generateMetadata({
  params,
}: BillPageProps): Promise<Metadata> {
  const { slug } = await params;
  const bill = await getBillBySlug(slug);

  if (!bill) {
    return {
      title: "Không tìm thấy hóa đơn",
      description: "Hóa đơn không tồn tại hoặc đường dẫn không hợp lệ.",
    };
  }

  const calculation = computeBillResult(bill);
  const displayTotal =
    bill.roundingMode === "ceil_1000"
      ? calculation.totalCollected
      : calculation.grandTotal;
  const title = `Chia tiền: ${bill.title}`;
  const description = `Tổng ${formatVndWithSymbol(displayTotal)} • ${bill.participants.length} người tham gia • Quét VietQR tự động điền số tiền.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function BillResultPage({ params }: BillPageProps) {
  const { slug } = await params;
  const bill = await getBillBySlug(slug);

  if (!bill) {
    notFound();
  }

  const calculation = computeBillResult(bill);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-4 py-5">
      <BillResultClient bill={bill} calculation={calculation} />
    </main>
  );
}
