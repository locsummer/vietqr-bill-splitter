"use client";

import * as React from "react";
import { Plus, Users, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { FormParticipant } from "./types";

interface ParticipantsSectionProps {
  participants: FormParticipant[];
  onAddParticipants: (names: string[]) => void;
  onRemoveParticipant: (id: string) => void;
  error?: string;
}

export function ParticipantsSection({
  participants,
  onAddParticipants,
  onRemoveParticipant,
  error,
}: ParticipantsSectionProps) {
  const [nameInput, setNameInput] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleAdd = () => {
    const names = nameInput
      .split(",")
      .map((n) => n.trim())
      .filter((n) => n.length > 0);
    if (names.length === 0) return;

    onAddParticipants(names);
    setNameInput("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <Card id="section-participants">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <CardTitle>Thành viên</CardTitle>
          </div>
          <Badge variant="secondary">{participants.length} người</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <Input
            id="participant-input"
            ref={inputRef}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="VD: An, Bình, Chi (cách nhau dấu phẩy)"
            maxLength={160}
            aria-label="Tên thành viên mới"
            aria-invalid={Boolean(error)}
          />
          <Button
            type="button"
            onClick={handleAdd}
            disabled={!nameInput.trim()}
            className="h-10 shrink-0 px-4"
          >
            <Plus className="h-4 w-4" />
            Thêm
          </Button>
        </div>

        {participants.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {participants.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/80 py-1 pl-3 pr-1.5 text-sm font-medium text-emerald-950"
              >
                <span className="max-w-[160px] truncate">{p.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveParticipant(p.id)}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full text-emerald-700 transition-colors hover:bg-emerald-200/80 hover:text-emerald-950"
                  aria-label={`Xóa ${p.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-3 py-2.5 text-center text-xs text-muted-foreground">
            Chưa có thành viên. Nhập tên ở trên để thêm.
          </p>
        )}

        {error && (
          <p className="text-xs font-medium text-destructive">{error}</p>
        )}
      </CardContent>
    </Card>
  );
}
