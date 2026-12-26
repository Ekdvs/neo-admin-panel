
import api from "@/lib/axios";

import type {
  ApiResponse,
  MediaLink,
  Service,
  ServiceInput,
  ServiceList,
  ServiceListParams,
  Variant,
  VariantInput,
} from "@/types/servicetype";

const BASE = "/api/services";

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 100 * 1024 * 1024;

/**
 * Safely extracts API response data.
 */
function extractData<T>(response: ApiResponse<T> | null | undefined): T {
  if (!response || response.data == null) {
    throw new Error(
      response?.message || "Invalid server response."
    );
  }

  return response.data;
}

/**
 * Get services with pagination and filters.
 */
export async function getServices(
  params: ServiceListParams = {}
): Promise<ServiceList> {
  const {
    includeInactive = false,
    search,
    ...rest
  } = params;

  const res = await api.get<ApiResponse<ServiceList>>(BASE, {
    params: {
      ...rest,
      search: search?.trim() || undefined,
      includeInactive: String(includeInactive),
    },
  });

  const result = extractData(res.data);

  return {
    items: Array.isArray(result.items)
      ? result.items.filter(
          (item): item is Service =>
            item !== null &&
            typeof item === "object" &&
            typeof item.id === "string" &&
            item.id.length > 0
        )
      : [],

    pagination: {
      page: Number(result.pagination?.page) || params.page || 1,
      limit: Number(result.pagination?.limit) || params.limit || 10,
      total: Math.max(0, Number(result.pagination?.total) || 0),
      totalPages: Math.max(
        1,
        Number(result.pagination?.totalPages) || 1
      ),
    },
  };
}

/**
 * Get a single service.
 */
export async function getService(id: string): Promise<Service> {
  if (!id || id === "new") {
    throw new Error("A valid service ID is required.");
  }

  const res = await api.get<ApiResponse<Service>>(
    `${BASE}/${encodeURIComponent(id)}`
  );

  const service = extractData(res.data);

  if (!service || !service.id) {
    throw new Error("Service not found.");
  }

  return service;
}

/**
 * Create service.
 */
export async function createService(
  input: ServiceInput
): Promise<Service> {
  const res = await api.post<ApiResponse<Service>>(BASE, input);

  return extractData(res.data);
}

/**
 * Update service.
 */
export async function updateService(
  id: string,
  input: ServiceInput
): Promise<void> {
  if (!id || id === "new") {
    throw new Error("A valid service ID is required.");
  }

  await api.put(
    `${BASE}/${encodeURIComponent(id)}`,
    input
  );
}

/**
 * Soft delete service.
 * Backend marks the service as DISCONTINUED.
 */
export async function deleteService(id: string): Promise<void> {
  if (!id || typeof id !== "string") {
    throw new Error("A valid service ID is required.");
  }

  await api.delete(`${BASE}/${encodeURIComponent(id)}`);
}

/**
 * Create service variant.
 */
export async function createVariant(
  serviceId: string,
  input: VariantInput
): Promise<Variant> {
  if (!serviceId) {
    throw new Error("A valid service ID is required.");
  }

  const res = await api.post<ApiResponse<Variant>>(
    `${BASE}/${encodeURIComponent(serviceId)}/variants`,
    input
  );

  return extractData(res.data);
}

/**
 * Update variant.
 */
export async function updateVariant(
  serviceId: string,
  variantId: string,
  input: VariantInput
): Promise<void> {
  if (!serviceId || !variantId) {
    throw new Error("Service ID and variant ID are required.");
  }

  await api.put(
    `${BASE}/${encodeURIComponent(serviceId)}/variants/${encodeURIComponent(variantId)}`,
    input
  );
}

/**
 * Delete variant.
 */
export async function deleteVariant(
  serviceId: string,
  variantId: string
): Promise<void> {
  if (!serviceId || !variantId) {
    throw new Error("Service ID and variant ID are required.");
  }

  await api.delete(
    `${BASE}/${encodeURIComponent(serviceId)}/variants/${encodeURIComponent(variantId)}`
  );
}

/**
 * Upload media:
 * 1. Request presigned URL.
 * 2. Upload directly to S3.
 * 3. Attach media keys to service.
 */
export async function uploadMedia(
  serviceId: string,
  files: File[],
  variantId?: string
): Promise<void> {
  if (!serviceId) {
    throw new Error("A valid service ID is required.");
  }

  if (!files.length) {
    throw new Error("Select at least one file.");
  }

  const keys: string[] = [];

  for (const file of files) {
    if (!file.type.startsWith("image/") &&
        !file.type.startsWith("video/")) {
      throw new Error(`Unsupported file type: ${file.name}`);
    }

    const maxBytes = file.type.startsWith("video/")
      ? VIDEO_MAX_BYTES
      : IMAGE_MAX_BYTES;

    if (file.size > maxBytes) {
      throw new Error(`File is too large: ${file.name}`);
    }

    const res = await api.post<
      ApiResponse<{
        key: string;
        url?: string;
        uploadUrl?: string;
      }>
    >(
      `${BASE}/${encodeURIComponent(serviceId)}/media/presign`,
      {
        contentType: file.type,
        size: file.size,
      }
    );

    const {
      key,
      url,
      uploadUrl,
    } = extractData(res.data);

    const target = uploadUrl || url;

    if (!key || !target) {
      throw new Error("Invalid media presign response.");
    }

    // Do not use the Axios instance for S3 uploads.
    const uploadResponse = await fetch(target, {
      method: "PUT",
      body: file,
      headers: {
        "Content-Type": file.type,
      },
    });

    if (!uploadResponse.ok) {
      throw new Error(`Upload failed: ${file.name}`);
    }

    keys.push(key);
  }

  await api.post(
    `${BASE}/${encodeURIComponent(serviceId)}/media`,
    {
      keys,
      variantId,
    }
  );
}

/**
 * Reorder media.
 */
export async function reorderMedia(
  serviceId: string,
  ids: string[],
  variantId?: string
): Promise<void> {
  if (!serviceId) {
    throw new Error("A valid service ID is required.");
  }

  await api.put(
    `${BASE}/${encodeURIComponent(serviceId)}/media`,
    {
      ids,
      variantId,
    }
  );
}

/**
 * Delete media.
 */
export async function deleteMedia(
  serviceId: string,
  linkId: string,
  variantId?: string
): Promise<void> {
  if (!serviceId || !linkId) {
    throw new Error("Service ID and media link ID are required.");
  }

  await api.delete(
    `${BASE}/${encodeURIComponent(serviceId)}/media/${encodeURIComponent(linkId)}`,
    {
      params: {
        variantId,
      },
    }
  );
}

/**
 * Get safe media URL.
 */
export function mediaUrl(
  link: MediaLink | null | undefined
): string {
  if (!link) return "";

  return link.media?.url || link.url || "";
}

/**
 * Find primary image.
 */
export function mainMedia(
  links?: (MediaLink | null)[] | null
): MediaLink | undefined {
  if (!Array.isArray(links)) return undefined;

  const validImages = links.filter(
    (link): link is MediaLink =>
      link !== null &&
      typeof link === "object" &&
      link.media?.type === "IMAGE" &&
      Boolean(mediaUrl(link))
  );

  return (
    validImages.find((link) => link.isPrimary) ??
    validImages[0]
  );
}
