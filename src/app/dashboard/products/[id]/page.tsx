"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import axios from "axios";

import {
  ArrowLeft,
  ExternalLink,
  Copy,
  Edit,
  Trash2,
  Package,
  Boxes,
  Star,
  Image as ImageIcon,
  Video,
  Calendar,
  Tag,
  Barcode,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Eye,
  MessageSquare,
  ShoppingBag,
  DollarSign,
  Loader2,
  Clock,
  Info,
} from "lucide-react";

import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";

import { Button } from "@/components/ui/button";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

import { Separator } from "@/components/ui/separator";

import { Skeleton } from "@/components/ui/skeleton";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import { ScrollArea } from "@/components/ui/scroll-area";
import DeleteProductDialog from "@/components/DeleteProductDialog";
import type { Product as DeleteProduct } from "@/types/productType";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface ProductMedia {
  id: string;
  url: string;
  key?: string | null;
  // The GET response has no "type", so it is derived from the file name.
  type?: "IMAGE" | "VIDEO" | string;
  sortOrder?: number;
  isPrimary?: boolean;
  isVisible?: boolean;
  expiresIn?: number | null;
  createdAt?: string;
}

interface Product {
  id: string;
  name: string;
  altName?: string[] | null;
  model?: string | null;
  description?: string | null;
  sku?: string | null;
  slug?: string | null;

  price: number | string;
  compareAtPrice?: number | string | null;

  stock?: number | null;
  status?: string;

  category?:
    | string
    | {
        id?: string;
        name?: string;
      }
    | null;

  brand?:
    | string
    | {
        id?: string;
        name?: string;
      }
    | null;

  media?: ProductMedia[];

  isFeatured?: boolean;
  featured?: boolean;

  ratingAverage?: number | string | null;
  ratingCount?: number | null;

  totalSales?: number | null;

  createdAt?: string;
  updatedAt?: string;
}

interface ApiResponse {
  success: boolean;
  message?: string;
  data?: Product;
}

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

function formatPrice(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatDate(value?: string) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getRelationName(value: Product["category"] | Product["brand"]) {
  if (!value) return "Not assigned";

  if (typeof value === "string") return value;

  return value.name || "Not assigned";
}

function getInitials(name?: string) {
  if (!name) return "P";

  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function getMediaType(media: ProductMedia): "IMAGE" | "VIDEO" {
  if (media.type?.toUpperCase() === "VIDEO") return "VIDEO";

  // Signed URLs end in a query string, so remove it before checking.
  const path = (media.key || media.url || "").split("?")[0];

  return /\.(mp4|webm|ogg|mov|m4v)$/i.test(path) ? "VIDEO" : "IMAGE";
}

// --------------------------------------------------
// REUSABLE COMPONENTS
// --------------------------------------------------

function LoadingPage() {
  return (
    <div className="space-y-6 p-4 md:p-6">
      <Skeleton className="h-8 w-48" />

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <Skeleton className="h-[350px] rounded-xl" />
        <Skeleton className="h-[350px] rounded-xl" />
      </div>

      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: string;
  description?: string;
  icon: React.ElementType;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div className="rounded-xl bg-muted p-3">
          <Icon className="h-5 w-5 text-muted-foreground" />
        </div>

        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-1 truncate text-xl font-semibold">{value}</p>

          {description && (
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium sm:text-right">{value}</span>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center">
      <div className="mb-4 rounded-full bg-muted p-4">
        <Icon className="h-7 w-7 text-muted-foreground" />
      </div>

      <h3 className="font-semibold">{title}</h3>

      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

// --------------------------------------------------
// MAIN PAGE
// --------------------------------------------------

export default function ProductDetailsPage() {
  const params = useParams();
  const router = useRouter();

  const id = params.id as string;

  const [product, setProduct] = useState<Product | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deleting, setDeleting] = useState(false);

  const [activeMedia, setActiveMedia] = useState<ProductMedia | null>(null);
  const [deleteDialogProduct, setDeleteDialogProduct] =
    useState<Product | null>(null);

  // --------------------------------------------------
  // FETCH PRODUCT
  // --------------------------------------------------

  const fetchProduct = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      setError(null);

      const response = await axios.get<ApiResponse>(
        `${API_BASE_URL}/api/product/${id}`,
        {
          withCredentials: true,
          timeout: 15000,
        },
      );

      const result = response.data?.data;

      if (!response.data?.success || !result) {
        throw new Error(response.data?.message || "Unable to load product");
      }

      const sortedMedia = [...(result.media || [])]
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((item) => ({ ...item, type: getMediaType(item) }));

      const normalizedProduct = {
        ...result,
        media: sortedMedia,
      };

      setProduct(normalizedProduct);
      setActiveMedia(
        sortedMedia.find((item) => item.isPrimary) || sortedMedia[0] || null,
      );
    } catch (err) {
      console.error("Product fetch error:", err);

      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
            err.message ||
            "Unable to load product",
        );
      } else {
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  // --------------------------------------------------
  // DERIVED VALUES
  // --------------------------------------------------

  const imageMedia = useMemo(
    () => product?.media?.filter((item) => item.type === "IMAGE") || [],
    [product],
  );

  const videoMedia = useMemo(
    () => product?.media?.filter((item) => item.type === "VIDEO") || [],
    [product],
  );

  const reviewCount = product?.ratingCount ?? 0;

  const rating = reviewCount > 0 ? Number(product?.ratingAverage ?? 0) : null;

  const price = Number(product?.price ?? 0);
  const compareAtPrice = Number(product?.compareAtPrice ?? 0);
  const hasDiscount = compareAtPrice > price;

  const stock = product?.stock ?? 0;

  const isActive = product?.status === "ACTIVE";
  const isInactive = product?.status === "INACTIVE";
  const isDeleted = product?.status === "DELETED";

  const isFeatured = product?.isFeatured ?? product?.featured ?? false;

  const publicProductUrl = useMemo(() => {
    if (!product) return "";

    const storeUrl =
      process.env.NEXT_PUBLIC_STORE_URL || window.location.origin;

    const identifier = product.slug || product.id;

    return `${storeUrl.replace(/\/$/, "")}/products/${identifier}`;
  }, [product]);

  // --------------------------------------------------
  // COPY PRODUCT LINK
  // --------------------------------------------------

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicProductUrl);
      toast.success("Product link copied");
    } catch (error) {
      console.error(error);
      toast.error("Unable to copy product link");
    }
  };

  // --------------------------------------------------
  // DELETE PRODUCT
  // --------------------------------------------------

  const handleDelete = async () => {
    if (!deleteDialogProduct) return;

    try {
      setDeleting(true);

      await axios.delete(
        `${API_BASE_URL}/api/product/${deleteDialogProduct.id}`,
        {
          withCredentials: true,
          timeout: 15000,
        },
      );

      toast.success("Product deleted successfully");

      setDeleteDialogProduct(null);

      router.push("/dashboard/products");
      router.refresh();
    } catch (error) {
      console.error("Delete product error:", error);

      const message = axios.isAxiosError(error)
        ? error.response?.data?.message
        : null;

      toast.error(message || "Unable to delete product");
    } finally {
      setDeleting(false);
    }
  };

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading) {
    return <LoadingPage />;
  }

  // --------------------------------------------------
  // ERROR
  // --------------------------------------------------

  if (error || !product) {
    return (
      <div className="p-4 md:p-6">
        <Button variant="ghost" onClick={() => router.back()} className="mb-6">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>

        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />

          <AlertTitle>Unable to load product</AlertTitle>

          <AlertDescription>{error || "Product not found"}</AlertDescription>
        </Alert>

        <Button onClick={fetchProduct} className="mt-4" variant="outline">
          <RefreshCw className="mr-2 h-4 w-4" />
          Try again
        </Button>
      </div>
    );
  }

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <div className="min-h-screen space-y-6 p-4 pb-12 md:p-6">
      {/* PRODUCT MAIN SECTION */}

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        {/* MEDIA GALLERY */}

        <Card className="overflow-hidden">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Product media</CardTitle>
                <CardDescription>Product images and videos</CardDescription>
              </div>

              <Badge variant="secondary">
                {product.media?.length || 0} files
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* MAIN PREVIEW */}

            <div className="relative flex aspect-square max-h-[440px] items-center justify-center overflow-hidden rounded-xl bg-muted">
              {activeMedia?.url ? (
                activeMedia.type === "VIDEO" ? (
                  <video
                    key={activeMedia.url}
                    src={activeMedia.url}
                    controls
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <img
                    src={activeMedia.url}
                    alt={product.name}
                    className="h-full w-full object-contain"
                  />
                )
              ) : (
                <div className="flex flex-col items-center gap-3 text-muted-foreground">
                  <ImageIcon className="h-16 w-16" />
                  <p className="text-sm">No media available</p>
                </div>
              )}
            </div>

            {/* MEDIA THUMBNAILS */}

            {product.media && product.media.length > 0 && (
              <ScrollArea className="w-full">
                <div className="flex gap-3 pb-3">
                  {product.media.map((media) => (
                    <button
                      key={media.id}
                      type="button"
                      onClick={() => setActiveMedia(media)}
                      className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 bg-muted transition ${
                        activeMedia?.id === media.id
                          ? "border-primary"
                          : "border-transparent hover:border-muted-foreground"
                      }`}
                      aria-label={`View ${getMediaType(media).toLowerCase()}`}
                    >
                      {media.type === "VIDEO" ? (
                        <div className="flex h-full items-center justify-center">
                          <Video className="h-7 w-7" />
                        </div>
                      ) : (
                        <img
                          src={media.url}
                          alt="Product thumbnail"
                          className="h-full w-full object-cover"
                        />
                      )}

                      {media.type === "VIDEO" && (
                        <span className="absolute bottom-1 right-1 rounded bg-background p-1">
                          <Video className="h-3 w-3" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}

            <Separator />

            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ImageIcon className="h-4 w-4" />
                {imageMedia.length} images
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Video className="h-4 w-4" />
                {videoMedia.length} videos
              </div>
            </div>
          </CardContent>
        </Card>

        {/* PRODUCT SUMMARY */}

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  isActive
                    ? "default"
                    : isInactive
                      ? "secondary"
                      : "destructive"
                }
              >
                {product.status || "UNKNOWN"}
              </Badge>

              {isFeatured && (
                <Badge variant="outline">
                  <Star className="mr-1 h-3 w-3" />
                  Featured
                </Badge>
              )}
            </div>

            <CardTitle className="mt-3 text-2xl">{product.name}</CardTitle>

            <CardDescription>
              {product.sku ? `SKU: ${product.sku}` : "No SKU assigned"}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* PRICE */}

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Selling price</p>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-3xl font-bold tracking-tight">
                  {formatPrice(product.price)}
                </span>

                {hasDiscount && (
                  <span className="text-lg text-muted-foreground line-through">
                    {formatPrice(compareAtPrice)}
                  </span>
                )}
              </div>

              {hasDiscount && (
                <Badge variant="secondary">
                  {Math.round(((compareAtPrice - price) / compareAtPrice) * 100)}%
                  discount
                </Badge>
              )}
            </div>

            <Separator />

            {/* STOCK */}

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  Stock availability
                </span>

                <Badge variant={stock > 0 ? "default" : "destructive"}>
                  {stock > 0 ? "In stock" : "Out of stock"}
                </Badge>
              </div>

              <div className="flex items-center gap-3">
                <Boxes className="h-5 w-5 text-muted-foreground" />

                <span className="text-2xl font-semibold">{stock}</span>

                <span className="text-sm text-muted-foreground">
                  units available
                </span>
              </div>
            </div>

            <Separator />

            {/* CATEGORY AND BRAND */}

            <div>
              <InfoRow
                label="Category"
                value={getRelationName(product.category)}
              />

              <Separator />

              <InfoRow label="Brand" value={getRelationName(product.brand)} />

              <Separator />

              <InfoRow label="Model" value={product.model || "Not assigned"} />

              <Separator />

              <InfoRow label="SKU" value={product.sku || "Not assigned"} />

              <Separator />

              <InfoRow
                label="Product ID"
                value={
                  <span className="max-w-[180px] truncate font-mono text-xs">
                    {product.id}
                  </span>
                }
              />
            </div>

            <Separator />

            {/* PUBLIC PREVIEW */}

            <Button
              variant="outline"
              className="w-full"
              onClick={() =>
                window.open(publicProductUrl, "_blank", "noopener,noreferrer")
              }
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              View public product
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* STATISTICS */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Stock quantity"
          value={String(stock)}
          description="Current inventory"
          icon={Package}
        />

        <StatCard
          title="Product rating"
          value={
            rating !== null ? `${Number(rating).toFixed(1)} / 5` : "No rating"
          }
          description={`${reviewCount} reviews`}
          icon={Star}
        />

        <StatCard
          title="Total sales"
          value={
            product.totalSales != null
              ? String(product.totalSales)
              : "Not available"
          }
          description="Recorded product sales"
          icon={ShoppingBag}
        />

        <StatCard
          title="Media files"
          value={String(product.media?.length ?? 0)}
          description={`${imageMedia.length} images · ${videoMedia.length} videos`}
          icon={ImageIcon}
        />
      </div>

      {/* PRODUCT INFORMATION TABS */}

      <Tabs defaultValue="overview" className="space-y-5">
        <ScrollArea className="w-full">
          <TabsList className="inline-flex w-max">
            <TabsTrigger value="overview">
              <Info className="mr-2 h-4 w-4" />
              Overview
            </TabsTrigger>

            <TabsTrigger value="media">
              <ImageIcon className="mr-2 h-4 w-4" />
              Media
            </TabsTrigger>

            <TabsTrigger value="reviews">
              <Star className="mr-2 h-4 w-4" />
              Reviews
            </TabsTrigger>

            <TabsTrigger value="comments">
              <MessageSquare className="mr-2 h-4 w-4" />
              Comments
            </TabsTrigger>

            <TabsTrigger value="inventory">
              <Boxes className="mr-2 h-4 w-4" />
              Inventory
            </TabsTrigger>

            <TabsTrigger value="activity">
              <Clock className="mr-2 h-4 w-4" />
              Activity
            </TabsTrigger>
          </TabsList>
        </ScrollArea>

        {/* OVERVIEW */}

        <TabsContent value="overview" className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Product description</CardTitle>
              <CardDescription>Detailed product information</CardDescription>
            </CardHeader>

            <CardContent>
              {product.description ? (
                <div className="whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
                  {product.description}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No product description available.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Product information</CardTitle>
            </CardHeader>

            <CardContent className="divide-y">
              <InfoRow label="Product name" value={product.name} />

              <InfoRow label="SKU" value={product.sku || "Not assigned"} />

              <InfoRow
                label="Category"
                value={getRelationName(product.category)}
              />

              <InfoRow label="Brand" value={getRelationName(product.brand)} />

              <InfoRow label="Model" value={product.model || "Not assigned"} />

              <InfoRow
                label="Alternative names"
                value={product.altName?.join(", ") || "Not set"}
              />

              <InfoRow
                label="Selling price"
                value={formatPrice(product.price)}
              />

              <InfoRow
                label="Compare-at price"
                value={
                  product.compareAtPrice
                    ? formatPrice(product.compareAtPrice)
                    : "Not set"
                }
              />

              <InfoRow label="Status" value={product.status || "Unknown"} />

              <InfoRow label="Featured" value={isFeatured ? "Yes" : "No"} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* MEDIA */}

        <TabsContent value="media">
          <Card>
            <CardHeader>
              <CardTitle>Media gallery</CardTitle>

              <CardDescription>
                All images and videos attached to this product.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {product.media?.length ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {product.media.map((media, index) => (
                    <div
                      key={media.id}
                      className="overflow-hidden rounded-xl border"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveMedia(media)}
                        className="relative flex aspect-square w-full items-center justify-center bg-muted"
                      >
                        {media.type === "VIDEO" ? (
                          <video
                            src={media.url}
                            className="h-full w-full object-cover"
                            preload="metadata"
                            muted
                          />
                        ) : (
                          <img
                            src={media.url}
                            alt={`${product.name} ${index + 1}`}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </button>

                      <div className="flex items-center justify-between gap-2 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            Media {index + 1}
                          </p>

                          <p className="text-xs text-muted-foreground">
                            {media.type}
                          </p>
                        </div>

                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            window.open(
                              media.url,
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                          aria-label="Open media"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={ImageIcon}
                  title="No media uploaded"
                  description="There are no images or videos attached to this product."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* REVIEWS */}

        <TabsContent value="reviews">
          <Card>
            <CardHeader>
              <CardTitle>Customer reviews</CardTitle>

              <CardDescription>
                Review information for this product.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard
                  title="Average rating"
                  value={
                    rating !== null
                      ? `${Number(rating).toFixed(1)} / 5`
                      : "No rating"
                  }
                  icon={Star}
                />

                <StatCard
                  title="Total reviews"
                  value={String(reviewCount)}
                  icon={MessageSquare}
                />
              </div>

              <Alert>
                <Info className="h-4 w-4" />

                <AlertTitle>Review list API required</AlertTitle>

                <AlertDescription>
                  Your current product GET route does not return individual
                  customer reviews. Connect your review endpoint here to display
                  reviewer names, ratings, comments, dates and moderation
                  actions.
                </AlertDescription>
              </Alert>

              <EmptyState
                icon={Star}
                title="Review list not connected"
                description="The summary above uses the product rating fields if available. Individual reviews require a reviews API."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* COMMENTS */}

        <TabsContent value="comments">
          <Card>
            <CardHeader>
              <CardTitle>Product comments</CardTitle>

              <CardDescription>
                Customer questions and discussion.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <Alert>
                <Info className="h-4 w-4" />

                <AlertTitle>Comments API required</AlertTitle>

                <AlertDescription>
                  The current GET endpoint does not return comments. Connect
                  your comments API to show customer messages, admin replies and
                  moderation controls.
                </AlertDescription>
              </Alert>

              <EmptyState
                icon={MessageSquare}
                title="Comments not connected"
                description="Once the comments endpoint is available, customer comments and admin replies can be displayed here."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* INVENTORY */}

        <TabsContent value="inventory">
          <Card>
            <CardHeader>
              <CardTitle>Inventory information</CardTitle>

              <CardDescription>
                Current stock and pricing information.
              </CardDescription>
            </CardHeader>

            <CardContent className="divide-y">
              <InfoRow label="Available stock" value={`${stock} units`} />

              <InfoRow
                label="Stock status"
                value={
                  stock > 0 ? (
                    <Badge>
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      Available
                    </Badge>
                  ) : (
                    <Badge variant="destructive">
                      <XCircle className="mr-1 h-3 w-3" />
                      Out of stock
                    </Badge>
                  )
                }
              />

              <InfoRow
                label="Selling price"
                value={formatPrice(product.price)}
              />

              <InfoRow
                label="Compare-at price"
                value={
                  product.compareAtPrice
                    ? formatPrice(product.compareAtPrice)
                    : "Not set"
                }
              />

              <InfoRow
                label="Product status"
                value={product.status || "Unknown"}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ACTIVITY */}

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle>Product activity</CardTitle>

              <CardDescription>Available product timestamps.</CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="flex items-start gap-4">
                <Avatar>
                  <AvatarFallback>
                    <Calendar className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>

                <div>
                  <p className="font-medium">Product created</p>

                  <p className="text-sm text-muted-foreground">
                    {formatDate(product.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <Avatar>
                  <AvatarFallback>
                    <RefreshCw className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>

                <div>
                  <p className="font-medium">Last updated</p>

                  <p className="text-sm text-muted-foreground">
                    {formatDate(product.updatedAt)}
                  </p>
                </div>
              </div>

              <Alert>
                <Info className="h-4 w-4" />

                <AlertTitle>Activity history</AlertTitle>

                <AlertDescription>
                  These are product timestamps, not a complete audit log. For
                  user actions, stock changes and edit history, you will need an
                  activity-log API.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* BOTTOM ACTIONS */}

      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-semibold">Product management</h3>

            <p className="text-sm text-muted-foreground">
              Update or remove this product.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleCopyLink}>
              <Copy className="mr-2 h-4 w-4" />
              Copy public link
            </Button>

            <Button
              onClick={() => router.push(`/dashboard/products/${id}/edit`)}
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>

            <Button
              variant="destructive"
              onClick={() => setDeleteDialogProduct(product)}
              disabled={isDeleted}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>

            <DeleteProductDialog
              product={deleteDialogProduct as unknown as DeleteProduct | null}
              deleting={deleting}
              onClose={() => setDeleteDialogProduct(null)}
              onConfirm={handleDelete}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}