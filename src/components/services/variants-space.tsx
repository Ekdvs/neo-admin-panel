"use client";

import { useRef, useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ServiceStatus, VariantInput } from "@/types/servicetype";
import { ConfirmDialog } from "./confirm-dialog";
import { FilePreview } from "./file-picker";
import { VariantDialog } from "./variant-dialog";

export type VariantDraft = { key: number; input: VariantInput; files: File[] };

export function VariantCard({
  name,
  price,
  duration,
  status,
  images,
  onEdit,
  onDelete,
}: {
  name: string;
  price: string | number;
  duration: number;
  status: ServiceStatus;
  images: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="flex min-h-[250px] flex-col justify-between gap-3 p-4">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-semibold">{name}</h3>
          <Badge variant={status === "ACTIVE" ? "default" : "secondary"}>{status}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Price: Rs. {Number(price).toLocaleString()}</p>
        <p className="text-sm text-muted-foreground">Duration: {duration} min</p>
        <div className="flex flex-wrap gap-2">{images}</div>
      </div>
      <div className="flex justify-between">
        <Button type="button" variant="outline" size="sm" aria-label="Delete variant" disabled={status === "DISCONTINUED"} onClick={onDelete}>
          <Trash2 className="size-4 text-destructive" />
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onEdit}>
          <Pencil className="size-4" /> Edit
        </Button>
      </div>
    </Card>
  );
}

export function AddVariantCard({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[250px] items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-medium hover:bg-muted"
    >
      <Plus className="size-4" /> Add Variant
    </button>
  );
}

/** Variants that are not saved yet (Add Service page). */
export default function VariantsSpace({
  variants,
  setVariants,
}: {
  variants: VariantDraft[];
  setVariants: (variants: VariantDraft[]) => void;
}) {
  const [editing, setEditing] = useState<VariantDraft | "new" | null>(null);
  const [removing, setRemoving] = useState<VariantDraft | null>(null);
  const nextKey = useRef(0);
  const draft = editing && editing !== "new" ? editing : undefined;

  function save(input: VariantInput, files: File[]) {
    setVariants(
      draft
        ? variants.map((v) => (v.key === draft.key ? { ...v, input, files } : v))
        : [...variants, { key: nextKey.current++, input, files }],
    );
    setEditing(null);
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {variants.map((variant) => (
          <VariantCard
            key={variant.key}
            name={variant.input.name}
            price={variant.input.price}
            duration={variant.input.estimatedDuration}
            status={variant.input.status}
            images={variant.files.map((file, i) => (
              <FilePreview key={i} file={file} className="size-16 rounded-lg object-cover" />
            ))}
            onEdit={() => setEditing(variant)}
            onDelete={() => setRemoving(variant)}
          />
        ))}
        <AddVariantCard onClick={() => setEditing("new")} />
      </div>

      {editing && (
        <VariantDialog
          key={draft?.key ?? "new"}
          title={draft ? "Edit Variant" : "Add Variant"}
          initial={draft?.input}
          initialFiles={draft?.files}
          onSubmit={save}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={!!removing}
        title="Remove this variant?"
        description="It is not saved yet, so it will be removed from the list."
        confirmLabel="Remove"
        onClose={() => setRemoving(null)}
        onConfirm={async () => setVariants(variants.filter((v) => v.key !== removing?.key))}
      />
    </>
  );
}