"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { TextField } from "@/components/ui/text-field";

export const CURRENCIES: { code: string; label: string }[] = [
  { code: "MYR", label: "MYR · Malaysian ringgit" },
  { code: "SGD", label: "SGD · Singapore dollar" },
  { code: "THB", label: "THB · Thai baht" },
  { code: "IDR", label: "IDR · Indonesian rupiah" },
  { code: "JPY", label: "JPY · Japanese yen" },
  { code: "KRW", label: "KRW · South Korean won" },
  { code: "CNY", label: "CNY · Chinese yuan" },
  { code: "TWD", label: "TWD · New Taiwan dollar" },
  { code: "HKD", label: "HKD · Hong Kong dollar" },
  { code: "AUD", label: "AUD · Australian dollar" },
  { code: "USD", label: "USD · US dollar" },
  { code: "EUR", label: "EUR · Euro" },
  { code: "GBP", label: "GBP · British pound" },
];

export function CreateSplitRoomDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("MYR");
  const [creating, setCreating] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const { roomId } = await apiPost<{ roomId: string }>("/api/split", { name, currency });
      router.push(`/split/r/${roomId}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setCreating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !creating && onOpenChange(o)}>
      <DialogContent>
        <form onSubmit={create} className="flex flex-col gap-4">
          <DialogTitle>New split room</DialogTitle>
          <DialogDescription>For a trip, a house, a dinner, or anything you share costs for.</DialogDescription>
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            required
            autoFocus
            labelBg="bg-surface-container-high"
            supportingText="e.g. Langkawi trip, Housemates"
          />
          <Select
            label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            labelBg="bg-surface-container-high"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </Select>
          <DialogActions>
            <Button type="button" variant="text" onClick={() => onOpenChange(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" variant="text" disabled={creating || !name.trim()}>
              {creating ? "Creating…" : "Create"}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
