"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Info,
  Landmark,
  Pencil,
  Plus,
  Share2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { togglePaidStatusAction } from "@/actions/bill.actions";
import { AppHeader } from "@/components/layout/app-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { PublicBill, PublicParticipant } from "@/db/queries";
import { getBankByBin } from "@/lib/banks";
import type { BillCalculationResult } from "@/lib/calculator";
import { copyToClipboard } from "@/lib/clipboard";
import { formatVndWithSymbol } from "@/lib/format";
import { getEditSecret } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { MemberQrCard } from "./member-qr-card";
import { VietQRModal } from "./vietqr-modal";

export interface BillResultClientProps {
  bill: PublicBill;
  calculation: BillCalculationResult;
}

type FilterMode = "all" | "unpaid" | "paid";

export function BillResultClient({ bill, calculation }: BillResultClientProps) {
  const [editSecret, setEditSecret] = React.useState<string | null>(null);
  const [canNativeShare, setCanNativeShare] = React.useState(false);
  const [participants, setParticipants] = React.useState<PublicParticipant[]>(
    bill.participants
  );
  const [updatingIds, setUpdatingIds] = React.useState<Record<string, boolean>>(
    {}
  );
  const [filter, setFilter] = React.useState<FilterMode>("all");
  const [selectedParticipantId, setSelectedParticipantId] = React.useState<
    string | null
  >(null);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [copiedAccount, setCopiedAccount] = React.useState(false);
  const [showReceiptDetails, setShowReceiptDetails] = React.useState(false);

  React.useEffect(() => {
    setParticipants(bill.participants);
  }, [bill.participants]);

  React.useEffect(() => {
    setEditSecret(getEditSecret(bill.slug));
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, [bill.slug]);

  const isOwner = Boolean(editSecret);
  const bank = React.useMemo(() => getBankByBin(bill.bankBin), [bill.bankBin]);

  const calcByParticipantId = React.useMemo(() => {
    return new Map(calculation.participants.map((p) => [p.participantId, p]));
  }, [calculation.participants]);

  const stats = React.useMemo(() => {
    let payableCount = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let collectedAmount = 0;
    let totalToCollect = 0;

    for (const participant of participants) {
      const calc = calcByParticipantId.get(participant.id);
      const amount = calc?.finalAmount ?? 0;
      if (amount > 0) {
        payableCount += 1;
        totalToCollect += amount;
        if (participant.isPaid) {
          paidCount += 1;
          collectedAmount += amount;
        } else {
          unpaidCount += 1;
        }
      }
    }

    const remainingAmount = Math.max(0, totalToCollect - collectedAmount);
    const percent =
      payableCount > 0 ? Math.round((paidCount / payableCount) * 100) : 100;

    return {
      payableCount,
      paidCount,
      unpaidCount,
      collectedAmount,
      remainingAmount,
      totalToCollect,
      percent,
    };
  }, [participants, calcByParticipantId]);

  const filteredParticipants = React.useMemo(() => {
    return participants.filter((participant) => {
      const amount = calcByParticipantId.get(participant.id)?.finalAmount ?? 0;
      if (filter === "paid") return amount > 0 && participant.isPaid;
      if (filter === "unpaid") return amount > 0 && !participant.isPaid;
      return true;
    });
  }, [participants, calcByParticipantId, filter]);

  const selectedParticipant = React.useMemo(() => {
    if (!selectedParticipantId) return null;
    const participant = participants.find(
      (p) => p.id === selectedParticipantId
    );
    const calc = calcByParticipantId.get(selectedParticipantId);
    if (!participant || !calc) return null;
    return { participant, calc };
  }, [selectedParticipantId, participants, calcByParticipantId]);

  const getShareUrl = () => {
    if (typeof window === "undefined") return `/b/${bill.slug}`;
    return `${window.location.origin}/b/${bill.slug}`;
  };

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(getShareUrl());
    if (ok) {
      setCopiedLink(true);
      toast.success("Đã sao chép link hóa đơn!");
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.error("Không thể sao chép link.");
    }
  };

  const handleShareLink = async () => {
    const url = getShareUrl();
    const displayTotal =
      bill.roundingMode === "ceil_1000"
        ? calculation.totalCollected
        : calculation.grandTotal;

    if (canNativeShare) {
      try {
        await navigator.share({
          title: `Chia tiền: ${bill.title}`,
          text: `Phần chia tiền "${bill.title}" (Tổng ${formatVndWithSymbol(displayTotal)})`,
          url,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    await handleCopyLink();
  };

  const handleCopyAccount = async () => {
    const ok = await copyToClipboard(bill.accountNo);
    if (ok) {
      setCopiedAccount(true);
      toast.success("Đã sao chép số tài khoản");
      window.setTimeout(() => setCopiedAccount(false), 1800);
    }
  };

  const handleTogglePaid = async (participantId: string, nextPaid: boolean) => {
    if (!editSecret) {
      toast.error("Bạn không có quyền cập nhật trạng thái thanh toán.");
      return;
    }

    const previous = participants;

    setParticipants((prev) =>
      prev.map((p) =>
        p.id === participantId
          ? { ...p, isPaid: nextPaid, paidAt: nextPaid ? new Date() : null }
          : p
      )
    );
    setUpdatingIds((prev) => ({ ...prev, [participantId]: true }));

    try {
      const res = await togglePaidStatusAction({
        slug: bill.slug,
        participantId,
        isPaid: nextPaid,
        editSecret,
      });

      if (!res.ok) {
        setParticipants(previous);
        toast.error(res.error);
        return;
      }

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === participantId
            ? { ...p, isPaid: res.data.isPaid, paidAt: res.data.paidAt }
            : p
        )
      );
      toast.success(
        res.data.isPaid ? "Đã đánh dấu đã trả" : "Đã chuyển về chưa trả"
      );
    } catch {
      setParticipants(previous);
      toast.error("Lỗi kết nối khi cập nhật trạng thái.");
    } finally {
      setUpdatingIds((prev) => {
        const next = { ...prev };
        delete next[participantId];
        return next;
      });
    }
  };

  const displayTotal =
    bill.roundingMode === "ceil_1000"
      ? calculation.totalCollected
      : calculation.grandTotal;

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader
        rightSlot={
          <Button asChild variant="outline" size="sm" className="h-8 gap-1.5">
            <Link href="/">
              <Plus className="h-3.5 w-3.5" />
              Hóa đơn mới
            </Link>
          </Button>
        }
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-12 sm:py-6">
        {/* Bill Title & Primary Actions Bar */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {bill.title}
              </h1>
              {isOwner && (
                <Badge variant="success" className="gap-1">
                  <ShieldCheck className="h-3 w-3" />
                  Chủ xị
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {participants.length} người
              </span>
              <span>•</span>
              <span>{bill.items.length} món</span>
              {bill.roundingMode === "ceil_1000" && (
                <>
                  <span>•</span>
                  <Badge variant="secondary" className="px-2 py-0 text-[11px]">
                    Làm tròn 1,000đ
                  </Badge>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {canNativeShare ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 flex-1 gap-1.5 sm:flex-initial"
                  onClick={handleShareLink}
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Chia sẻ
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0"
                  onClick={handleCopyLink}
                  aria-label="Sao chép link"
                  title="Sao chép link"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                className="h-9 flex-1 gap-1.5 sm:flex-initial"
                onClick={handleCopyLink}
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedLink ? "Đã chép link" : "Sao chép link"}
              </Button>
            )}

            {isOwner && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 gap-1.5"
              >
                <Link href={`/b/${bill.slug}/edit`}>
                  <Pencil className="h-3.5 w-3.5" />
                  Sửa
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Responsive 2-Column Content */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left Column: Summary, Bank Account & Receipt */}
          <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
            <Card>
              <CardContent className="space-y-4 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      {bill.roundingMode === "ceil_1000"
                        ? "Tổng thu (sau làm tròn)"
                        : "Tổng hóa đơn"}
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      {formatVndWithSymbol(displayTotal)}
                    </p>
                  </div>

                  {stats.payableCount > 0 && (
                    <Badge
                      variant={
                        stats.paidCount === stats.payableCount
                          ? "success"
                          : "secondary"
                      }
                      className="gap-1 font-semibold"
                    >
                      {stats.paidCount === stats.payableCount && (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {stats.paidCount}/{stats.payableCount} đã trả
                    </Badge>
                  )}
                </div>

                {bill.roundingMode === "ceil_1000" &&
                  calculation.roundingDelta !== 0 && (
                    <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                      <Info className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Hóa đơn gốc {formatVndWithSymbol(calculation.grandTotal)}{" "}
                        (làm tròn{" "}
                        <strong>
                          +{formatVndWithSymbol(calculation.roundingDelta)}
                        </strong>
                        )
                      </span>
                    </div>
                  )}

                {/* Progress Bar */}
                {stats.payableCount > 0 && (
                  <div className="space-y-2">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${stats.percent}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-emerald-700">
                        Đã thu:{" "}
                        <strong className="tabular-nums">
                          {formatVndWithSymbol(stats.collectedAmount)}
                        </strong>
                      </span>
                      <span className="text-slate-600">
                        Còn thiếu:{" "}
                        <strong className="tabular-nums">
                          {formatVndWithSymbol(stats.remainingAmount)}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                <Separator />

                {/* Receiving Bank Account Info */}
                <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                      <Landmark className="h-3.5 w-3.5 text-primary" />
                      <span className="font-semibold text-slate-700">
                        {bank ? bank.shortName : `BIN ${bill.bankBin}`}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate font-mono text-sm font-bold text-slate-900">
                      {bill.accountNo}
                    </p>
                    {bill.accountName && (
                      <p className="truncate text-xs uppercase text-slate-600">
                        {bill.accountName}
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 shrink-0 gap-1 px-2.5 text-xs"
                    onClick={handleCopyAccount}
                  >
                    {copiedAccount ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedAccount ? "Đã chép" : "STK"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Collapsible Full Receipt Summary */}
            <Card>
              <CardHeader className="p-0">
                <button
                  type="button"
                  onClick={() => setShowReceiptDetails((prev) => !prev)}
                  className="flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-slate-50/80 rounded-xl"
                  aria-expanded={showReceiptDetails}
                >
                  <CardTitle className="text-sm font-semibold text-slate-900">
                    Hóa đơn gốc ({bill.items.length} món)
                  </CardTitle>
                  {showReceiptDetails ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
              </CardHeader>

              {showReceiptDetails && (
                <CardContent className="space-y-3 border-t border-slate-100 px-4 pb-4 pt-3 text-sm">
                  <div className="space-y-2">
                    {bill.items.map((item) => {
                      const lineTotal = item.unitPrice * item.quantity;
                      return (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {formatVndWithSymbol(item.unitPrice)} ×{" "}
                              {item.quantity}
                            </p>
                          </div>
                          <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                            {formatVndWithSymbol(lineTotal)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <Separator />

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Tiền món ăn</span>
                      <span className="font-medium text-slate-900 tabular-nums">
                        {formatVndWithSymbol(calculation.subtotal)}
                      </span>
                    </div>

                    {calculation.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>
                          Giảm giá
                          {bill.discountType === "percent"
                            ? ` (${bill.discountValue}%)`
                            : ""}
                        </span>
                        <span className="tabular-nums">
                          -{formatVndWithSymbol(calculation.discountAmount)}
                        </span>
                      </div>
                    )}

                    {calculation.serviceFeeAmount > 0 && (
                      <div className="flex justify-between">
                        <span>Phí dịch vụ ({bill.serviceFeePercent}%)</span>
                        <span className="tabular-nums">
                          +{formatVndWithSymbol(calculation.serviceFeeAmount)}
                        </span>
                      </div>
                    )}

                    {calculation.taxAmount > 0 && (
                      <div className="flex justify-between">
                        <span>VAT ({bill.taxPercent}%)</span>
                        <span className="tabular-nums">
                          +{formatVndWithSymbol(calculation.taxAmount)}
                        </span>
                      </div>
                    )}

                    <Separator />

                    <div className="flex justify-between text-sm font-bold text-slate-900">
                      <span>Tổng hóa đơn</span>
                      <span className="tabular-nums">
                        {formatVndWithSymbol(calculation.grandTotal)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          </div>

          {/* Right Column: Participant List */}
          <section className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Thành viên ({participants.length})
              </h2>

              <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                {(
                  [
                    { id: "all", label: "Tất cả", count: participants.length },
                    { id: "unpaid", label: "Chưa trả", count: stats.unpaidCount },
                    { id: "paid", label: "Đã trả", count: stats.paidCount },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-medium transition-colors tabular-nums",
                      filter === tab.id
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>
            </div>

            {filteredParticipants.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  {filter === "unpaid"
                    ? "Tất cả thành viên đã thanh toán."
                    : filter === "paid"
                      ? "Chưa có ai thanh toán."
                      : "Không có thành viên nào."}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredParticipants.map((participant) => {
                  const calc = calcByParticipantId.get(participant.id);
                  if (!calc) return null;
                  return (
                    <MemberQrCard
                      key={participant.id}
                      participant={participant}
                      calc={calc}
                      isOwner={isOwner}
                      isUpdatingPaid={Boolean(updatingIds[participant.id])}
                      onOpenQr={() => setSelectedParticipantId(participant.id)}
                      onTogglePaid={handleTogglePaid}
                    />
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* VietQR Modal */}
      {selectedParticipant && (
        <VietQRModal
          open={Boolean(selectedParticipant)}
          onOpenChange={(open) => {
            if (!open) setSelectedParticipantId(null);
          }}
          billTitle={bill.title}
          bankBin={bill.bankBin}
          accountNo={bill.accountNo}
          accountName={bill.accountName}
          participantName={selectedParticipant.participant.name}
          amount={selectedParticipant.calc.finalAmount}
        />
      )}
    </div>
  );
}
