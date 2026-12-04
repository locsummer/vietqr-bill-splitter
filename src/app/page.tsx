import { BillForm } from "@/components/bill-form/bill-form";
import { AppHeader } from "@/components/layout/app-header";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:py-6">
        <div className="mb-5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Tạo hóa đơn chia tiền
          </h1>
        </div>

        <BillForm mode="create" />
      </main>
    </div>
  );
}
