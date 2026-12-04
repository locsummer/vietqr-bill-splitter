import * as React from "react";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  rightSlot?: React.ReactNode;
  className?: string;
}

export function AppHeader({ rightSlot, className }: AppHeaderProps) {
  return (
    <header
      className={cn(
        "flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md sticky top-0 z-30",
        className
      )}
    >
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-lg"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-[1.03]">
            <Receipt className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900">
              Chia Tiền VietQR
            </span>
            <span className="hidden text-[11px] text-muted-foreground sm:block">
              Chia hóa đơn &amp; tạo mã QR tự động
            </span>
          </div>
        </Link>

        {rightSlot ? <div className="flex items-center gap-2">{rightSlot}</div> : null}
      </div>
    </header>
  );
}
