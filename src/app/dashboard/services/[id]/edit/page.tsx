"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Trash2 } from "lucide-react";

import { DeleteServiceDialog } from "@/components/services/delete-service-dialog";
import { MediaManager } from "@/components/services/media-manager";
import {
  initialValues,
  Section,
  ServiceFields,
  showError,
  toInput,
} from "@/components/services/service-fields";
import { VariantManager } from "@/components/services/variant-manager";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import * as serviceApi from "@/services/service.service";
import type { Service } from "@/types/servicetype";

function EditService({ initial }: { initial: Service }) {
  const router = useRouter();
  const [service, setService] = useState(initial);
  const [values, setValues] = useState(() => initialValues(initial));
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<Service | null>(null);

  async function reload() {
    setService(await serviceApi.getService(initial.id));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (values.name.trim().length < 3) return void toast.error("Please enter a service name.");

    setSaving(true);
    try {
      await serviceApi.updateService(service.id, toInput(values));
      toast.success("Service updated");
      await reload();
    } catch (error) {
      showError(error, "Failed to update service.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-full w-full flex-col gap-5 p-2 pb-8 sm:p-4">
      {/* Header */}
      <div className="sticky top-14 z-10 w-full rounded-xl border bg-background/95 p-4 shadow-sm backdrop-blur sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Edit Service</h1>
            <p className="text-sm text-muted-foreground">{service.name}</p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Link
              href={`/dashboard/services/${service.id}`}
              className={buttonVariants({ variant: "outline", className: "flex-1 sm:flex-none" })}
            >
              Back
            </Link>
            <Button
              type="submit"
              form="service-form"
              className="flex-1 sm:flex-none"
              disabled={saving}
            >
              {saving && <Spinner />}
              {saving ? "Saving" : "Save Changes"}
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        {service.status === "DISCONTINUED" && (
          <p className="rounded-lg border p-4 text-sm text-muted-foreground">
            This service is discontinued. Saving restores it with the status below.
          </p>
        )}

        <form id="service-form" onSubmit={submit} className="flex flex-col gap-5">
          <ServiceFields
            values={values}
            onChange={(patch) => setValues((v) => ({ ...v, ...patch }))}
          />
        </form>

        {/* These stay outside the form because they have their own forms and buttons. */}
        <Section title="Images & Videos" description="Changes here are saved immediately.">
          <MediaManager serviceId={service.id} media={service.media ?? []} onChanged={reload} />
        </Section>

        <Section title="Variants" description="Changes here are saved immediately.">
          <VariantManager
            service={{ ...service, variants: service.variants ?? [] }}
            onChanged={reload}
          />
        </Section>

        <Section title="Delete Service" description="You must type the service name to confirm.">
          <Button
            type="button"
            variant="destructive"
            disabled={service.status === "DISCONTINUED"}
            onClick={() => setRemoving(service)}
          >
            <Trash2 className="mr-2 size-4" /> Delete service
          </Button>
        </Section>
      </div>

      <DeleteServiceDialog
        service={removing}
        onClose={() => setRemoving(null)}
        onDeleted={() => router.push("/dashboard/services")}
      />
    </div>
  );
}

function EditServiceLoader() {
  const { id } = useParams<{ id: string }>();
  const [service, setService] = useState<Service | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    setFailed(false);

    serviceApi
      .getService(id)
      .then((result) => {
        if (!stale) setService(result);
      })
      .catch(() => {
        if (!stale) setFailed(true);
      });

    return () => {
      stale = true;
    };
  }, [id]);

  if (failed) {
    return (
      <div className="space-y-3 p-4">
        <p>Unable to load this service.</p>
        <Link href="/dashboard/services" className={buttonVariants({ variant: "outline" })}>
          Back to services
        </Link>
      </div>
    );
  }

  if (!service || service.id !== id) return <Skeleton className="h-96 w-full" />;

  return <EditService key={service.id} initial={service} />;
}

export default function EditServicePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditServiceLoader />
    </Suspense>
  );
}