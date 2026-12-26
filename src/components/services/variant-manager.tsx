"use client";

import { useState } from "react";
import toast from "react-hot-toast";

import * as serviceApi from "@/services/service.service";
import type { Service, Variant, VariantInput } from "@/types/servicetype";
import { ConfirmDialog } from "./confirm-dialog";
import { MediaManager } from "./media-manager";
import { showError } from "./service-fields";
import { VariantDialog } from "./variant-dialog";
import { AddVariantCard, VariantCard } from "./variants-space";

export function VariantManager({
  service,
  onChanged,
}: {
  service: Service;
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | null>(null); // variant id or "new"
  const [removing, setRemoving] = useState<Variant | null>(null);

  const variants = (service.variants ?? []).filter((v): v is Variant => !!v);
  const current = variants.find((v) => v.id === editing);

  async function save(input: VariantInput, files: File[]) {
    if (current) {
      await serviceApi.updateVariant(service.id, current.id, input);
      toast.success("Variant updated");
    } else {
      const created = await serviceApi.createVariant(service.id, input);
      toast.success("Variant created");

      if (files.length) {
        try {
          await serviceApi.uploadMedia(service.id, files, created.id);
        } catch (error) {
          showError(error, "Variant saved, but the upload failed. Edit it to try again.");
        }
      }
    }

    setEditing(null);
    await onChanged();
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {variants.map((variant) => (
          <VariantCard
            key={variant.id}
            name={variant.name}
            price={variant.price}
            duration={variant.estimatedDuration}
            status={variant.status}
            images={(variant.media ?? []).map((link) =>
              !link ? null : link.media?.type === "VIDEO" ? (
                <video
                  key={link.id}
                  src={serviceApi.mediaUrl(link)}
                  muted
                  className="size-16 rounded-lg object-cover"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={link.id}
                  src={serviceApi.mediaUrl(link)}
                  alt={link.media?.altText ?? variant.name}
                  className="size-16 rounded-lg object-cover"
                />
              ),
            )}
            onEdit={() => setEditing(variant.id)}
            onDelete={() => setRemoving(variant)}
          />
        ))}
        <AddVariantCard onClick={() => setEditing("new")} />
      </div>

      {editing && (
        <VariantDialog
          key={editing}
          title={current ? "Edit Variant" : "Add Variant"}
          initial={
            current && {
              name: current.name,
              description: current.description,
              price: Number(current.price),
              estimatedDuration: current.estimatedDuration,
              status: current.status === "ACTIVE" ? "ACTIVE" : "INACTIVE",
            }
          }
          mediaSlot={
            current && (
              <MediaManager
                serviceId={service.id}
                variantId={current.id}
                media={current.media}
                onChanged={onChanged}
              />
            )
          }
          onSubmit={save}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={!!removing}
        title={`Delete ${removing?.name ?? "variant"}?`}
        description="It will be marked discontinued. Past appointments keep their history."
        confirmLabel="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          await serviceApi.deleteVariant(service.id, removing.id);
          toast.success("Variant discontinued");
          await onChanged();
        }}
      />
    </>
  );
}