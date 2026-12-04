"use client";

import * as React from "react";
import { AlertTriangle, Calculator } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { BillCalculationResult } from "@/lib/calculator";
import { formatVndWithSymbol } from "@/lib/format";

interface LiveSummaryCardProps {
  result: BillCalculationResult;
}

export function LiveSummaryCard({ result }: LiveSummaryCardProps) {
  return (
    <Card className="border-emerald-200/80 bg-gradient-to-b from-emerald-50/40 to-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" />
            <CardTitle>Tạm tính chia tiền</CardTitle>
          </div>
          {result.roundingMode === "ceil_1000" && (
            <Badge variant="success">Làm tròn 1,000đ</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {result.unassignedItemIds.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Có <strong>{result.unassignedItemIds.length}</strong> món chưa chọn
              người ăn. Vui lòng chọn ít nhất 1 thành viên cho mỗi món.
            </span>
          </div>
        )}

        {/* Bill totals */}
        <div className="space-y-1.5 text-slate-600">
          <div className="flex justify-between">
            <span>Tạm tính các món</span>
            <span className="font-medium text-slate-900 tabular-nums">
              {formatVndWithSymbol(result.subtotal)}
            </span>
          </div>

          {result.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Giảm giá</span>
              <span className="font-medium tabular-nums">
                -{formatVndWithSymbol(result.discountAmount)}
              </span>
            </div>
          )}

          {result.serviceFeeAmount > 0 && (
            <div className="flex justify-between">
              <span>Phí dịch vụ</span>
              <span className="font-medium text-slate-900 tabular-nums">
                +{formatVndWithSymbol(result.serviceFeeAmount)}
              </span>
            </div>
          )}

          {result.taxAmount > 0 && (
            <div className="flex justify-between">
              <span>Thuế VAT</span>
              <span className="font-medium text-slate-900 tabular-nums">
                +{formatVndWithSymbol(result.taxAmount)}
              </span>
            </div>
          )}

          <Separator className="my-2" />

          <div className="flex items-baseline justify-between">
            <span className="font-semibold text-slate-900">Tổng hóa đơn</span>
            <span className="text-lg font-bold text-primary tabular-nums">
              {formatVndWithSymbol(result.grandTotal)}
            </span>
          </div>

          {result.roundingMode === "ceil_1000" && result.roundingDelta > 0 && (
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Tổng thu sau làm tròn (+{formatVndWithSymbol(result.roundingDelta)} dư)</span>
              <span className="font-semibold text-slate-700 tabular-nums">
                {formatVndWithSymbol(result.totalCollected)}
              </span>
            </div>
          )}
        </div>

        {/* Per-participant preview */}
        {result.participants.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Dự kiến mỗi người trả
              </p>
              <div className="divide-y divide-slate-100 rounded-lg border bg-white">
                {result.participants.map((p) => (
                  <div
                    key={p.participantId}
                    className="flex items-center justify-between px-3 py-2"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-medium text-slate-900">
                        {p.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.items.length} món
                      </p>
                    </div>
                    <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                      {formatVndWithSymbol(p.finalAmount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
