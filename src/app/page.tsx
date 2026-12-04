import { Receipt } from "lucide-react";
import { BillForm } from "@/components/bill-form/bill-form";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col px-4 py-5">
      <header className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          <Receipt className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900">
            Chia Tiền Đi Ăn
          </h1>
          <p className="text-xs text-muted-foreground">
            Tính nhanh tại bàn • Tạo mã VietQR chuẩn NAPAS247
          </p>
        </div>
      </header>

      <BillForm mode="create" />
    </main>
  );
}
