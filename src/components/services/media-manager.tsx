"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowRight, Star, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import * as serviceApi from "@/services/service.service";
import type { MediaLink } from "@/types/servicetype";
import { ConfirmDialog } from "./confirm-dialog";
import { DropZone, moveItem, useDragSort, validateFiles } from "./drop-zone";
import { showError } from "./service-fields";

type Props = {
  serviceId: string;
  variantId?: string;
  media?: (MediaLink | null)[] | null;
  onChanged: () => Promise<void>;
};

export function MediaManager({ serviceId, variantId, media, onChanged }: Props) {
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<MediaLink | null>(null);
  // New order shown immediately, while the server is saving it.
  const [order, setOrder] = useState<string[] | null>(null);

  const saved = (media ?? []).filter((m): m is MediaLink => !!m);
  const links = order
    ? [...saved].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    : saved;
  const main = serviceApi.mainMedia(links);

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      await onChanged();
    } catch (error) {
      showError(error, "Media action failed.");
    } finally {
      setOrder(null);
      setBusy(false);
    }
  }

  function upload(files: File[]) {
    if (!validateFiles(files, links.length)) return;
    run(() => serviceApi.uploadMedia(serviceId, files, variantId), "Uploaded");
  }

  function move(from: number, to: number) {
    const ids = moveItem(links.map((m) => m.id), from, to);
    setOrder(ids);
    run(() => serviceApi.reorderMedia(serviceId, ids, variantId), "Order saved");
  }

  const { dragProps, dragClass } = useDragSort(move, busy);

  return (
    <div className="space-y-3">
      <DropZone onFiles={upload} disabled={busy} busy={busy} />

      {links.length > 1 && (
        <p className="text-xs text-muted-foreground">
          Drag to change position. The new order is saved automatically.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {links.map((link, i) => (
          <div
            key={link.id}
            {...dragProps(i)}
            className={`cursor-grab space-y-1 rounded-lg border p-2 active:cursor-grabbing ${dragClass(i)}`}
          >
            <div className="relative">
              {link.media?.type === "VIDEO" ? (
                <video
                  src={serviceApi.mediaUrl(link)}
                  controls
                  draggable={false}
                  className="aspect-square w-full rounded-md object-cover"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={serviceApi.mediaUrl(link)}
                  alt={link.media?.altText ?? ""}
                  draggable={false}
                  className="aspect-square w-full rounded-md object-cover"
                />
              )}
              {main?.id === link.id && <Badge className="absolute left-1 top-1">Main</Badge>}
            </div>

            <div className="flex justify-between">
              <Button type="button" size="icon" variant="ghost" aria-label="Move left"
                disabled={busy || i === 0} onClick={() => move(i, i - 1)}>
                <ArrowLeft className="size-4" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Set as main image"
                disabled={busy || main?.id === link.id || link.media?.type !== "IMAGE"}
                onClick={() => move(i, 0)}>
                <Star className="size-4" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Delete"
                disabled={busy} onClick={() => setRemoving(link)}>
                <Trash2 className="size-4 text-destructive" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Move right"
                disabled={busy || i === links.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={!!removing}
        title="Delete this file?"
        description="It will be removed from this item."
        confirmLabel="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          await serviceApi.deleteMedia(serviceId, removing.id, variantId);
          await onChanged();
        }}
      />
    </div>
  );
}