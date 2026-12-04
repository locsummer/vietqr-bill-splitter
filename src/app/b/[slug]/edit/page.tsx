import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { EditBillGuard } from "@/components/bill-form/edit-bill-guard";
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
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-4 py-5">
      <header className="mb-5 space-y-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="-ml-2 h-8 gap-1.5 text-xs text-muted-foreground"
        >
          <Link href={`/b/${bill.slug}`}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại hóa đơn
          </Link>
        </Button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Pencil className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
              Chỉnh sửa hóa đơn
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              Trạng thái đã thanh toán của thành viên cũ sẽ được giữ nguyên
            </p>
          </div>
        </div>
      </header>

      <EditBillGuard bill={bill} />
    </main>
  );
}
