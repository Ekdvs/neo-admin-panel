"use client";

import {
  Fragment,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, Pencil, Scissors, Trash2 } from "lucide-react";

import { DeleteServiceDialog } from "@/components/services/delete-service-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

const BASE = "/dashboard/services";

function ServicesPage() {
  const router = useRouter();
  const params = useSearchParams();

  const page = Math.max(1, Math.floor(Number(params.get("pageNumber")) || 1));
  const pageSize = Math.max(1, Math.floor(Number(params.get("pageSize")) || 10));
  const query = params.get("search") ?? "";
  const category = (params.get("category") ?? "ALL") as ServiceCategory | "ALL";
  const includeInactive = params.get("inactive") !== "false";

  const [data, setData] = useState<ServiceList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [removing, setRemoving] = useState<Service | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const updateParams = useCallback(
    (changes: Record<string, string>) => {
      const next = new URLSearchParams(window.location.search);
      Object.entries(changes).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      router.replace(`${BASE}?${next.toString()}`);
    },
    [router],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    let stale = false;
    setLoading(true);
    setError(null);

    serviceApi
      .getServices({
        page,
        limit: pageSize,
        search: query,
        category: category === "ALL" ? undefined : category,
        includeInactive,
      })
      .then((result) => {
        if (stale) return;

        const last = result.pagination.totalPages ?? 1;
        if (page > last) {
          updateParams({ pageNumber: String(last) });
          return;
        }

        setData(result);
      })
      .catch((err) => {
        if (!stale) {
          setError(err instanceof Error ? err.message : "Unable to load services.");
        }
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });

    return () => {
      stale = true;
    };
  }, [page, pageSize, query, category, includeInactive, version, updateParams]);

  const items = (data?.items ?? []).filter((s): s is Service => !!s);
  const total = data?.pagination.total ?? 0;
  const totalPages = total === 0 ? 0 : (data?.pagination.totalPages ?? 1);

  const visiblePages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
  );

  function linkProps(target: number) {
    const next = new URLSearchParams(params.toString());
    next.set("pageNumber", String(target));
    next.set("pageSize", String(pageSize));
    const href = `${BASE}?${next.toString()}`;

    return {
      href,
      onClick: (e: MouseEvent) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        router.push(href);
      },
    };
  }

  const prevDisabled = page <= 1;
  const nextDisabled = page >= totalPages;

  return (
    <div className="flex min-h-full w-full flex-col gap-5 overflow-x-hidden p-2 sm:p-4">
      {/* Header */}
      <div className="w-full rounded-xl border bg-background p-4 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Services</h1>
            <p className="text-sm text-muted-foreground">
              Manage your services, variants, pricing and service details.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="rounded-lg border bg-muted/30 px-4 py-2">
              <p className="text-xs font-medium text-muted-foreground">Total Services</p>
              <p className="text-xl font-bold">{total}</p>
            </div>
            <div className="rounded-lg border bg-muted/30 px-4 py-2">
              <p className="text-xs font-medium text-muted-foreground">Current Page</p>
              <p className="text-xl font-bold">
                {totalPages === 0 ? "0 / 0" : `${page} / ${totalPages}`}
              </p>
            </div>
            <Link
              href={`${BASE}/add-service`}
              className={buttonVariants({ className: "w-full gap-2 sm:w-auto" })}
            >
              <span className="text-lg">+</span>
              Add Service
            </Link>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-background p-4">
        <Input
          className="max-w-xs"
          placeholder="Search services..."
          defaultValue={query}
          onChange={(e) => {
            const value = e.target.value.trim();
            clearTimeout(timer.current);
            timer.current = setTimeout(
              () => updateParams({ search: value, pageNumber: "1" }),
              400,
            );
          }}
        />

        <Select
          value={category}
          onValueChange={(value) => {
            if (!value) return;
            updateParams({
              category: value === "ALL" ? "" : String(value),
              pageNumber: "1",
            });
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">ALL</SelectItem>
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
            onCheckedChange={(on) =>
              updateParams({ inactive: on ? "" : "false", pageNumber: "1" })
            }
          />
          <Label htmlFor="inactive">Show inactive</Label>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm">{error}</p>
          <Button size="sm" variant="outline" onClick={() => setVersion((v) => v + 1)}>
            Retry
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="w-full max-w-full overflow-x-auto rounded-lg border bg-background">
        <Table className="min-w-[900px]">
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-muted/50">
              {["", "Name", "Category", "Price", "Duration", "Variants", "Status", "Actions"].map(
                (head, i) => (
                  <TableHead key={i} className="text-xs font-semibold uppercase tracking-wide">
                    {head}
                  </TableHead>
                ),
              )}
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center">
                  Loading...
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                  No services found.
                </TableCell>
              </TableRow>
            ) : (
              items.map((service) => {
                const imageUrl = serviceApi.mediaUrl(serviceApi.mainMedia(service.media));

                return (
                  <TableRow key={service.id}>
                    <TableCell className="w-20">
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imageUrl}
                          alt={service.name}
                          className="size-12 rounded-md object-cover"
                        />
                      ) : (
                        <div className="flex size-12 items-center justify-center rounded-md bg-muted">
                          <Scissors className="size-4" />
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="font-medium">
                      <Link href={`${BASE}/${service.id}`} className="hover:underline">
                        {service.name}
                      </Link>
                    </TableCell>
                    <TableCell>{service.category}</TableCell>
                    <TableCell>Rs. {Number(service.price || 0).toLocaleString()}</TableCell>
                    <TableCell>{service.estimatedDuration} min</TableCell>
                    <TableCell>{service.variants?.filter(Boolean).length ?? 0}</TableCell>

                    <TableCell>
                      <Badge variant={service.status === "ACTIVE" ? "default" : "secondary"}>
                        {service.status}
                      </Badge>
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      <Link
                        href={`${BASE}/${service.id}`}
                        aria-label="View service"
                        className={buttonVariants({ variant: "ghost", size: "icon" })}
                      >
                        <Eye className="size-4" />
                      </Link>

                      <Link
                        href={`${BASE}/${service.id}/edit`}
                        aria-label="Edit service"
                        className={buttonVariants({ variant: "ghost", size: "icon" })}
                      >
                        <Pencil className="size-4" />
                      </Link>

                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Delete service"
                        disabled={service.status === "DISCONTINUED"}
                        onClick={() => setRemoving(service)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              {...linkProps(Math.max(1, page - 1))}
              aria-disabled={prevDisabled}
              tabIndex={prevDisabled ? -1 : undefined}
              className={prevDisabled ? "pointer-events-none opacity-50" : undefined}
            />
          </PaginationItem>

          {visiblePages.map((p, i) => (
            <Fragment key={p}>
              {i > 0 && p - visiblePages[i - 1] > 1 && (
                <PaginationItem>
                  <PaginationEllipsis />
                </PaginationItem>
              )}
              <PaginationItem>
                <PaginationLink {...linkProps(p)} isActive={p === page}>
                  {p}
                </PaginationLink>
              </PaginationItem>
            </Fragment>
          ))}

          <PaginationItem>
            <PaginationNext
              {...linkProps(Math.min(Math.max(1, totalPages), page + 1))}
              aria-disabled={nextDisabled}
              tabIndex={nextDisabled ? -1 : undefined}
              className={nextDisabled ? "pointer-events-none opacity-50" : undefined}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>

      <DeleteServiceDialog
        service={removing}
        onClose={() => setRemoving(null)}
        onDeleted={() => setVersion((v) => v + 1)}
      />
    </div>
  );
}

export default function ServicesPageWrapper() {
  return (
    <Suspense fallback={<h1>Loading...</h1>}>
      <ServicesPage />
    </Suspense>
  );
}