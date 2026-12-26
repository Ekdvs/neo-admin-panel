
export const SERVICE_CATEGORIES = [
  "HAIR",
  "NAILS",
  "SKIN",
  "MASSAGE",
  "MALE",
  "FEMALE",
  "WEDDING",
  "OTHER",
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export type ServiceStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "DISCONTINUED";

export type EditableStatus = Exclude<
  ServiceStatus,
  "DISCONTINUED"
>;

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface Media {
  id: string;
  url: string;
  type: "IMAGE" | "VIDEO";
  altText: string | null;
}

export interface MediaLink {
  id: string;
  mediaId: string;
  sortOrder: number;
  isPrimary: boolean;
  isVisible: boolean;

  // Legacy media URL
  url?: string | null;

  // Relations may be null in API responses
  media?: Media | null;
}

export interface Variant {
  id: string;
  serviceId: string;
  name: string;
  description: string | null;
  price: string | number;
  estimatedDuration: number;
  status: ServiceStatus;
  media?: (MediaLink | null)[] | null;
}

export interface Service {
  id: string;
  name: string;
  description: string | null;
  price: string | number;
  estimatedDuration: number;
  category: ServiceCategory;
  status: ServiceStatus;
  priorConsultationRequired: boolean;

  media?: (MediaLink | null)[] | null;
  variants?: (Variant | null)[] | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
}

export interface ServiceList {
  items: (Service | null)[];
  pagination: Pagination;
}

export interface ServiceListParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: ServiceCategory;
  includeInactive?: boolean;
}

export interface ServiceInput {
  name: string;
  description: string | null;
  price: number;
  estimatedDuration: number;
  category: ServiceCategory;
  status: EditableStatus;
  priorConsultationRequired: boolean;
}

export interface VariantInput {
  name: string;
  description: string | null;
  price: number;
  estimatedDuration: number;
  status: EditableStatus;
}
