"use client";

import type { ReactNode } from "react";
import toast from "react-hot-toast";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  SERVICE_CATEGORIES,
  type EditableStatus,
  type Service,
  type ServiceCategory,
  type ServiceInput,
} from "@/types/servicetype";

export type ServiceValues = {
  name: string;
  description: string;
  price: string;
  duration: string;
  category: ServiceCategory;
  status: EditableStatus;
  consultation: boolean;
};

export function initialValues(service?: Service): ServiceValues {
  return {
    name: service?.name ?? "",
    description: service?.description ?? "",
    price: service ? String(service.price) : "",
    duration: service ? String(service.estimatedDuration) : "30",
    category: service?.category ?? "HAIR",
    status: !service || service.status === "ACTIVE" ? "ACTIVE" : "INACTIVE",
    consultation: service?.priorConsultationRequired ?? false,
  };
}

export function toInput(values: ServiceValues): ServiceInput {
  return {
    name: values.name.trim(),
    description: values.description.trim() || null,
    price: Number(values.price),
    estimatedDuration: Number(values.duration),
    category: values.category,
    status: values.status,
    priorConsultationRequired: values.consultation,
  };
}

/** API errors are already shown by the axios interceptor. */
export function showError(error: unknown, fallback: string) {
  console.error(fallback, error);
  if (!(error as { isAxiosError?: boolean })?.isAxiosError) {
    toast.error(error instanceof Error ? error.message : fallback);
  }
}

export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-background p-4 sm:p-6">
      <div className="mb-6 space-y-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function ServiceFields({
  values,
  onChange,
}: {
  values: ServiceValues;
  onChange: (patch: Partial<ServiceValues>) => void;
}) {
  return (
    <>
      <Section title="Basic Information" description="Enter the service name and description.">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Service Name</Label>
            <Input
              id="name"
              className="h-10"
              required
              minLength={3}
              maxLength={150}
              placeholder="e.g. Hair Cutting, Facial Treatment, Manicure"
              value={values.name}
              onChange={(e) => onChange({ name: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="description">Service Description</Label>
            <Textarea
              id="description"
              className="min-h-[120px] resize-y"
              maxLength={2000}
              placeholder="Describe the service, its benefits and what customers can expect..."
              value={values.description}
              onChange={(e) => onChange({ description: e.target.value })}
            />
          </div>
        </div>
      </Section>

      <Section title="Pricing & Duration" description="Set the price and estimated completion time.">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="price">Service Price (Rs.)</Label>
            <Input
              id="price"
              className="h-10"
              type="number"
              required
              min={0}
              max={1000000}
              step="0.01"
              placeholder="e.g. 2500.00"
              value={values.price}
              onChange={(e) => onChange({ price: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="duration">Estimated Time (Minutes)</Label>
            <Input
              id="duration"
              className="h-10"
              type="number"
              required
              min={5}
              max={600}
              step={1}
              value={values.duration}
              onChange={(e) => onChange({ duration: e.target.value })}
            />
          </div>
        </div>
      </Section>

      <Section title="Service Category" description="Select the category for this service.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {SERVICE_CATEGORIES.map((category) => {
            const selected = values.category === category;

            return (
              <button
                key={category}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ category })}
                className={`flex items-center gap-3 rounded-lg border p-3 text-sm font-medium transition-colors ${
                  selected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input hover:bg-muted"
                }`}
              >
                <span
                  className={`flex size-4 items-center justify-center rounded-full border text-xs ${
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-muted-foreground"
                  }`}
                >
                  {selected && "✓"}
                </span>
                {category.charAt(0) + category.slice(1).toLowerCase()}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Availability" description="Status and consultation requirement.">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Switch
              id="active"
              checked={values.status === "ACTIVE"}
              onCheckedChange={(on) => onChange({ status: on ? "ACTIVE" : "INACTIVE" })}
            />
            <Label htmlFor="active">Active</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="consultation"
              checked={values.consultation}
              onCheckedChange={(on) => onChange({ consultation: on })}
            />
            <Label htmlFor="consultation">Prior consultation required</Label>
          </div>
        </div>
      </Section>
    </>
  );
}