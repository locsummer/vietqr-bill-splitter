"use client";

import * as React from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Loader2,
  QrCode,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { PublicParticipant } from "@/db/queries";
import type { ParticipantCalculation } from "@/lib/calculator";
import { formatVndWithSymbol } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface MemberQrCardProps {
  participant: PublicParticipant;
  calc: ParticipantCalculation;
  isOwner: boolean;
  isUpdatingPaid: boolean;
  onOpenQr: () => void;
  onTogglePaid: (participantId: string, nextPaid: boolean) => void;
}

function formatWeightBadge(shareWeight: number, totalWeight: number): string {
  const formatNum = (n: number) =>
    Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
  return `${formatNum(shareWeight)}/${formatNum(totalWeight)} phần`;
}

export function MemberQrCard({
  participant,
  calc,
  isOwner,
  isUpdatingPaid,
  onOpenQr,
  onTogglePaid,
}: MemberQrCardProps) {
  const [expanded, setExpanded] = React.useState(false);

  const hasAmountToPay = calc.finalAmount > 0;
  const isPaid = participant.isPaid;

  return (
    <Card
      className={cn(
        "overflow-hidden transition-colors",
        isPaid && hasAmountToPay && "border-emerald-200 bg-emerald-50/30"
      )}
    >
      <CardContent className="p-4">
        {/* Top row: Name + status + amount */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-base font-bold text-slate-900">
                {participant.name}
              </h3>
              {!hasAmountToPay ? (
                <Badge variant="secondary">Không cần trả</Badge>
              ) : isPaid ? (
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  Đã trả
                </Badge>
              ) : (
                <Badge variant="warning">Chưa trả</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {calc.items.length > 0
                ? `${calc.items.length} món đã chia`
                : "Không tham gia món nào"}
            </p>
          </div>

          <div className="shrink-0 text-right">
            <p
              className={cn(
                "text-lg font-extrabold tabular-nums",
                isPaid && hasAmountToPay
                  ? "text-emerald-700"
                  : hasAmountToPay
                    ? "text-slate-900"
                    : "text-muted-foreground"
              )}
            >
              {formatVndWithSymbol(calc.finalAmount)}
            </p>
            {calc.roundingAdjustment !== 0 && (
              <p className="text-[11px] text-muted-foreground tabular-nums">
                (Làm tròn{" "}
                {calc.roundingAdjustment > 0 ? "+" : ""}
                {formatVndWithSymbol(calc.roundingAdjustment)})
              </p>
            )}
          </div>
        </div>

        {/* Action row */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {hasAmountToPay ? (
            <Button
              type="button"
              size="sm"
              variant={isPaid ? "outline" : "default"}
              className="h-9 flex-1 gap-1.5 font-semibold"
              onClick={onOpenQr}
            >
              <QrCode className="h-4 w-4" />
              {isPaid ? "Xem lại VietQR" : "Quét VietQR"}
            </Button>
          ) : (
            <div className="flex h-9 flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs font-medium text-muted-foreground">
              Không cần thanh toán
            </div>
          )}

          {isOwner && hasAmountToPay && (
            <Button
              type="button"
              size="sm"
              variant={isPaid ? "secondary" : "outline"}
              disabled={isUpdatingPaid}
              className={cn(
                "h-9 gap-1.5 font-medium",
                !isPaid &&
                  "border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
              )}
              onClick={() => onTogglePaid(participant.id, !isPaid)}
            >
              {isUpdatingPaid ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isPaid ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <Circle className="h-4 w-4" />
              )}
              {isPaid ? "Đã nhận tiền" : "Đánh dấu đã trả"}
            </Button>
          )}
        </div>

        {/* Expandable breakdown toggle */}
        {calc.items.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-lg bg-slate-100/80 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              aria-expanded={expanded}
            >
              <span>
                {expanded ? "Ẩn chi tiết món ăn" : "Xem chi tiết món & thuế phí"}
              </span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {expanded && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-slate-200/80 bg-white p-3 text-xs">
                <div className="space-y-1.5">
                  {calc.items.map((item) => (
                    <div
                      key={item.itemId}
                      className="flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">
                          {item.itemName}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatWeightBadge(item.shareWeight, item.totalWeight)}{" "}
                          • Món {formatVndWithSymbol(item.itemTotal)}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold text-slate-800 tabular-nums">
                        {formatVndWithSymbol(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                {(calc.discountShare > 0 ||
                  calc.serviceFeeShare > 0 ||
                  calc.taxShare > 0 ||
                  calc.roundingAdjustment !== 0) && (
                  <>
                    <Separator />
                    <div className="space-y-1 text-slate-600">
                      <div className="flex justify-between">
                        <span>Tạm tính món ăn</span>
                        <span className="tabular-nums">
                          {formatVndWithSymbol(calc.subtotal)}
                        </span>
                      </div>
                      {calc.discountShare > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Giảm giá (theo tỷ trọng)</span>
                          <span className="tabular-nums">
                            -{formatVndWithSymbol(calc.discountShare)}
                          </span>
                        </div>
                      )}
                      {calc.serviceFeeShare > 0 && (
                        <div className="flex justify-between">
                          <span>Phí dịch vụ (theo tỷ trọng)</span>
                          <span className="tabular-nums">
                            +{formatVndWithSymbol(calc.serviceFeeShare)}
                          </span>
                        </div>
                      )}
                      {calc.taxShare > 0 && (
                        <div className="flex justify-between">
                          <span>Thuế VAT (theo tỷ trọng)</span>
                          <span className="tabular-nums">
                            +{formatVndWithSymbol(calc.taxShare)}
                          </span>
                        </div>
                      )}
                      {calc.roundingAdjustment !== 0 && (
                        <div className="flex justify-between">
                          <span>Điều chỉnh làm tròn</span>
                          <span className="tabular-nums">
                            {calc.roundingAdjustment > 0 ? "+" : ""}
                            {formatVndWithSymbol(calc.roundingAdjustment)}
                          </span>
                        </div>
                      )}
                    </div>
                  </>
                )}

                <Separator />
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Tổng cần trả</span>
                  <span className="tabular-nums">
                    {formatVndWithSymbol(calc.finalAmount)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
