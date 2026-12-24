"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import toast from "react-hot-toast";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  ImagePlus,
  Loader2,
  Package,
  Trash2,
  Wallet,
  X,
  Plus,
  Star,
} from "lucide-react";

import {
  getProductById,
  updateProduct,
  type CreateProgress,
} from "@/services/productService";
import type { Product, ProductStatus } from "@/types/productType";

import MediaUploader, { type MediaItem } from "@/components/MediaUploader";
import { MAX_FILES } from "@/lib/product-media";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

type FormValues = {
  sku: string;
  name: string;
  description: string;
  brand: string;
  model: string;
  price: string;
  compareAtPrice: string;
  stock: string;
};

type ExistingMedia = {
  id: string;
  url: string;
  type: "IMAGE" | "VIDEO";
};

type OrderedMedia =
  | { key: string; type: "IMAGE" | "VIDEO"; existing: ExistingMedia }
  | { key: string; type: "IMAGE" | "VIDEO"; added: MediaItem };

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

const isVideoPath = (path: string) =>
  /\.(mp4|webm|ogg|mov|m4v)$/i.test(path.split("?")[0]);

// Preview for a file that is not uploaded yet.
// The temporary URL is released when the element is removed.
const FilePreview = ({ file, video }: { file: File; video: boolean }) => {
  const attach = useCallback(
    (element: HTMLImageElement | HTMLVideoElement | null) => {
      if (!element) return;

      const url = URL.createObjectURL(file);
      element.src = url;

      return () => URL.revokeObjectURL(url);
    },
    [file],
  );

  return video ? (
    <video ref={attach} controls className="h-36 w-full bg-black object-cover" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={attach}
      alt={file.name}
      draggable={false}
      className="h-36 w-full object-cover"
    />
  );
};

type FieldErrors = Partial<
  Record<keyof FormValues | "altName" | "media", string>
>;

const INITIAL_VALUES: FormValues = {
  sku: "",
  name: "",
  description: "",
  brand: "",
  model: "",
  price: "",
  compareAtPrice: "",
  stock: "0",
};

// Remove duplicate alternative names
const normalizeAltNames = (names: string[]) => {
  const seen = new Set<string>();

  return names
    .map((name) => name.trim())
    .filter((name) => {
      if (!name) return false;

      const normalized = name.toLowerCase();

      if (seen.has(normalized)) return false;

      seen.add(normalized);
      return true;
    });
};

const validate = (
  values: FormValues,
  altNames: string[],
): FieldErrors => {
  const errors: FieldErrors = {};

  const price = Number(values.price);
  const stock = Number(values.stock);

  if (!values.sku.trim())
    errors.sku = "SKU is required";
  else if (values.sku.trim().length > 100)
    errors.sku = "Max 100 characters";

  if (values.name.trim().length < 3)
    errors.name = "Product name must be at least 3 characters";
  else if (values.name.trim().length > 200)
    errors.name = "Max 200 characters";

  if (altNames.length > 10)
    errors.altName = "Maximum 10 alternative names";
  else if (altNames.some((name) => name.length > 200))
    errors.altName = "Each name must be under 200 characters";

  if (values.description.trim().length > 1000)
    errors.description = "Max 1000 characters";

  if (values.brand.trim().length > 100)
    errors.brand = "Max 100 characters";

  if (values.model.trim().length > 100)
    errors.model = "Max 100 characters";

  if (!values.price.trim() || !Number.isFinite(price) || price <= 0)
    errors.price = "Enter a valid price greater than 0";
  else if (price > 1_000_000)
    errors.price = "Price cannot exceed 1,000,000";

  if (
    values.stock.trim() === "" ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    stock > 1_000_000
  ) {
    errors.stock = "Enter a whole number between 0 and 1,000,000";
  }

  if (values.compareAtPrice.trim() !== "") {
    const compare = Number(values.compareAtPrice);

    if (
      !Number.isFinite(compare) ||
      compare <= 0 ||
      compare <= price
    ) {
      errors.compareAtPrice =
        "Must be greater than the selling price";
    }
  }

  return errors;
};

const getBackendFieldErrors = (error: unknown): FieldErrors => {
  if (!axios.isAxiosError(error)) return {};

  const raw = error.response?.data?.errors as
    | Record<string, string[] | undefined>
    | null
    | undefined;

  if (!raw || typeof raw !== "object") return {};

  const result: FieldErrors = {};

  for (const [key, messages] of Object.entries(raw)) {
    if (Array.isArray(messages) && messages[0]) {
      result[key as keyof FieldErrors] = messages[0];
    }
  }

  return result;
};

const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    if (error.code === "ECONNABORTED")
      return "Request timed out. Try again.";

    return error.response?.data?.message || error.message;
  }

  if (error instanceof Error) return error.message;

  return "Failed to update product. Please try again.";
};

// Reusable field wrapper
const Field = ({
  id,
  label,
  required,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) => (
  <div className={`space-y-2 ${className ?? ""}`}>
    <Label htmlFor={id}>
      {label}
      {required && <span className="text-destructive"> *</span>}
    </Label>

    {children}

    {error ? (
      <p className="text-xs text-destructive">{error}</p>
    ) : hint ? (
      <p className="text-xs text-muted-foreground">{hint}</p>
    ) : null}
  </div>
);

const EditProductForm = ({ productId }: { productId: string }) => {
  const router = useRouter();

  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [status, setStatus] = useState<ProductStatus>("ACTIVE");

  // Alternative names array
  const [altNames, setAltNames] = useState<string[]>([]);
  const [altNameInput, setAltNameInput] = useState("");

  const [existingMedia, setExistingMedia] = useState<ExistingMedia[]>([]);
  const [newMedia, setNewMedia] = useState<MediaItem[]>([]);

  // Display order of existing and new media together (list of keys)
  const [mediaOrder, setMediaOrder] = useState<string[]>([]);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const fileKeys = useRef(new WeakMap<File, string>());
  const nextFileKey = useRef(0);

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [progress, setProgress] = useState<CreateProgress | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  // Load product
  useEffect(() => {
    let active = true;

    const loadProduct = async () => {
      try {
        setFetching(true);

        const product: Product = await getProductById(productId);

        if (!active) return;

        setValues({
          sku: product.sku ?? "",
          name: product.name ?? "",
          description: product.description ?? "",
          brand: product.brand ?? "",
          model: product.model ?? "",
          price: String(product.price ?? ""),
          compareAtPrice:
            product.compareAtPrice != null
              ? String(product.compareAtPrice)
              : "",
          stock: String(product.stock ?? 0),
        });

        // Load existing alternative names into array
        setAltNames(
          normalizeAltNames(product.altName ?? []),
        );

        setAltNameInput("");

        setStatus(
          product.status === "DELETED"
            ? "INACTIVE"
            : product.status,
        );

        const loadedMedia: ExistingMedia[] = [...(product.media ?? [])]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item) => {
            // The API does not return "type", so check the file name too
            const { key } = item as { key?: string | null };

            return {
              id: item.id,
              url: item.url,
              type:
                item.type === "VIDEO" || isVideoPath(key || item.url)
                  ? "VIDEO"
                  : "IMAGE",
            };
          });

        setExistingMedia(loadedMedia);
        setMediaOrder(loadedMedia.map((item) => item.id));
      } catch (error) {
        console.error("Load product error:", error);
        toast.error(getErrorMessage(error));
      } finally {
        if (active) setFetching(false);
      }
    };

    loadProduct();

    return () => {
      active = false;
    };
  }, [productId, reloadKey]);

  // Form field handler
  const setField =
    (key: keyof FormValues) =>
    (event: { target: { value: string } }) => {
      setValues((prev) => ({
        ...prev,
        [key]: event.target.value,
      }));

      setErrors((prev) =>
        prev[key]
          ? { ...prev, [key]: undefined }
          : prev,
      );
    };

  // Add alternative name
  const addAltName = () => {
    const name = altNameInput.trim();

    if (!name) return;

    if (name.length > 200) {
      setErrors((prev) => ({
        ...prev,
        altName: "Each name must be under 200 characters",
      }));
      return;
    }

    if (altNames.length >= 10) {
      setErrors((prev) => ({
        ...prev,
        altName: "Maximum 10 alternative names",
      }));
      return;
    }

    const alreadyExists = altNames.some(
      (item) => item.toLowerCase() === name.toLowerCase(),
    );

    if (alreadyExists) {
      toast.error("This alternative name already exists");
      return;
    }

    setAltNames((prev) => [...prev, name]);
    setAltNameInput("");

    setErrors((prev) => ({
      ...prev,
      altName: undefined,
    }));
  };

  // Enter key handler
  const handleAltNameKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addAltName();
    }
  };

  // Remove alternative name
  const removeAltName = (name: string) => {
    setAltNames((prev) =>
      prev.filter((item) => item !== name),
    );

    setErrors((prev) => ({
      ...prev,
      altName: undefined,
    }));
  };

  // Remove existing media
  const removeExistingMedia = (id: string) => {
    setExistingMedia((prev) =>
      prev.filter((item) => item.id !== id),
    );
  };

  const getFileKey = (file: File) => {
    let key = fileKeys.current.get(file);

    if (!key) {
      nextFileKey.current += 1;
      key = `new-${nextFileKey.current}`;
      fileKeys.current.set(file, key);
    }

    return key;
  };

  // Existing and new media in one list, in the chosen order.
  // Newly added files go to the end until they are moved.
  const getOrderedMedia = (): OrderedMedia[] => {
    const items: OrderedMedia[] = [
      ...existingMedia.map((existing) => ({
        key: existing.id,
        type: existing.type,
        existing,
      })),
      ...newMedia.map((added) => ({
        key: getFileKey(added.file),
        type: (added.file.type.startsWith("video/") ? "VIDEO" : "IMAGE") as
          | "IMAGE"
          | "VIDEO",
        added,
      })),
    ];

    const position = (key: string) => {
      const index = mediaOrder.indexOf(key);
      return index === -1 ? mediaOrder.length : index;
    };

    return items.sort((a, b) => position(a.key) - position(b.key));
  };

  const moveMedia = (from: number, to: number) => {
    const keys = getOrderedMedia().map((item) => item.key);

    if (from === to || from < 0 || to < 0 || to >= keys.length) return;

    const [moved] = keys.splice(from, 1);
    keys.splice(to, 0, moved);
    setMediaOrder(keys);
  };

  const removeMedia = (item: OrderedMedia) => {
    if ("existing" in item) {
      removeExistingMedia(item.existing.id);
    } else {
      setNewMedia((prev) =>
        prev.filter((media) => media.file !== item.added.file),
      );
    }
  };

  // New files get an id only after they are saved. This second request
  // puts them in the chosen position.
  const applyMediaOrder = async (ordered: OrderedMedia[]) => {
    const saved = await getProductById(productId);
    const savedIds = [...(saved.media ?? [])]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => item.id);

    const oldIds = new Set(existingMedia.map((item) => item.id));
    const createdIds = savedIds.filter((id) => !oldIds.has(id));

    let next = 0;
    const desiredIds = ordered.map((item) =>
      "existing" in item ? item.existing.id : createdIds[next++],
    );

    if (createdIds.length !== next || desiredIds.length !== savedIds.length) {
      throw new Error("Saved media does not match the form");
    }

    if (desiredIds.every((id, index) => id === savedIds[index])) return;

    await axios.put(
      `${API_BASE_URL}/api/product/${productId}`,
      { media: desiredIds.map((id) => ({ id })) },
      { withCredentials: true, timeout: 15000 },
    );
  };

  // Update product
  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (loading || fetching) return;

    // Include pending input if Enter was not pressed
    const pendingName = altNameInput.trim();

    const finalAltNames = normalizeAltNames(
      pendingName
        ? [...altNames, pendingName]
        : altNames,
    );

    const validationErrors = validate(values, finalAltNames);

    setErrors(validationErrors);

    const firstError = Object.values(validationErrors).find(Boolean);

    if (firstError) {
      toast.error(firstError);
      return;
    }

    if (existingMedia.length + newMedia.length > MAX_FILES) {
      toast.error(`Maximum ${MAX_FILES} media files allowed`);
      return;
    }

    const ordered = getOrderedMedia();

    setLoading(true);
    setProgress({
      phase: "uploading",
      percent: 0,
    });

    try {
      const response = await updateProduct(
        productId,
        {
          sku: values.sku.trim(),
          name: values.name.trim(),

          // Send alternative names as string[]
          altName: finalAltNames,

          description: values.description.trim() || null,
          brand: values.brand.trim() || null,
          model: values.model.trim() || null,

          price: Number(values.price),

          compareAtPrice: values.compareAtPrice.trim()
            ? Number(values.compareAtPrice)
            : null,

          stock: Number(values.stock),

          status:
            Number(values.stock) === 0
              ? "INACTIVE"
              : status,

          // Both lists follow the chosen order
          media: ordered.flatMap((item) =>
            "added" in item ? [item.added.file] : [],
          ),

          existingMedia: ordered.flatMap((item) =>
            "existing" in item ? [{ id: item.existing.id }] : [],
          ),
        },
        setProgress,
      );

      if (!response.success) {
        throw new Error(
          response.message || "Product update failed",
        );
      }

      if (newMedia.length > 0) {
        try {
          await applyMediaOrder(ordered);
        } catch (orderError) {
          console.warn("Media order error:", getErrorMessage(orderError));
          toast.error(
            "Product saved, but the media order was not. Reorder and save again.",
            { duration: 6000 },
          );

          // The files are already uploaded, so reload instead of resending
          setNewMedia([]);
          setLoading(false);
          setProgress(null);
          setReloadKey((key) => key + 1);
          return;
        }
      }

      toast.success(
        response.message || "Product updated successfully!",
      );

      router.push("/dashboard/products");
      router.refresh();
    } catch (error) {
      console.error("Update product error:", error);

      const fieldErrors = getBackendFieldErrors(error);

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      }

      toast.error(getErrorMessage(error), {
        duration: 5000,
      });

      setLoading(false);
      setProgress(null);
    }
  };

  const progressLabel =
    progress?.phase === "uploading"
      ? `Uploading new media… ${progress.percent}%`
      : "Saving product changes…";

  if (fetching) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3">
        <Loader2 className="size-6 animate-spin text-primary" />

        <p className="text-sm text-muted-foreground">
          Loading product information…
        </p>
      </div>
    );
  }

  const orderedMedia = getOrderedMedia();
  const totalMedia = orderedMedia.length;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-6"
    >
      {/* BASIC INFORMATION */}
      <Card className="border shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Package className="h-5 w-5" />
            </div>

            <div>
              <CardTitle className="text-lg">
                Basic Information
              </CardTitle>

              <CardDescription>
                Update product identification and details.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="grid grid-cols-1 gap-5 pt-6 md:grid-cols-2">
          <Field
            id="sku"
            label="SKU"
            required
            error={errors.sku}
          >
            <Input
              id="sku"
              value={values.sku}
              onChange={setField("sku")}
              disabled={loading}
              aria-invalid={!!errors.sku}
            />
          </Field>

          <Field
            id="name"
            label="Product Name"
            required
            error={errors.name}
          >
            <Input
              id="name"
              value={values.name}
              onChange={setField("name")}
              disabled={loading}
              aria-invalid={!!errors.name}
            />
          </Field>

          {/* ALTERNATIVE NAMES */}
          <Field
            id="altName"
            label="Alternative Names"
            error={errors.altName}
            hint="Type a name and press Enter or click Add. Maximum 10 names."
            className="md:col-span-2"
          >
            <div className="flex gap-2">
              <Input
                id="altName"
                value={altNameInput}
                onChange={(event) =>
                  setAltNameInput(event.target.value)
                }
                onKeyDown={handleAltNameKeyDown}
                placeholder="Enter alternative name..."
                disabled={loading || altNames.length >= 10}
                maxLength={200}
                aria-invalid={!!errors.altName}
              />

              <Button
                type="button"
                onClick={addAltName}
                disabled={
                  loading ||
                  !altNameInput.trim() ||
                  altNames.length >= 10
                }
                className="shrink-0 gap-2"
              >
                <Plus className="size-4" />
                Add
              </Button>
            </div>

            {/* ALTERNATIVE NAME BADGES */}
            {altNames.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {altNames.map((name) => (
                  <Badge
                    key={name}
                    variant="secondary"
                    className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm"
                  >
                    {name}

                    <button
                      type="button"
                      onClick={() => removeAltName(name)}
                      disabled={loading}
                      aria-label={`Remove ${name}`}
                      className="ml-1 rounded-full hover:text-destructive disabled:opacity-50"
                    >
                      <X className="size-3.5" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            {altNames.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {altNames.length} / 10 alternative names added
              </p>
            )}
          </Field>

          <Field
            id="description"
            label="Description"
            error={errors.description}
            hint={`${values.description.length} / 1000`}
            className="md:col-span-2"
          >
            <Textarea
              id="description"
              value={values.description}
              onChange={setField("description")}
              maxLength={1000}
              rows={5}
              disabled={loading}
              className="resize-y"
              aria-invalid={!!errors.description}
            />
          </Field>

          <Field
            id="brand"
            label="Brand"
            error={errors.brand}
          >
            <Input
              id="brand"
              value={values.brand}
              onChange={setField("brand")}
              disabled={loading}
              aria-invalid={!!errors.brand}
            />
          </Field>

          <Field
            id="model"
            label="Model"
            error={errors.model}
          >
            <Input
              id="model"
              value={values.model}
              onChange={setField("model")}
              disabled={loading}
              aria-invalid={!!errors.model}
            />
          </Field>
        </CardContent>
      </Card>

      {/* PRICING & INVENTORY */}
      <Card className="border shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Wallet className="h-5 w-5" />
            </div>

            <div>
              <CardTitle className="text-lg">
                Pricing & Inventory
              </CardTitle>

              <CardDescription>
                Update selling price, stock and availability.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="grid grid-cols-1 gap-5 pt-6 md:grid-cols-2">
          <Field
            id="price"
            label="Selling Price"
            required
            error={errors.price}
          >
            <Input
              id="price"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={values.price}
              onChange={setField("price")}
              disabled={loading}
              aria-invalid={!!errors.price}
            />
          </Field>

          <Field
            id="compareAtPrice"
            label="Compare-at Price"
            error={errors.compareAtPrice}
            hint="Original price before discount."
          >
            <Input
              id="compareAtPrice"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={values.compareAtPrice}
              onChange={setField("compareAtPrice")}
              disabled={loading}
              aria-invalid={!!errors.compareAtPrice}
            />
          </Field>

          <Field
            id="stock"
            label="Stock Quantity"
            required
            error={errors.stock}
          >
            <Input
              id="stock"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={values.stock}
              onChange={setField("stock")}
              disabled={loading}
              aria-invalid={!!errors.stock}
            />
          </Field>

          <Field
            id="status"
            label="Product Status"
            hint={
              Number(values.stock) === 0
                ? "Products with 0 stock are saved as Inactive."
                : undefined
            }
          >
            <Select
              value={status}
              onValueChange={(value) =>
                setStatus(value as ProductStatus)
              }
              disabled={loading}
            >
              <SelectTrigger id="status" className="w-full">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </CardContent>
      </Card>

      {/* MEDIA ORDER */}
      <Card className="border shadow-sm">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ImagePlus className="h-5 w-5" />
              </div>

              <div>
                <CardTitle className="text-lg">Media Order</CardTitle>

                <CardDescription>
                  Drag items or use the arrows to reorder. The first item is
                  the primary media.
                </CardDescription>
              </div>
            </div>

            <Badge variant="secondary">
              {totalMedia} / {MAX_FILES} files
            </Badge>
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="pt-6">
          {totalMedia === 0 ? (
            <p className="text-sm text-muted-foreground">No media.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {orderedMedia.map((item, index) => (
                <div
                  key={item.key}
                  draggable={!loading}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", item.key);
                    setDragKey(item.key);
                  }}
                  onDragOver={(event) => {
                    if (dragKey) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (loading) return;

                    moveMedia(
                      orderedMedia.findIndex((media) => media.key === dragKey),
                      index,
                    );
                    setDragKey(null);
                  }}
                  onDragEnd={() => setDragKey(null)}
                  className={`relative cursor-grab overflow-hidden rounded-lg border bg-background ${
                    dragKey === item.key ? "opacity-50" : ""
                  }`}
                >
                  {"added" in item ? (
                    <FilePreview
                      file={item.added.file}
                      video={item.type === "VIDEO"}
                    />
                  ) : item.type === "VIDEO" ? (
                    <video
                      src={item.existing.url}
                      controls
                      className="h-36 w-full bg-black object-cover"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.existing.url}
                      alt={`Product media ${index + 1}`}
                      draggable={false}
                      className="h-36 w-full object-cover"
                    />
                  )}

                  <div className="absolute left-2 top-2 flex items-center gap-1">
                    <Badge variant="secondary" className="gap-1">
                      <GripVertical className="size-3" />
                      {index + 1}
                    </Badge>
                    {index === 0 && <Badge>Primary</Badge>}
                    {"added" in item && <Badge variant="outline" className="bg-background">New</Badge>}
                  </div>

                  <div className="flex items-center justify-between gap-1 p-2">
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-8"
                        aria-label="Move earlier"
                        disabled={loading || index === 0}
                        onClick={() => moveMedia(index, index - 1)}
                      >
                        <ChevronLeft className="size-4" />
                      </Button>

                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-8"
                        aria-label="Move later"
                        disabled={loading || index === totalMedia - 1}
                        onClick={() => moveMedia(index, index + 1)}
                      >
                        <ChevronRight className="size-4" />
                      </Button>

                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-8"
                        aria-label="Make primary"
                        disabled={loading || index === 0}
                        onClick={() => moveMedia(index, 0)}
                      >
                        <Star className="size-4" />
                      </Button>
                    </div>

                    <Button
                      type="button"
                      size="icon"
                      variant="destructive"
                      className="size-8"
                      aria-label="Remove media"
                      disabled={loading}
                      onClick={() => removeMedia(item)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* NEW MEDIA */}
      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">
            Add New Media
          </CardTitle>

          <CardDescription>
            Upload additional images and videos.
          </CardDescription>
        </CardHeader>

        <Separator />

        <CardContent className="pt-6">
          <MediaUploader
            items={newMedia}
            onChange={setNewMedia}
            disabled={loading || totalMedia >= MAX_FILES}
          />
        </CardContent>
      </Card>

      {/* PROGRESS */}
      {loading && progress && (
        <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
          <div className="flex items-center gap-3">
            <Loader2 className="size-5 animate-spin text-primary" />

            <p className="text-sm font-medium">
              {progressLabel}
            </p>
          </div>

          <Progress value={progress.percent} />
        </div>
      )}

      {/* ACTIONS */}
      <div className="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t bg-background/80 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={() => router.push("/dashboard/products")}
        >
          Cancel
        </Button>

        <Button
          type="submit"
          disabled={loading || fetching}
          className="gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Updating…
            </>
          ) : (
            <>
              <CheckCircle2 className="size-4" />
              Update Product
            </>
          )}
        </Button>
      </div>
    </form>
  );
};

export default EditProductForm;