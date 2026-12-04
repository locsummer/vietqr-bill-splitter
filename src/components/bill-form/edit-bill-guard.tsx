"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { PublicBill } from "@/db/queries";
import { getEditSecret } from "@/lib/storage";
import { BillForm } from "./bill-form";

export interface EditBillGuardProps {
  bill: PublicBill;
}

export function EditBillGuard({ bill }: EditBillGuardProps) {
  const [checked, setChecked] = React.useState(false);
  const [editSecret, setEditSecret] = React.useState<string | null>(null);

  React.useEffect(() => {
    setEditSecret(getEditSecret(bill.slug));
    setChecked(true);
  }, [bill.slug]);

  if (!checked) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang kiểm tra quyền chỉnh sửa...
        </CardContent>
      </Card>
    );
  }

  if (!editSecret) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center space-y-4 p-7 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-slate-900">
              Không có quyền chỉnh sửa hóa đơn
            </h2>
            <p className="text-sm text-muted-foreground">
              Chỉ thiết bị và trình duyệt đã tạo hóa đơn này mới có mã xác thực
              để chỉnh sửa. Nếu bạn là chủ xị, hãy mở lại đường dẫn bằng trình
              duyệt lúc tạo hóa đơn (tránh mở trong chế độ ẩn danh hoặc trình
              duyệt tích hợp của Zalo/Messenger).
            </p>
          </div>
          <Button asChild size="lg" className="w-full gap-2 font-semibold">
            <Link href={`/b/${bill.slug}`}>
              <ArrowLeft className="h-4 w-4" />
              Quay lại trang hóa đơn
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <BillForm
      mode="edit"
      slug={bill.slug}
      editSecret={editSecret}
      initialBill={bill}
    />
  );
}
