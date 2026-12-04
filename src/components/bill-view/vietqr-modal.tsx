"use client";

import * as React from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Check, Copy, Download, Landmark, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { getBankByBin } from "@/lib/banks";
import { formatVndWithSymbol } from "@/lib/format";
import {
  buildDefaultTransferMemo,
  buildVietQRPayload,
  sanitizeTransferMemo,
} from "@/lib/vietqr";

export interface VietQRModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  billTitle: string;
  bankBin: string;
  accountNo: string;
  accountName: string | null;
  participantName: string;
  amount: number;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function VietQRModal({
  open,
  onOpenChange,
  billTitle,
  bankBin,
  accountNo,
  accountName,
  participantName,
  amount,
}: VietQRModalProps) {
  const qrWrapperRef = React.useRef<HTMLDivElement>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const bank = React.useMemo(() => getBankByBin(bankBin), [bankBin]);
  const bankLabel = bank ? `${bank.shortName} (${bank.code})` : `BIN ${bankBin}`;

  const memo = React.useMemo(
    () => buildDefaultTransferMemo(participantName, billTitle, 25),
    [participantName, billTitle]
  );

  const qrData = React.useMemo(() => {
    if (amount <= 0) return { payload: "", error: null as string | null };
    try {
      return {
        payload: buildVietQRPayload({
          bankBin,
          accountNo,
          amount,
          memo,
        }),
        error: null as string | null,
      };
    } catch (err) {
      return {
        payload: "",
        error:
          err instanceof Error
            ? err.message
            : "Không thể tạo mã VietQR cho tài khoản này.",
      };
    }
  }, [bankBin, accountNo, amount, memo]);

  const handleCopy = async (key: string, value: string, label: string) => {
    const ok = await copyText(value);
    if (ok) {
      setCopiedKey(key);
      toast.success(`Đã sao chép ${label}`);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } else {
      toast.error("Không thể sao chép. Vui lòng chọn và sao chép thủ công.");
    }
  };

  const handleDownloadPng = () => {
    const sourceCanvas = qrWrapperRef.current?.querySelector("canvas");
    if (!sourceCanvas) {
      toast.error("Không tìm thấy mã QR để tải về.");
      return;
    }

    const width = 760;
    const height = 1040;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      toast.error("Trình duyệt không hỗ trợ xuất ảnh PNG.");
      return;
    }

    // Soft slate outer background
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, width, height);

    // Main white card
    drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 28);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    // Top emerald header band
    ctx.save();
    drawRoundedRect(ctx, 36, 36, width - 72, 136, 28);
    ctx.clip();
    ctx.fillStyle = "#059669";
    ctx.fillRect(36, 36, width - 72, 136);
    ctx.restore();
    // Square off bottom corners of header band
    ctx.fillStyle = "#059669";
    ctx.fillRect(36, 140, width - 72, 32);

    ctx.textAlign = "center";
    ctx.fillStyle = "#d1fae5";
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("VIETQR • NAPAS 247", width / 2, 86);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 30px system-ui, -apple-system, sans-serif";
    const truncatedTitle =
      billTitle.length > 34 ? `${billTitle.slice(0, 33)}…` : billTitle;
    ctx.fillText(truncatedTitle, width / 2, 134);

    // Participant name & amount
    ctx.fillStyle = "#475569";
    ctx.font = "500 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Phần của ${participantName}`, width / 2, 224);

    ctx.fillStyle = "#047857";
    ctx.font = "800 50px system-ui, -apple-system, sans-serif";
    ctx.fillText(formatVndWithSymbol(amount), width / 2, 286);

    // QR frame
    const qrSize = 400;
    const qrX = (width - qrSize) / 2;
    const qrY = 320;
    drawRoundedRect(ctx, qrX - 18, qrY - 18, qrSize + 36, qrSize + 36, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sourceCanvas, qrX, qrY, qrSize, qrSize);

    // Details box
    const infoY = 776;
    drawRoundedRect(ctx, 76, infoY, width - 152, 192, 16);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "left";
    const leftX = 104;
    const rightX = width - 104;

    const rows: Array<[string, string]> = [
      ["Ngân hàng", bank ? bank.shortName : `BIN ${bankBin}`],
      ["Số tài khoản", accountNo],
      ...(accountName ? [["Chủ tài khoản", accountName] as [string, string]] : []),
      ["Nội dung CK", memo],
    ];

    const startY = infoY + 42;
    const rowGap = rows.length === 4 ? 42 : 52;
    rows.forEach(([label, value], idx) => {
      const y = startY + idx * rowGap;
      ctx.fillStyle = "#64748b";
      ctx.font = "500 21px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(label, leftX, y);

      ctx.fillStyle = "#0f172a";
      ctx.font = "700 22px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      const safeVal = value.length > 26 ? `${value.slice(0, 25)}…` : value;
      ctx.fillText(safeVal, rightX, y);
    });

    const slugPart =
      sanitizeTransferMemo(participantName, 20)
        .toLowerCase()
        .replace(/\s+/g, "-") || "member";
    const link = document.createElement("a");
    link.download = `vietqr-${slugPart}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast.success("Đã tải ảnh mã VietQR về máy!");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto p-5">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <QrCode className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Mã VietQR • {participantName}</DialogTitle>
              <DialogDescription>
                Quét bằng bất kỳ ứng dụng ngân hàng nào tại Việt Nam
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {amount <= 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-muted-foreground">
            {participantName} không cần thanh toán (0đ).
          </div>
        ) : qrData.error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-center text-sm text-destructive">
            {qrData.error}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Amount highlight */}
            <div className="rounded-xl bg-emerald-50/90 px-4 py-3 text-center">
              <p className="text-xs font-medium text-emerald-700">
                Số tiền cần chuyển
              </p>
              <p className="text-2xl font-bold text-emerald-800 tabular-nums">
                {formatVndWithSymbol(amount)}
              </p>
            </div>

            {/* QR Canvas */}
            <div className="flex flex-col items-center">
              <div
                ref={qrWrapperRef}
                className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
              >
                <QRCodeCanvas
                  value={qrData.payload}
                  size={232}
                  level="M"
                  includeMargin
                  bgColor="#ffffff"
                  fgColor="#0f172a"
                />
              </div>
              <p className="mt-2 text-[11px] font-medium text-muted-foreground">
                Chuẩn EMVCo NAPAS 247 • Tự điền số tiền &amp; nội dung
              </p>
            </div>

            {/* Bank & Transfer Details with Copy buttons */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Landmark className="h-3.5 w-3.5" />
                  Ngân hàng
                </span>
                <span className="text-right font-semibold text-slate-900">
                  {bankLabel}
                </span>
              </div>

              {accountName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    Chủ tài khoản
                  </span>
                  <span className="text-right font-semibold uppercase text-slate-900">
                    {accountName}
                  </span>
                </div>
              )}

              <Separator />

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">
                    Số tài khoản
                  </p>
                  <p className="truncate font-mono font-semibold text-slate-900">
                    {accountNo}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
                  onClick={() => handleCopy("account", accountNo, "số tài khoản")}
                >
                  {copiedKey === "account" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Sao chép
                </Button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">Số tiền</p>
                  <p className="truncate font-semibold text-slate-900 tabular-nums">
                    {formatVndWithSymbol(amount)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
                  onClick={() =>
                    handleCopy("amount", String(Math.round(amount)), "số tiền")
                  }
                >
                  {copiedKey === "amount" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Sao chép
                </Button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">
                    Nội dung chuyển khoản
                  </p>
                  <p className="truncate font-mono text-xs font-semibold text-slate-900">
                    {memo}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
                  onClick={() =>
                    handleCopy("memo", memo, "nội dung chuyển khoản")
                  }
                >
                  {copiedKey === "memo" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Sao chép
                </Button>
              </div>
            </div>

            {/* Download PNG button */}
            <Button
              type="button"
              size="lg"
              className="w-full gap-2 font-semibold"
              onClick={handleDownloadPng}
            >
              <Download className="h-4 w-4" />
              Tải ảnh VietQR (.PNG)
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
