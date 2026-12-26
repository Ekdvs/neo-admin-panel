"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Images, Pencil, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import * as serviceApi from "@/services/service.service";
import type { EditableStatus, Service, Variant, VariantInput } from "@/types/servicetype";
import { ConfirmDialog } from "./confirm-dialog";
import { MediaManager } from "./media-manager";

function VariantForm({ variant, onSubmit, onCancel }: {
  variant?: Variant;
  onSubmit: (input: VariantInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(variant?.name ?? "");
  const [description, setDescription] = useState(variant?.description ?? "");
  const [price, setPrice] = useState(variant ? String(variant.price) : "");
  const [duration, setDuration] = useState(variant ? String(variant.estimatedDuration) : "30");
  const [status, setStatus] = useState<EditableStatus>(
    !variant || variant.status === "ACTIVE" ? "ACTIVE" : "INACTIVE",
  );
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim() || null,
        price: Number(price),
        estimatedDuration: Number(duration),
        status,
      });
    } catch {
      // shown by the axios interceptor
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border p-3">
      <div className="space-y-2">
        <Label htmlFor="v-name">Variant name</Label>
        <Input id="v-name" required minLength={2} maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="v-description">Description</Label>
        <Textarea id="v-description" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="v-price">Price (Rs.)</Label>
          <Input id="v-price" type="number" required min={0} max={1000000} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="v-duration">Minutes</Label>
          <Input id="v-duration" type="number" required min={5} max={600} value={duration} onChange={(e) => setDuration(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Status</Label>
          <Select value={status} onValueChange={(v) => v && setStatus(v as EditableStatus)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVE">ACTIVE</SelectItem>
              <SelectItem value="INACTIVE">INACTIVE</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save variant"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function VariantManager({ service, onChanged }: { service: Service; onChanged: () => Promise<void> }) {
  const [editing, setEditing] = useState<string | null>(null); // variant id or "new"
  const [imagesFor, setImagesFor] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Variant | null>(null);

  async function save(input: VariantInput, id?: string) {
    if (id) await serviceApi.updateVariant(service.id, id, input);
    else await serviceApi.createVariant(service.id, input);
    toast.success(id ? "Variant updated" : "Variant created");
    setEditing(null);
    await onChanged();
  }

  return (
    <div className="space-y-3">
      {editing === "new" ? (
        <VariantForm onSubmit={(input) => save(input)} onCancel={() => setEditing(null)} />
      ) : (
        <Button type="button" variant="outline" onClick={() => setEditing("new")}>
          <Plus className="mr-2 size-4" /> Add variant
        </Button>
      )}

      {service.variants.map((variant) =>
        editing === variant.id ? (
          <VariantForm key={variant.id} variant={variant} onSubmit={(input) => save(input, variant.id)} onCancel={() => setEditing(null)} />
        ) : (
          <div key={variant.id} className="space-y-3 rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">
                  {variant.name} <Badge variant={variant.status === "ACTIVE" ? "default" : "secondary"}>{variant.status}</Badge>
                </p>
                <p className="text-muted-foreground text-sm">
                  Rs. {Number(variant.price).toLocaleString()} · {variant.estimatedDuration} min
                </p>
              </div>
              <div className="flex gap-1">
                <Button type="button" size="icon" variant="ghost" aria-label="Variant images"
                  onClick={() => setImagesFor(imagesFor === variant.id ? null : variant.id)}>
                  <Images className="size-4" />
                </Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Edit variant" onClick={() => setEditing(variant.id)}>
                  <Pencil className="size-4" />
                </Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Delete variant"
                  disabled={variant.status === "DISCONTINUED"} onClick={() => setRemoving(variant)}>
                  <Trash2 className="text-destructive size-4" />
                </Button>
              </div>
            </div>
            {imagesFor === variant.id && (
              <MediaManager serviceId={service.id} variantId={variant.id} media={variant.media ?? []} onChanged={onChanged} />
            )}
          </div>
        ),
      )}

      <ConfirmDialog
        open={!!removing}
        title={`Delete ${removing?.name ?? "variant"}?`}
        description="It will be marked discontinued. Past appointments keep their history."
        confirmLabel="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          await serviceApi.deleteVariant(service.id, removing!.id);
          toast.success("Variant discontinued");
          await onChanged();
        }}
      />
    </div>
  );
}
