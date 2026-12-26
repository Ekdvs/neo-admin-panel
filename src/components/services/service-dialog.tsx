"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import * as serviceApi from "@/services/service.service";
import type { Service, ServiceInput } from "@/types/servicetype";
import { MediaManager } from "./media-manager";
import { ServiceForm } from "./service-form";
import { VariantManager } from "./variant-manager";

type Props = {
  /** A service id to edit, "new" to create, or null when closed. */
  target: string | null;
  onTargetChange: (target: string | null) => void;
  onSaved: () => void;
};

export function ServiceDialog({ target, onTargetChange, onSaved }: Props) {
  const [service, setService] = useState<Service | null>(null);
  const [tab, setTab] = useState("details");
  const id = target && target !== "new" ? target : null;

  const reload = useCallback(async () => {
    if (!id) return;
    setService(await serviceApi.getService(id));
    onSaved();
  }, [id, onSaved]);

  useEffect(() => {
    let stale = false;
    setService(null);
    if (!id) return;
    serviceApi.getService(id).then((s) => { if (!stale) setService(s); }).catch(() => {});
    return () => { stale = true; };
  }, [id]);

  function close() {
    setTab("details");
    onTargetChange(null);
  }

  async function create(input: ServiceInput) {
    const created = await serviceApi.createService(input);
    toast.success("Service created. Now add images and variants.");
    onSaved();
    setTab("images");
    onTargetChange(created.id);
  }

  async function update(input: ServiceInput) {
    await serviceApi.updateService(id!, input);
    toast.success("Service updated");
    await reload();
  }

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{target === "new" ? "New service" : service?.name ?? "Service"}</DialogTitle>
          <DialogDescription>Details, images and variants.</DialogDescription>
        </DialogHeader>

        {target === "new" && <ServiceForm onSubmit={create} />}

        {id && service?.id !== id && <Skeleton className="h-64 w-full" />}

        {id && service?.id === id && (
          <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
            <TabsList>
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="images">Images ({service.media.length})</TabsTrigger>
              <TabsTrigger value="variants">Variants ({service.variants.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="details">
              <ServiceForm key={service.id} service={service} onSubmit={update} />
            </TabsContent>
            <TabsContent value="images">
              <MediaManager serviceId={service.id} media={service.media} onChanged={reload} />
            </TabsContent>
            <TabsContent value="variants">
              <VariantManager service={service} onChanged={reload} />
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
