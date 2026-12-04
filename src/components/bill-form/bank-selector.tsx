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
  const [activeIndex, setActiveIndex] = React.useState(0);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  const selectedBank = React.useMemo(
    () => (value ? getBankByBin(value) : undefined),
    [value]
  );

  const filteredBanks = React.useMemo(() => searchBanks(query), [query]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const handleSelect = (bin: string) => {
    onChange(bin);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredBanks.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = (activeIndex + 1) % filteredBanks.length;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const next =
        (activeIndex - 1 + filteredBanks.length) % filteredBanks.length;
      setActiveIndex(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredBanks[activeIndex];
      if (target) handleSelect(target.bin);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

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
            "h-10 w-full justify-between bg-white px-3 font-normal shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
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
              <span>Chọn ngân hàng...</span>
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
            onKeyDown={handleKeyDown}
            placeholder="Tìm VCB, MB, Techcombank..."
            className="h-8 border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        <div
          ref={listRef}
          className="max-h-64 overflow-y-auto p-1"
          role="listbox"
          aria-label="Danh sách ngân hàng"
        >
          {filteredBanks.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              Không tìm thấy ngân hàng.
            </div>
          ) : (
            filteredBanks.map((bank, idx) => {
              const isSelected = bank.bin === value;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={bank.bin}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(bank.bin)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                    isSelected
                      ? "bg-emerald-50 text-emerald-900"
                      : isActive
                        ? "bg-slate-100 text-slate-900"
                        : "hover:bg-slate-100"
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
