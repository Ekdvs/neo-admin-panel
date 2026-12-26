"use client";

import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import * as serviceApi from "@/services/service.service";
import type { MediaLink } from "@/types/servicetype";
import { ConfirmDialog } from "./confirm-dialog";

const TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];
const MAX_FILES = 10;

type Props = {
  serviceId: string;
  variantId?: string;
  media: MediaLink[];
  onChanged: () => Promise<void>;
};

export function MediaManager({ serviceId, variantId, media, onChanged }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<MediaLink | null>(null);
  const main = serviceApi.mainMedia(media);

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      await onChanged();
    } catch (error) {
      // API errors are already shown by the interceptor; show S3 / network ones here
      if (!(error as { isAxiosError?: boolean }).isAxiosError) toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function upload(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (input.current) input.current.value = "";
    if (!files.length) return;
    if (media.length + files.length > MAX_FILES) return void toast.error(`Maximum ${MAX_FILES} files`);

    for (const file of files) {
      if (!TYPES.includes(file.type)) return void toast.error(`${file.name}: file type not allowed`);
      const limit = file.type.startsWith("video/") ? serviceApi.VIDEO_MAX_BYTES : serviceApi.IMAGE_MAX_BYTES;
      if (file.size > limit) return void toast.error(`${file.name} is too large`);
    }
    run(() => serviceApi.uploadMedia(serviceId, files, variantId), "Uploaded");
  }

  function move(from: number, to: number) {
    const ids = media.map((m) => m.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    run(() => serviceApi.reorderMedia(serviceId, ids, variantId), "Order saved");
  }

  return (
    <div className="space-y-3">
      <input ref={input} type="file" multiple hidden accept={TYPES.join(",")} onChange={(e) => upload(e.target.files)} />
      <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus className="mr-2 size-4" />
        {busy ? "Working…" : "Upload images / video"}
      </Button>

      {media.length === 0 && <p className="text-muted-foreground text-sm">No images yet.</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {media.map((link, i) => (
          <div key={link.id} className="space-y-1 rounded-lg border p-2">
            <div className="relative">
              {link.media.type === "VIDEO" ? (
                <video src={serviceApi.mediaUrl(link)} controls className="aspect-square w-full rounded-md object-cover" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={serviceApi.mediaUrl(link)} alt={link.media.altText ?? ""} className="aspect-square w-full rounded-md object-cover" />
              )}
              {main?.id === link.id && <Badge className="absolute top-1 left-1">Main</Badge>}
            </div>
            <div className="flex justify-between">
              <Button type="button" size="icon" variant="ghost" aria-label="Move left" disabled={busy || i === 0} onClick={() => move(i, i - 1)}>
                <ArrowLeft className="size-4" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Set as main image"
                disabled={busy || main?.id === link.id || link.media.type !== "IMAGE"} onClick={() => move(i, 0)}>
                <Star className="size-4" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Delete" disabled={busy} onClick={() => setRemoving(link)}>
                <Trash2 className="text-destructive size-4" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Move right" disabled={busy || i === media.length - 1} onClick={() => move(i, i + 1)}>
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
          await serviceApi.deleteMedia(serviceId, removing!.id, variantId);
          await onChanged();
        }}
      />
    </div>
  );
}
