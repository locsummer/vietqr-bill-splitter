"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Landmark, Loader2, QrCode, ReceiptText, Save } from "lucide-react";
import { toast } from "sonner";
import { createBillAction, updateBillAction } from "@/actions/bill.actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type { PublicBill } from "@/db/queries";
import type { DiscountType, RoundingMode } from "@/db/schema";
import { calculateBill } from "@/lib/calculator";
import { formatVnd, formatVndWithSymbol } from "@/lib/format";
import {
  getSavedBankInfo,
  saveBankInfo,
  saveEditSecret,
} from "@/lib/storage";
import { billFormSchema, type BillFormInput } from "@/lib/validation";
import { BankSelector } from "./bank-selector";
import { ChargesSection } from "./charges-section";
import { ItemsSection } from "./items-section";
import { LiveSummaryCard } from "./live-summary-card";
import { ParticipantsSection } from "./participants-section";
import type { BillFormState, FormItem, FormParticipant } from "./types";

export type BillFormProps =
  | { mode: "create" }
  | {
      mode: "edit";
      slug: string;
      editSecret: string;
      initialBill: PublicBill;
    };

let localIdCounter = 0;
function createLocalId(prefix: string): string {
  localIdCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${localIdCounter}`;
}

function createEmptyItem(participants: FormParticipant[]): FormItem {
  return {
    id: createLocalId("item"),
    name: "",
    unitPriceRaw: "",
    unitPrice: 0,
    quantity: 1,
    assignments: participants.map((p) => ({
      participantId: p.id,
      shareWeight: 1,
    })),
    customWeightsOpen: false,
  };
}

function buildInitialState(props: BillFormProps): BillFormState {
  if (props.mode === "edit") {
    const { initialBill } = props;
    return {
      title: initialBill.title,
      bankBin: initialBill.bankBin,
      accountNo: initialBill.accountNo,
      accountName: initialBill.accountName ?? "",
      taxPercent: initialBill.taxPercent,
      serviceFeePercent: initialBill.serviceFeePercent,
      discountValue: initialBill.discountValue,
      discountType: initialBill.discountType,
      roundingMode: initialBill.roundingMode,
      participants: initialBill.participants.map((p) => ({
        id: p.id,
        name: p.name,
      })),
      items:
        initialBill.items.length > 0
          ? initialBill.items.map((item) => ({
              id: item.id,
              name: item.name,
              unitPriceRaw: item.unitPrice > 0 ? formatVnd(item.unitPrice) : "",
              unitPrice: item.unitPrice,
              quantity: item.quantity,
              assignments: item.assignments.map((a) => ({
                participantId: a.participantId,
                shareWeight: a.shareWeight,
              })),
              customWeightsOpen: item.assignments.some(
                (a) => a.shareWeight !== 1
              ),
            }))
          : [createEmptyItem([])],
    };
  }

  return {
    title: "",
    bankBin: "",
    accountNo: "",
    accountName: "",
    taxPercent: 0,
    serviceFeePercent: 0,
    discountValue: 0,
    discountType: "amount",
    roundingMode: "exact",
    participants: [],
    items: [createEmptyItem([])],
  };
}

interface FieldErrors {
  title?: string;
  bankBin?: string;
  accountNo?: string;
  accountName?: string;
  participants?: string;
  items?: string;
}

function focusFirstError(errors: FieldErrors) {
  const order: Array<[keyof FieldErrors, string]> = [
    ["title", "bill-title"],
    ["bankBin", "bank-selector"],
    ["accountNo", "account-no"],
    ["participants", "participant-input"],
    ["items", "section-items"],
  ];

  for (const [key, elementId] of order) {
    if (errors[key]) {
      const el = document.getElementById(elementId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        if ("focus" in el && typeof el.focus === "function") {
          el.focus({ preventScroll: true });
        }
      }
      break;
    }
  }
}

export function BillForm(props: BillFormProps) {
  const router = useRouter();
  const [form, setForm] = React.useState<BillFormState>(() =>
    buildInitialState(props)
  );
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Prefill last used bank info in create mode for faster repeat usage
  React.useEffect(() => {
    if (props.mode !== "create") return;
    const saved = getSavedBankInfo();
    if (!saved) return;
    setForm((prev) => {
      if (prev.bankBin || prev.accountNo) return prev;
      return {
        ...prev,
        bankBin: saved.bankBin,
        accountNo: saved.accountNo,
        accountName: saved.accountName,
      };
    });
  }, [props.mode]);

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // Live calculation using the exact same engine as the server
  const calcResult = React.useMemo(
    () =>
      calculateBill({
        participants: form.participants,
        items: form.items.map((item) => ({
          id: item.id,
          name: item.name,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          assignments: item.assignments,
        })),
        taxPercent: form.taxPercent,
        serviceFeePercent: form.serviceFeePercent,
        discountValue: form.discountValue,
        discountType: form.discountType,
        roundingMode: form.roundingMode,
      }),
    [
      form.participants,
      form.items,
      form.taxPercent,
      form.serviceFeePercent,
      form.discountValue,
      form.discountType,
      form.roundingMode,
    ]
  );

  const handleAddParticipants = (names: string[]) => {
    clearFieldError("participants");
    setForm((prev) => {
      const remainingSlots = Math.max(0, 50 - prev.participants.length);
      if (remainingSlots === 0) {
        toast.error("Tối đa 50 thành viên trong một hóa đơn.");
        return prev;
      }

      const added: FormParticipant[] = names
        .slice(0, remainingSlots)
        .map((name) => ({
          id: createLocalId("p"),
          name: name.slice(0, 80),
        }));

      const prevCount = prev.participants.length;
      const nextParticipants = [...prev.participants, ...added];

      const nextItems = prev.items.map((item) => {
        const wasUnassigned = item.assignments.length === 0;
        const wasAllSelected =
          prevCount > 0 && item.assignments.length === prevCount;

        if (wasUnassigned || wasAllSelected) {
          return {
            ...item,
            assignments: [
              ...item.assignments,
              ...added.map((p) => ({ participantId: p.id, shareWeight: 1 })),
            ],
          };
        }
        return item;
      });

      return {
        ...prev,
        participants: nextParticipants,
        items: nextItems,
      };
    });
  };

  const handleRemoveParticipant = (participantId: string) => {
    setForm((prev) => ({
      ...prev,
      participants: prev.participants.filter((p) => p.id !== participantId),
      items: prev.items.map((item) => ({
        ...item,
        assignments: item.assignments.filter(
          (a) => a.participantId !== participantId
        ),
      })),
    }));
  };

  const handleAddItem = () => {
    clearFieldError("items");
    setForm((prev) => {
      if (prev.items.length >= 200) {
        toast.error("Tối đa 200 món trong một hóa đơn.");
        return prev;
      }
      return {
        ...prev,
        items: [...prev.items, createEmptyItem(prev.participants)],
      };
    });
  };

  const handleUpdateItem = (
    itemId: string,
    updater: (item: FormItem) => FormItem
  ) => {
    clearFieldError("items");
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === itemId ? updater(item) : item)),
    }));
  };

  const handleRemoveItem = (itemId: string) => {
    setForm((prev) => {
      if (prev.items.length <= 1) return prev;
      return {
        ...prev,
        items: prev.items.filter((item) => item.id !== itemId),
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const payload: BillFormInput = {
      title: form.title.trim(),
      bankBin: form.bankBin.trim(),
      accountNo: form.accountNo.replace(/\s+/g, "").trim(),
      accountName: form.accountName.trim(),
      taxPercent: form.taxPercent,
      serviceFeePercent: form.serviceFeePercent,
      discountValue: form.discountValue,
      discountType: form.discountType,
      roundingMode: form.roundingMode,
      participants: form.participants.map((p) => ({
        id: p.id,
        name: p.name.trim(),
      })),
      items: form.items.map((item) => ({
        id: item.id,
        name: item.name.trim(),
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        assignments: item.assignments.map((a) => ({
          participantId: a.participantId,
          shareWeight: a.shareWeight,
        })),
      })),
    };

    const parsed = billFormSchema.safeParse(payload);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      const nextErrors: FieldErrors = {
        title: flat.title?.[0],
        bankBin: flat.bankBin?.[0],
        accountNo: flat.accountNo?.[0],
        accountName: flat.accountName?.[0],
        participants: flat.participants?.[0],
        items: flat.items?.[0],
      };

      const firstIssue = parsed.error.issues[0];
      if (firstIssue) {
        const rootKey = firstIssue.path[0];
        if (rootKey === "items" && !nextErrors.items) {
          const itemIdx =
            typeof firstIssue.path[1] === "number" ? firstIssue.path[1] + 1 : null;
          nextErrors.items = itemIdx
            ? `Món #${itemIdx}: ${firstIssue.message}`
            : firstIssue.message;
        }
        if (rootKey === "participants" && !nextErrors.participants) {
          nextErrors.participants = firstIssue.message;
        }
      }

      setFieldErrors(nextErrors);
      focusFirstError(nextErrors);
      toast.error(
        firstIssue?.message ?? "Vui lòng kiểm tra lại thông tin hóa đơn."
      );
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      if (props.mode === "create") {
        const res = await createBillAction(payload);
        if (!res.ok) {
          toast.error(res.error);
          setIsSubmitting(false);
          return;
        }

        saveEditSecret(res.data.slug, res.data.editSecret);
        saveBankInfo({
          bankBin: payload.bankBin,
          accountNo: payload.accountNo,
          accountName: payload.accountName ?? "",
        });
        toast.success("Tạo hóa đơn và mã VietQR thành công!");
        router.push(`/b/${res.data.slug}`);
      } else {
        const res = await updateBillAction({
          slug: props.slug,
          editSecret: props.editSecret,
          data: payload,
        });
        if (!res.ok) {
          toast.error(res.error);
          setIsSubmitting(false);
          return;
        }

        saveBankInfo({
          bankBin: payload.bankBin,
          accountNo: payload.accountNo,
          accountName: payload.accountName ?? "",
        });
        toast.success("Đã lưu thay đổi hóa đơn!");
        router.push(`/b/${res.data.slug}`);
        router.refresh();
      }
    } catch {
      toast.error("Có lỗi kết nối xảy ra. Vui lòng thử lại.");
      setIsSubmitting(false);
    }
  };

  const displayBottomTotal =
    form.roundingMode === "ceil_1000"
      ? calcResult.totalCollected
      : calcResult.grandTotal;

  const submitLabel = isSubmitting ? (
    <>
      <Loader2 className="h-4 w-4 animate-spin" />
      Đang lưu...
    </>
  ) : props.mode === "create" ? (
    <>
      <QrCode className="h-4 w-4" />
      Tạo hóa đơn &amp; QR
    </>
  ) : (
    <>
      <Save className="h-4 w-4" />
      Lưu thay đổi
    </>
  );

  return (
    <form onSubmit={handleSubmit} className="pb-24 lg:pb-8" noValidate>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Main Input Column */}
        <div className="space-y-4 lg:col-span-7">
          {/* 1. Bill Title & Bank Info */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-primary" />
                <CardTitle>Thông tin hóa đơn</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="bill-title">
                  Tên hóa đơn <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="bill-title"
                  value={form.title}
                  onChange={(e) => {
                    clearFieldError("title");
                    setForm((prev) => ({ ...prev, title: e.target.value }));
                  }}
                  placeholder="VD: Lẩu Haidilao tối thứ 6"
                  maxLength={160}
                  aria-invalid={Boolean(fieldErrors.title)}
                />
                {fieldErrors.title && (
                  <p className="text-xs font-medium text-destructive">
                    {fieldErrors.title}
                  </p>
                )}
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Landmark className="h-3.5 w-3.5 text-primary" />
                  <span>Tài khoản nhận tiền (VietQR)</span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bank-selector">
                    Ngân hàng <span className="text-destructive">*</span>
                  </Label>
                  <BankSelector
                    id="bank-selector"
                    value={form.bankBin}
                    onChange={(bin) => {
                      clearFieldError("bankBin");
                      setForm((prev) => ({ ...prev, bankBin: bin }));
                    }}
                    error={fieldErrors.bankBin}
                  />
                  {fieldErrors.bankBin && (
                    <p className="text-xs font-medium text-destructive">
                      {fieldErrors.bankBin}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="account-no">
                      Số tài khoản <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="account-no"
                      value={form.accountNo}
                      onChange={(e) => {
                        clearFieldError("accountNo");
                        const cleaned = e.target.value.replace(
                          /[^A-Za-z0-9]/g,
                          ""
                        );
                        setForm((prev) => ({ ...prev, accountNo: cleaned }));
                      }}
                      placeholder="VD: 0123456789"
                      maxLength={40}
                      className="font-mono"
                      aria-invalid={Boolean(fieldErrors.accountNo)}
                    />
                    {fieldErrors.accountNo && (
                      <p className="text-xs font-medium text-destructive">
                        {fieldErrors.accountNo}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="account-name">
                      Tên chủ TK{" "}
                      <span className="font-normal text-muted-foreground">
                        (tuỳ chọn)
                      </span>
                    </Label>
                    <Input
                      id="account-name"
                      value={form.accountName}
                      onChange={(e) => {
                        clearFieldError("accountName");
                        setForm((prev) => ({
                          ...prev,
                          accountName: e.target.value.toUpperCase(),
                        }));
                      }}
                      placeholder="NGUYEN VAN A"
                      maxLength={120}
                      className="uppercase"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Participants */}
          <ParticipantsSection
            participants={form.participants}
            onAddParticipants={handleAddParticipants}
            onRemoveParticipant={handleRemoveParticipant}
            error={fieldErrors.participants}
          />

          {/* 3. Items & Assignments */}
          <ItemsSection
            items={form.items}
            participants={form.participants}
            onAddItem={handleAddItem}
            onUpdateItem={handleUpdateItem}
            onRemoveItem={handleRemoveItem}
            error={fieldErrors.items}
          />

          {/* 4. Tax, Service Fee, Discount & Rounding */}
          <ChargesSection
            taxPercent={form.taxPercent}
            serviceFeePercent={form.serviceFeePercent}
            discountValue={form.discountValue}
            discountType={form.discountType}
            roundingMode={form.roundingMode}
            onTaxChange={(taxPercent) =>
              setForm((prev) => ({ ...prev, taxPercent }))
            }
            onServiceFeeChange={(serviceFeePercent) =>
              setForm((prev) => ({ ...prev, serviceFeePercent }))
            }
            onDiscountValueChange={(discountValue) =>
              setForm((prev) => ({ ...prev, discountValue }))
            }
            onDiscountTypeChange={(discountType: DiscountType) =>
              setForm((prev) => ({ ...prev, discountType }))
            }
            onRoundingModeChange={(roundingMode: RoundingMode) =>
              setForm((prev) => ({ ...prev, roundingMode }))
            }
          />
        </div>

        {/* Sticky Live Summary Column (Desktop right sidebar, stacked on mobile) */}
        <div className="lg:sticky lg:top-20 lg:col-span-5">
          <LiveSummaryCard
            result={calcResult}
            footerSlot={
              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="hidden w-full lg:inline-flex"
              >
                {submitLabel}
              </Button>
            }
          />
        </div>
      </div>

      {/* Sticky Mobile/Tablet Submit Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">
              {form.roundingMode === "ceil_1000" ? "Tổng thu" : "Tổng hóa đơn"}
            </p>
            <p className="truncate text-lg font-bold text-slate-900 tabular-nums">
              {formatVndWithSymbol(displayBottomTotal)}
            </p>
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="shrink-0"
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
