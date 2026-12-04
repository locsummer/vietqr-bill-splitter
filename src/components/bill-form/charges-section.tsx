"use client";

import * as React from "react";
import { Percent } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import type { DiscountType, RoundingMode } from "@/db/schema";
import {
  formatNumericInput,
  formatVnd,
  parseDecimalInput,
  parseVndInput,
} from "@/lib/format";
import { cn } from "@/lib/utils";

interface ChargesSectionProps {
  taxPercent: number;
  serviceFeePercent: number;
  discountValue: number;
  discountType: DiscountType;
  roundingMode: RoundingMode;
  onTaxChange: (value: number) => void;
  onServiceFeeChange: (value: number) => void;
  onDiscountValueChange: (value: number) => void;
  onDiscountTypeChange: (type: DiscountType) => void;
  onRoundingModeChange: (mode: RoundingMode) => void;
}

const TAX_PRESETS = [0, 8, 10];
const SERVICE_FEE_PRESETS = [0, 5, 10];

export function ChargesSection({
  taxPercent,
  serviceFeePercent,
  discountValue,
  discountType,
  roundingMode,
  onTaxChange,
  onServiceFeeChange,
  onDiscountValueChange,
  onDiscountTypeChange,
  onRoundingModeChange,
}: ChargesSectionProps) {
  const [taxRaw, setTaxRaw] = React.useState(
    taxPercent > 0 ? String(taxPercent) : ""
  );
  const [serviceFeeRaw, setServiceFeeRaw] = React.useState(
    serviceFeePercent > 0 ? String(serviceFeePercent) : ""
  );
  const [discountRaw, setDiscountRaw] = React.useState(
    discountValue > 0
      ? discountType === "amount"
        ? formatVnd(discountValue)
        : String(discountValue)
      : ""
  );

  // Sync raw strings if parent presets or edit data reset them,
  // while preserving intermediate decimal states like "7." while typing
  React.useEffect(() => {
    setTaxRaw((prev) => {
      if (parseDecimalInput(prev, 0) === taxPercent) {
        if (taxPercent === 0 && prev === "") return prev;
        if (taxPercent > 0 && prev !== "") return prev;
      }
      return taxPercent > 0 ? String(taxPercent) : "";
    });
  }, [taxPercent]);

  React.useEffect(() => {
    setServiceFeeRaw((prev) => {
      if (parseDecimalInput(prev, 0) === serviceFeePercent) {
        if (serviceFeePercent === 0 && prev === "") return prev;
        if (serviceFeePercent > 0 && prev !== "") return prev;
      }
      return serviceFeePercent > 0 ? String(serviceFeePercent) : "";
    });
  }, [serviceFeePercent]);

  React.useEffect(() => {
    setDiscountRaw(
      discountValue > 0
        ? discountType === "amount"
          ? formatVnd(discountValue)
          : String(discountValue)
        : ""
    );
  }, [discountValue, discountType]);

  const handleTaxInput = (raw: string) => {
    setTaxRaw(raw);
    const parsed = Math.min(100, parseDecimalInput(raw, 0));
    onTaxChange(parsed);
  };

  const handleServiceFeeInput = (raw: string) => {
    setServiceFeeRaw(raw);
    const parsed = Math.min(100, parseDecimalInput(raw, 0));
    onServiceFeeChange(parsed);
  };

  const handleDiscountInput = (raw: string) => {
    if (discountType === "amount") {
      const formatted = formatNumericInput(raw);
      setDiscountRaw(formatted);
      onDiscountValueChange(parseVndInput(formatted));
    } else {
      const digits = raw.replace(/\D/g, "");
      if (!digits) {
        setDiscountRaw("");
        onDiscountValueChange(0);
        return;
      }
      const clamped = Math.min(100, Number.parseInt(digits, 10));
      setDiscountRaw(String(clamped));
      onDiscountValueChange(clamped);
    }
  };

  const handleDiscountTypeSwitch = (nextType: DiscountType) => {
    if (nextType === discountType) return;
    onDiscountTypeChange(nextType);
    onDiscountValueChange(0);
    setDiscountRaw("");
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Percent className="h-4 w-4 text-primary" />
          <CardTitle>Thuế, phí &amp; Giảm giá</CardTitle>
        </div>
        <CardDescription>
          Áp dụng theo thứ tự: Tạm tính → Giảm giá → Phí DV → Thuế VAT
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Tax & Service Fee */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="tax-percent">Thuế VAT (%)</Label>
              <div className="flex gap-1">
                {TAX_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onTaxChange(preset)}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-xs font-medium transition-colors",
                      taxPercent === preset
                        ? "bg-primary text-primary-foreground"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    )}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            </div>
            <div className="relative">
              <Input
                id="tax-percent"
                inputMode="decimal"
                value={taxRaw}
                onChange={(e) => handleTaxInput(e.target.value)}
                placeholder="0"
                className="h-10 pr-8 tabular-nums"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                %
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="service-fee-percent">Phí dịch vụ (%)</Label>
              <div className="flex gap-1">
                {SERVICE_FEE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onServiceFeeChange(preset)}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-xs font-medium transition-colors",
                      serviceFeePercent === preset
                        ? "bg-primary text-primary-foreground"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    )}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            </div>
            <div className="relative">
              <Input
                id="service-fee-percent"
                inputMode="decimal"
                value={serviceFeeRaw}
                onChange={(e) => handleServiceFeeInput(e.target.value)}
                placeholder="0"
                className="h-10 pr-8 tabular-nums"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                %
              </span>
            </div>
          </div>
        </div>

        {/* Discount */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="discount-value">Giảm giá / Voucher</Label>
            <div className="inline-flex rounded-lg border bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => handleDiscountTypeSwitch("amount")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                  discountType === "amount"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                )}
              >
                VNĐ
              </button>
              <button
                type="button"
                onClick={() => handleDiscountTypeSwitch("percent")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                  discountType === "percent"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                )}
              >
                %
              </button>
            </div>
          </div>
          <div className="relative">
            <Input
              id="discount-value"
              inputMode="numeric"
              value={discountRaw}
              onChange={(e) => handleDiscountInput(e.target.value)}
              placeholder={discountType === "amount" ? "VD: 100,000" : "VD: 15"}
              className="h-10 pr-10 tabular-nums"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
              {discountType === "amount" ? "đ" : "%"}
            </span>
          </div>
        </div>

        <Separator />

        {/* Rounding Mode */}
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="rounding-mode-switch" className="cursor-pointer">
              Làm tròn lên 1,000đ mỗi người
            </Label>
            <p className="text-xs text-muted-foreground">
              Giúp chuyển khoản nhanh gọn, không bị số lẻ vài trăm đồng
            </p>
          </div>
          <Switch
            id="rounding-mode-switch"
            checked={roundingMode === "ceil_1000"}
            onCheckedChange={(checked) =>
              onRoundingModeChange(checked ? "ceil_1000" : "exact")
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
