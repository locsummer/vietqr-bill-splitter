"use client";

import * as React from "react";
import { Building2, Check, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getBankByBin, searchBanks } from "@/lib/banks";
import { cn } from "@/lib/utils";

interface BankSelectorProps {
  value: string;
  onChange: (bankBin: string) => void;
  error?: string;
  id?: string;
}

export function BankSelector({
  value,
  onChange,
  error,
  id = "bank-selector",
}: BankSelectorProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const selectedBank = React.useMemo(
    () => (value ? getBankByBin(value) : undefined),
    [value]
  );

  const filteredBanks = React.useMemo(() => searchBanks(query), [query]);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      // Focus search input after popover mounts
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={Boolean(error)}
          className={cn(
            "h-11 w-full justify-between px-3 font-normal",
            !selectedBank && "text-muted-foreground",
            error && "border-destructive focus-visible:ring-destructive"
          )}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
            {selectedBank ? (
              <span className="flex min-w-0 items-center gap-2 truncate">
                <span className="truncate font-medium text-foreground">
                  {selectedBank.shortName}
                </span>
                <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  {selectedBank.code}
                </span>
              </span>
            ) : (
              <span>Chọn ngân hàng nhận tiền...</span>
            )}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0" align="start">
        <div className="flex items-center border-b px-3 py-2">
          <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm VCB, MB, Techcombank, BIN..."
            className="h-8 border-0 p-0 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        <div
          className="max-h-64 overflow-y-auto p-1"
          role="listbox"
          aria-label="Danh sách ngân hàng"
        >
          {filteredBanks.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Không tìm thấy ngân hàng phù hợp.
            </div>
          ) : (
            filteredBanks.map((bank) => {
              const isSelected = bank.bin === value;
              return (
                <button
                  key={bank.bin}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(bank.bin);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-2.5 text-left text-sm transition-colors hover:bg-slate-100",
                    isSelected && "bg-emerald-50 text-emerald-900 hover:bg-emerald-50"
                  )}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{bank.shortName}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        {bank.code}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {bank.name}
                    </p>
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-primary" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
