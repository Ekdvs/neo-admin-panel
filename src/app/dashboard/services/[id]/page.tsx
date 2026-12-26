"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Pencil, Scissors, Trash2 } from "lucide-react";

import { DeleteServiceDialog } from "@/components/services/delete-service-dialog";
import { Section } from "@/components/services/service-fields";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import * as serviceApi from "@/services/service.service";
import type { MediaLink, Service, Variant } from "@/types/servicetype";

function onlyLinks(media?: (MediaLink | null)[] | null) {
  return (media ?? []).filter((m): m is MediaLink => !!m);
}

function MediaItem({
  link,
  alt,
  className,
}: {
  link: MediaLink;
  alt: string;
  className: string;
}) {
  return link.media?.type === "VIDEO" ? (
    <video src={serviceApi.mediaUrl(link)} controls className={className} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={serviceApi.mediaUrl(link)}
      alt={link.media?.altText ?? alt}
      className={className}
    />
  );
}

function Gallery({ links, name }: { links: MediaLink[]; name: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected =
    links.find((l) => l.id === selectedId) ?? serviceApi.mainMedia(links) ?? links[0];

  if (!selected) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-lg bg-muted text-sm text-muted-foreground">
        <Scissors className="size-8" />
        No images yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <MediaItem
        link={selected}
        alt={name}
        className="h-80 w-full rounded-lg bg-muted object-contain"
      />

      <div className="flex flex-wrap gap-2">
        {links.map((link) => (
          <button
            key={link.id}
            type="button"
            aria-label="Show this file"
            onClick={() => setSelectedId(link.id)}
            className={`size-20 overflow-hidden rounded-lg border-2 ${
              link.id === selected.id ? "border-primary" : "border-transparent"
            }`}
          >
            {link.media?.type === "VIDEO" ? (
              <video src={serviceApi.mediaUrl(link)} muted className="size-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={serviceApi.mediaUrl(link)} alt="" className="size-full object-cover" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-4 py-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: Service["status"] }) {
  return <Badge variant={status === "ACTIVE" ? "default" : "secondary"}>{status}</Badge>;
}

function ServiceDetails() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [service, setService] = useState<Service | null>(null);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState<Service | null>(null);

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

  const variants = (service.variants ?? []).filter((v): v is Variant => !!v);

  return (
    <div className="flex min-h-full w-full flex-col gap-5 p-2 pb-8 sm:p-4">
      {/* Header */}
      <div className="rounded-xl border bg-background p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{service.name}</h1>
            <StatusBadge status={service.status} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/services" className={buttonVariants({ variant: "outline" })}>
              Back
            </Link>
            <Link
              href={`/dashboard/services/${service.id}/edit`}
              className={buttonVariants({ className: "gap-2" })}
            >
              <Pencil className="size-4" />
              Edit
            </Link>
            <Button
              type="button"
              variant="destructive"
              disabled={service.status === "DISCONTINUED"}
              onClick={() => setRemoving(service)}
            >
              <Trash2 className="size-4" />
              Delete
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        <Section title="Details" description="Price, time and category.">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Detail label="Price" value={`Rs. ${Number(service.price).toLocaleString()}`} />
            <Detail label="Duration" value={`${service.estimatedDuration} min`} />
            <Detail label="Category" value={service.category} />
            <Detail
              label="Consultation"
              value={service.priorConsultationRequired ? "Required" : "Not required"}
            />
          </div>
        </Section>

        <Section title="Description" description="What customers can expect.">
          <p className="whitespace-pre-wrap text-sm">
            {service.description || "No description."}
          </p>
        </Section>

        <Section title="Images & Videos" description="Click a small image to view it.">
          <Gallery links={onlyLinks(service.media)} name={service.name} />
        </Section>

        <Section title={`Variants (${variants.length})`} description="Options for this service.">
          {variants.length === 0 ? (
            <p className="text-sm text-muted-foreground">No variants.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {variants.map((variant) => (
                <div key={variant.id} className="space-y-2 rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{variant.name}</h3>
                    <StatusBadge status={variant.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Rs. {Number(variant.price).toLocaleString()} · {variant.estimatedDuration} min
                  </p>
                  {variant.description && <p className="text-sm">{variant.description}</p>}
                  <div className="flex flex-wrap gap-2">
                    {onlyLinks(variant.media).map((link) => (
                      <MediaItem
                        key={link.id}
                        link={link}
                        alt={variant.name}
                        className="size-20 rounded-lg object-cover"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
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

export default function ServiceDetailsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ServiceDetails />
    </Suspense>
  );
}