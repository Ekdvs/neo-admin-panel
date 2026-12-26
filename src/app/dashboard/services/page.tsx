
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Pencil,
  Plus,
  Scissors,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/services/confirm-dialog";
import { ServiceDialog } from "@/components/services/service-dialog";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import * as serviceApi from "@/services/service.service";

import {
  SERVICE_CATEGORIES,
  type Service,
  type ServiceCategory,
  type ServiceList,
} from "@/types/servicetype";

const LIMIT = 10;

export default function ServicePage() {
  const [data, setData] = useState<ServiceList | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  const [category, setCategory] = useState<ServiceCategory | "ALL">("ALL");

  const [includeInactive, setIncludeInactive] = useState(true);

  const [version, setVersion] = useState(0);

  const [target, setTarget] = useState<string | null>(null);

  const [removing, setRemoving] = useState<Service | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Refresh the service list.
  const refresh = useCallback(() => {
    setVersion((current) => current + 1);
  }, []);

  // Debounced search.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // Fetch services.
  useEffect(() => {
    let stale = false;

    async function fetchServices() {
      setLoading(true);
      setError(null);

      try {
        const result = await serviceApi.getServices({
          page,
          limit: LIMIT,
          search: query,
          category:
            category === "ALL" ? undefined : category,
          includeInactive,
        });

        if (stale) return;

        setData(result);
      } catch (err) {
        if (stale) return;

        console.error("Failed to load services:", err);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load services."
        );
      } finally {
        if (!stale) {
          setLoading(false);
        }
      }
    }

    fetchServices();

    return () => {
      stale = true;
    };
  }, [
    page,
    query,
    category,
    includeInactive,
    version,
  ]);

  // Only use valid service records.
  const items = useMemo(() => {
    if (!Array.isArray(data?.items)) {
      return [];
    }

    return data.items.filter(
      (service): service is Service =>
        service !== null &&
        typeof service === "object" &&
        typeof service.id === "string" &&
        service.id.length > 0
    );
  }, [data]);

  const total = Math.max(
    0,
    Number(data?.pagination?.total) || 0
  );

  const totalPages = Math.max(
    1,
    Math.ceil(total / LIMIT)
  );

  // Open create dialog.
  const handleCreate = () => {
    setTarget("new");
  };

  // Open edit dialog.
  const handleEdit = (service: Service) => {
    if (!service?.id) {
      toast.error("Invalid service selected.");
      return;
    }

    setTarget(service.id);
  };

  // Open delete confirmation.
  const handleDelete = (service: Service) => {
    if (!service?.id) {
      toast.error("Invalid service selected.");
      return;
    }

    if (service.status === "DISCONTINUED") {
      toast.error("This service is already discontinued.");
      return;
    }

    setRemoving(service);
  };

  // Delete service safely.
  const handleConfirmDelete = async () => {
    const service = removing;

    if (!service || !service.id) {
      toast.error("No valid service selected.");
      return;
    }

    if (deleting) return;

    setDeleting(true);

    try {
      await serviceApi.deleteService(service.id);

      toast.success("Service discontinued.");

      setRemoving(null);

      refresh();
    } catch (err) {
      console.error("Failed to discontinue service:", err);

      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to discontinue service."
      );

      throw err;
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">

      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">
            Services
          </h1>

          <p className="text-muted-foreground text-sm">
            {total} services
          </p>
        </div>

        <Button onClick={handleCreate}>
          <Plus className="mr-2 size-4" />
          New service
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">

        <Input
          className="max-w-xs"
          placeholder="Search services..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <Select
          value={category}
          onValueChange={(value) => {
            if (!value) return;

            setCategory(value as ServiceCategory | "ALL");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Select category" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="ALL">
              ALL
            </SelectItem>

            {SERVICE_CATEGORIES.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Switch
            id="inactive"
            checked={includeInactive}
            onCheckedChange={(value) => {
              setIncludeInactive(value);
              setPage(1);
            }}
          />

          <Label htmlFor="inactive">
            Show inactive
          </Label>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="size-5 text-destructive" />

            <div>
              <p className="font-medium text-sm">
                Unable to load services
              </p>

              <p className="text-muted-foreground text-xs">
                {error}
              </p>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={refresh}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Services table */}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Variants</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>

            {/* Loading skeleton */}
            {loading && !data && (
              Array.from({ length: 5 }).map((_, index) => (
                <TableRow key={`skeleton-${index}`}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-12 w-full" />
                  </TableCell>
                </TableRow>
              ))
            )}

            {/* Empty state */}
            {!loading && !error && items.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-32 text-center"
                >
                  <div className="flex flex-col items-center gap-2">
                    <Scissors className="size-8 text-muted-foreground" />

                    <p className="font-medium">
                      No services found.
                    </p>

                    <p className="text-muted-foreground text-sm">
                      Try changing your search or filters.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}

            {/* Service records */}
            {items.map((service) => {
              const image = serviceApi.mainMedia(service.media);

              const imageUrl = serviceApi.mediaUrl(image);

              const variants = Array.isArray(service.variants)
                ? service.variants.filter(
                    (variant) =>
                      variant !== null &&
                      typeof variant === "object" &&
                      Boolean(variant.id)
                  )
                : [];

              return (
                <TableRow key={service.id}>

                  {/* Service name and image */}
                  <TableCell>
                    <div className="flex items-center gap-3">

                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imageUrl}
                          alt={image?.media?.altText || service.name || "Service"}
                          className="size-10 rounded-md object-cover"
                        />
                      ) : (
                        <div className="bg-muted flex size-10 items-center justify-center rounded-md">
                          <Scissors className="size-4" />
                        </div>
                      )}

                      <span className="font-medium">
                        {service.name || "Unnamed service"}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>
                    {service.category || "OTHER"}
                  </TableCell>

                  <TableCell>
                    Rs. {Number(service.price || 0).toLocaleString()}
                  </TableCell>

                  <TableCell>
                    {Number(service.estimatedDuration) || 0} min
                  </TableCell>

                  <TableCell>
                    {variants.length}
                  </TableCell>

                  <TableCell>
                    <Badge
                      variant={
                        service.status === "ACTIVE"
                          ? "default"
                          : "secondary"
                      }
                    >
                      {service.status || "INACTIVE"}
                    </Badge>
                  </TableCell>

                  {/* Actions */}
                  <TableCell className="text-right whitespace-nowrap">

                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit service"
                      onClick={() => handleEdit(service)}
                    >
                      <Pencil className="size-4" />
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete service"
                      disabled={
                        service.status === "DISCONTINUED"
                      }
                      onClick={() => handleDelete(service)}
                    >
                      <Trash2 className="text-destructive size-4" />
                    </Button>

                  </TableCell>
                </TableRow>
              );
            })}

          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-end gap-2">

        <span className="text-muted-foreground text-sm">
          Page {page} of {totalPages}
        </span>

        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1 || loading}
          onClick={() => setPage((current) => Math.max(1, current - 1))}
        >
          Previous
        </Button>

        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages || loading}
          onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
        >
          Next
        </Button>
      </div>

      {/* Create / Edit dialog */}
      <ServiceDialog
        target={target}
        onTargetChange={setTarget}
        onSaved={refresh}
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(removing)}
        title={`Delete ${removing?.name ?? "service"}?`}
        description="It will be marked discontinued. Past appointments keep their history."
        confirmLabel="Delete"
        onClose={() => {
          if (!deleting) {
            setRemoving(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />

    </div>
  );
}
