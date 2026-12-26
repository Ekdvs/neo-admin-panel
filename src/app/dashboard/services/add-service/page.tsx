"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

import { FilePicker } from "@/components/services/file-picker";
import {
  initialValues,
  Section,
  ServiceFields,
  showError,
  toInput,
} from "@/components/services/service-fields";
import VariantsSpace, { type VariantDraft } from "@/components/services/variants-space";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import * as serviceApi from "@/services/service.service";

export default function AddServicePage() {
  const router = useRouter();
  const [values, setValues] = useState(() => initialValues());
  const [files, setFiles] = useState<File[]>([]);
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (values.name.trim().length < 3) return void toast.error("Please enter a service name.");

    setSaving(true);

    let id: string;
    try {
      id = (await serviceApi.createService(toInput(values))).id;
    } catch (error) {
      showError(error, "Failed to add service.");
      setSaving(false);
      return;
    }

    // The service exists now, so a later failure must not create it again.
    let failed = false;

    if (files.length) {
      try {
        await serviceApi.uploadMedia(id, files);
      } catch (error) {
        failed = true;
        showError(error, "Failed to upload service images.");
      }
    }

    for (const variant of variants) {
      try {
        const created = await serviceApi.createVariant(id, variant.input);
        if (variant.files.length) {
          await serviceApi.uploadMedia(id, variant.files, created.id);
        }
      } catch (error) {
        failed = true;
        showError(error, `Problem saving variant ${variant.input.name}.`);
      }
    }

    if (failed) {
      toast.error("Service created, but some items failed. Check them here.");
      router.push(`/dashboard/services/${id}/edit`);
    } else {
      toast.success("Service added successfully!");
      router.push("/dashboard/services");
    }
  }

  return (
    <form onSubmit={submit} className="flex min-h-full w-full flex-col gap-5 pb-8">
      <div className="sticky top-14 z-10 w-full rounded-xl border bg-background/95 p-4 shadow-sm backdrop-blur sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Add Service</h1>
            <p className="text-sm text-muted-foreground">
              Add a new beauty or salon service to your business.
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Link
              href="/dashboard/services"
              className={buttonVariants({ variant: "outline", className: "flex-1 sm:flex-none" })}
            >
              Cancel
            </Link>
            <Button type="submit" className="flex-1 sm:flex-none" disabled={saving}>
              {saving && <Spinner />}
              {saving ? "Saving Service" : "Save Service"}
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        <ServiceFields
          values={values}
          onChange={(patch) => setValues((v) => ({ ...v, ...patch }))}
        />

        <Section title="Images & Videos" description="Upload up to 10 images or videos.">
          <FilePicker files={files} onChange={setFiles} disabled={saving} />
        </Section>

        <Section title="Variants" description="Optional options with their own price, time and images.">
          <VariantsSpace variants={variants} setVariants={setVariants} />
        </Section>
      </div>
    </form>
  );
}