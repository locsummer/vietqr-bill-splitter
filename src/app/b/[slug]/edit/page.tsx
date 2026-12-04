import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EditBillGuard } from "@/components/bill-form/edit-bill-guard";
import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { getBillBySlug } from "@/db/queries";

export const dynamic = "force-dynamic";

interface EditBillPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: EditBillPageProps): Promise<Metadata> {
  const { slug } = await params;
  const bill = await getBillBySlug(slug);

  if (!bill) {
    return { title: "Không tìm thấy hóa đơn" };
  }

  return {
    title: `Sửa hóa đơn: ${bill.title}`,
    robots: { index: false, follow: false },
  };
}

export default async function EditBillPage({ params }: EditBillPageProps) {
  const { slug } = await params;
  const bill = await getBillBySlug(slug);

  if (!bill) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader
        rightSlot={
          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5">
            <Link href={`/b/${bill.slug}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Quay lại
            </Link>
          </Button>
        }
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:py-6">
        <div className="mb-5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Chỉnh sửa hóa đơn
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Trạng thái đã trả của thành viên cũ được giữ nguyên
          </p>
        </div>

        <EditBillGuard bill={bill} />
      </main>
    </div>
  );
}
