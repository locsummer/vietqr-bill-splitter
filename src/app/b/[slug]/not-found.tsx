import Link from "next/link";
import { FileQuestion, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function BillNotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center px-4 py-10">
      <Card className="w-full">
        <CardContent className="flex flex-col items-center space-y-4 p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <FileQuestion className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-slate-900">
              Không tìm thấy hóa đơn
            </h1>
            <p className="text-sm text-muted-foreground">
              Đường dẫn hóa đơn không tồn tại hoặc đã bị thay đổi. Vui lòng kiểm
              tra lại đường dẫn được chia sẻ.
            </p>
          </div>
          <Button asChild size="lg" className="w-full gap-2 font-semibold">
            <Link href="/">
              <Plus className="h-4 w-4" />
              Tạo hóa đơn chia tiền mới
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
