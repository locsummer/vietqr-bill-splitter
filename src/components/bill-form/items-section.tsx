"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  Minus,
  Plus,
  Scale,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  formatNumericInput,
  formatVnd,
  formatVndWithSymbol,
  parseVndInput,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { FormItem, FormParticipant } from "./types";

interface ItemsSectionProps {
  items: FormItem[];
  participants: FormParticipant[];
  onAddItem: () => void;
  onUpdateItem: (itemId: string, updater: (item: FormItem) => FormItem) => void;
  onRemoveItem: (itemId: string) => void;
  error?: string;
}

const QUICK_WEIGHTS = [0.5, 1, 1.5, 2];

export function ItemsSection({
  items,
  participants,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  error,
}: ItemsSectionProps) {
  const handlePriceChange = (itemId: string, raw: string) => {
    const formatted = formatNumericInput(raw);
    const parsed = parseVndInput(formatted);
    onUpdateItem(itemId, (item) => ({
      ...item,
      unitPriceRaw: formatted,
      unitPrice: parsed,
    }));
  };

  const handleMultiplyThousand = (itemId: string) => {
    onUpdateItem(itemId, (item) => {
      if (item.unitPrice <= 0) return item;
      const next = Math.min(1_000_000_000, item.unitPrice * 1000);
      return {
        ...item,
        unitPrice: next,
        unitPriceRaw: formatVnd(next),
      };
    });
  };

  const handleQuantityChange = (itemId: string, delta: number) => {
    onUpdateItem(itemId, (item) => ({
      ...item,
      quantity: Math.min(999, Math.max(1, item.quantity + delta)),
    }));
  };

  const handleToggleParticipant = (itemId: string, participantId: string) => {
    onUpdateItem(itemId, (item) => {
      const exists = item.assignments.some(
        (a) => a.participantId === participantId
      );
      if (exists) {
        return {
          ...item,
          assignments: item.assignments.filter(
            (a) => a.participantId !== participantId
          ),
        };
      }
      return {
        ...item,
        assignments: [...item.assignments, { participantId, shareWeight: 1 }],
      };
    });
  };

  const handleToggleAllParticipants = (itemId: string) => {
    if (participants.length === 0) return;
    onUpdateItem(itemId, (item) => {
      const assignedIds = new Set(item.assignments.map((a) => a.participantId));
      const allSelected = participants.every((p) => assignedIds.has(p.id));
      if (allSelected) {
        return { ...item, assignments: [] };
      }
      const existingWeights = new Map(
        item.assignments.map((a) => [a.participantId, a.shareWeight])
      );
      return {
        ...item,
        assignments: participants.map((p) => ({
          participantId: p.id,
          shareWeight: existingWeights.get(p.id) ?? 1,
        })),
      };
    });
  };

  const handleWeightChange = (
    itemId: string,
    participantId: string,
    weight: number
  ) => {
    const safeWeight = Math.min(100, Math.max(0.1, Math.round(weight * 100) / 100));
    onUpdateItem(itemId, (item) => ({
      ...item,
      assignments: item.assignments.map((a) =>
        a.participantId === participantId ? { ...a, shareWeight: safeWeight } : a
      ),
    }));
  };

  const handleToggleCustomWeights = (itemId: string) => {
    onUpdateItem(itemId, (item) => ({
      ...item,
      customWeightsOpen: !item.customWeightsOpen,
    }));
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-primary" />
            <CardTitle>Danh sách món ăn</CardTitle>
          </div>
          <Badge variant="secondary">{items.length} món</Badge>
        </div>
        <CardDescription>
          Nhập món, đơn giá và chạm vào tên người ăn để chia tiền nhanh
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.map((item, idx) => {
          const lineTotal = item.unitPrice * item.quantity;
          const assignedMap = new Map(
            item.assignments.map((a) => [a.participantId, a.shareWeight])
          );
          const allSelected =
            participants.length > 0 &&
            participants.every((p) => assignedMap.has(p.id));
          const hasCustomWeights = item.assignments.some(
            (a) => a.shareWeight !== 1
          );
          const showWeightControls =
            Boolean(item.customWeightsOpen) || hasCustomWeights;
          const isUnassigned = item.assignments.length === 0;

          return (
            <div
              key={item.id}
              className={cn(
                "space-y-3 rounded-xl border bg-slate-50/60 p-3.5 transition-colors",
                isUnassigned && participants.length > 0
                  ? "border-amber-300 bg-amber-50/30"
                  : "border-slate-200"
              )}
            >
              {/* Item header & name */}
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-200/80 text-xs font-semibold text-slate-700">
                  {idx + 1}
                </span>
                <Input
                  value={item.name}
                  onChange={(e) =>
                    onUpdateItem(item.id, (prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  placeholder="Tên món (VD: Lẩu Thái, Bia Tiger...)"
                  maxLength={160}
                  className="h-10 bg-white"
                  aria-label={`Tên món số ${idx + 1}`}
                />
                {items.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => onRemoveItem(item.id)}
                    className="h-10 w-10 shrink-0 text-slate-400 hover:bg-red-50 hover:text-destructive"
                    aria-label={`Xóa món số ${idx + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {/* Price & Quantity */}
              <div className="grid grid-cols-[1fr_auto] items-center gap-2.5">
                <div className="relative flex items-center">
                  <Input
                    inputMode="numeric"
                    value={item.unitPriceRaw}
                    onChange={(e) => handlePriceChange(item.id, e.target.value)}
                    placeholder="Đơn giá (VNĐ)"
                    className="h-10 bg-white pr-14 font-medium tabular-nums"
                    aria-label={`Đơn giá món số ${idx + 1}`}
                  />
                  {item.unitPrice > 0 && item.unitPrice < 10_000 ? (
                    <button
                      type="button"
                      onClick={() => handleMultiplyThousand(item.id)}
                      className="absolute right-1.5 rounded-md bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-200"
                      title="Nhân 1,000đ"
                    >
                      +000
                    </button>
                  ) : (
                    <span className="pointer-events-none absolute right-3 text-xs font-medium text-muted-foreground">
                      đ
                    </span>
                  )}
                </div>

                <div className="flex items-center rounded-lg border bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => handleQuantityChange(item.id, -1)}
                    disabled={item.quantity <= 1}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
                    aria-label="Giảm số lượng"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQuantityChange(item.id, 1)}
                    disabled={item.quantity >= 999}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
                    aria-label="Tăng số lượng"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Line total */}
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Thành tiền:{" "}
                  <strong className="font-semibold text-slate-900 tabular-nums">
                    {formatVndWithSymbol(lineTotal)}
                  </strong>
                </span>

                {participants.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleAllParticipants(item.id)}
                      className={cn(
                        "rounded-md px-2 py-1 text-xs font-medium transition-colors",
                        allSelected
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200/70 text-slate-700 hover:bg-slate-200"
                      )}
                    >
                      {allSelected ? "Bỏ chọn hết" : "Chọn tất cả"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCustomWeights(item.id)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                        showWeightControls
                          ? "bg-slate-800 text-white"
                          : "bg-slate-200/70 text-slate-700 hover:bg-slate-200"
                      )}
                      title="Chia theo tỷ lệ (VD: 0.5x, 2x)"
                    >
                      <Scale className="h-3 w-3" />
                      Tỷ lệ
                    </button>
                  </div>
                )}
              </div>

              {/* Participant assignment chips */}
              {participants.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {participants.map((p) => {
                      const weight = assignedMap.get(p.id);
                      const isAssigned = weight !== undefined;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleToggleParticipant(item.id, p.id)}
                          className={cn(
                            "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all",
                            isAssigned
                              ? "border-primary bg-primary text-primary-foreground shadow-xs"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-100"
                          )}
                        >
                          {isAssigned && <Check className="h-3 w-3 shrink-0" />}
                          <span className="max-w-[120px] truncate">{p.name}</span>
                          {isAssigned && weight !== 1 && (
                            <span className="rounded bg-white/20 px-1 text-[10px] font-bold">
                              ×{weight}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom share weight controls */}
                  {showWeightControls && item.assignments.length > 0 && (
                    <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Tỷ lệ phần ăn của từng người (mặc định 1 phần):
                      </p>
                      <div className="space-y-1.5">
                        {item.assignments.map((assignment) => {
                          const participant = participants.find(
                            (p) => p.id === assignment.participantId
                          );
                          if (!participant) return null;
                          return (
                            <div
                              key={assignment.participantId}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="truncate font-medium text-slate-800">
                                {participant.name}
                              </span>
                              <div className="flex items-center gap-1">
                                {QUICK_WEIGHTS.map((w) => (
                                  <button
                                    key={w}
                                    type="button"
                                    onClick={() =>
                                      handleWeightChange(
                                        item.id,
                                        assignment.participantId,
                                        w
                                      )
                                    }
                                    className={cn(
                                      "rounded px-2 py-1 text-[11px] font-semibold transition-colors",
                                      assignment.shareWeight === w
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                    )}
                                  >
                                    ×{w}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isUnassigned && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>Chưa chọn người ăn món này</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Hãy thêm thành viên ở mục trên để chọn người ăn.
                </p>
              )}
            </div>
          );
        })}

        <Button
          type="button"
          variant="outline"
          onClick={onAddItem}
          className="h-11 w-full border-dashed border-primary/50 text-primary hover:bg-emerald-50 hover:text-primary"
        >
          <Plus className="h-4 w-4" />
          Thêm món mới
        </Button>

        {error && (
          <p className="text-xs font-medium text-destructive">{error}</p>
        )}
      </CardContent>
    </Card>
  );
}
