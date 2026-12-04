import Link from "next/link";
import { FileQuestion, Plus } from "lucide-react";
import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function BillNotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
        <Card className="w-full">
          <CardContent className="flex flex-col items-center space-y-4 p-7 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <FileQuestion className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-base font-bold text-slate-900">
                Không tìm thấy hóa đơn
              </h1>
              <p className="text-sm text-muted-foreground">
                Đường dẫn không tồn tại hoặc đã bị thay đổi.
              </p>
            </div>
            <Button asChild size="lg" className="w-full gap-2">
              <Link href="/">
                <Plus className="h-4 w-4" />
                Tạo hóa đơn mới
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
