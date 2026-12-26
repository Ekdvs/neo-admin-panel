"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { VariantInput } from "@/types/servicetype";
import { FilePicker } from "./file-picker";
import { showError } from "./service-fields";

type Props = {
  title: string;
  initial?: VariantInput;
  initialFiles?: File[];
  /** Shown instead of the file picker (used for saved variants). */
  mediaSlot?: ReactNode;
  onSubmit: (input: VariantInput, files: File[]) => Promise<void> | void;
  onClose: () => void;
};

export function VariantDialog({ title, initial, initialFiles = [], mediaSlot, onSubmit, onClose }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [duration, setDuration] = useState(initial ? String(initial.estimatedDuration) : "30");
  const [active, setActive] = useState(initial ? initial.status === "ACTIVE" : true);
  const [files, setFiles] = useState<File[]>(initialFiles);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    // Stops this submit from also submitting the Add Service form behind the popup.
    event.stopPropagation();

    if (name.trim().length < 2) return void toast.error("Please enter a variant name.");

    setBusy(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          description: description.trim() || null,
          price: Number(price),
          estimatedDuration: Number(duration),
          status: active ? "ACTIVE" : "INACTIVE",
        },
        files,
      );
    } catch (error) {
      showError(error, "Failed to save variant.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Name, price, time and images.</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="variant-name">Variant Name</Label>
            <Input id="variant-name" required minLength={2} maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="variant-description">Description</Label>
            <Textarea id="variant-description" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="variant-price">Price (Rs.)</Label>
              <Input id="variant-price" type="number" required min={0} max={1000000} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="variant-duration">Duration (minutes)</Label>
              <Input id="variant-duration" type="number" required min={5} max={600} step={1} value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="variant-active" checked={active} onCheckedChange={(on) => setActive(on)} />
            <Label htmlFor="variant-active">Active</Label>
          </div>

          {!mediaSlot && (
            <div className="space-y-2">
              <Label>Images & Videos</Label>
              <FilePicker files={files} onChange={setFiles} disabled={busy} />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving..." : "Save Variant"}
            </Button>
          </DialogFooter>
        </form>

        {mediaSlot && (
          <div className="space-y-2 border-t pt-4">
            <Label>Images & Videos (saved immediately)</Label>
            {mediaSlot}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}