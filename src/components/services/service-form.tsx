"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SERVICE_CATEGORIES, type EditableStatus, type Service, type ServiceCategory, type ServiceInput } from "@/types/servicetype";

export function ServiceForm({ service, onSubmit }: { service?: Service; onSubmit: (input: ServiceInput) => Promise<void> }) {
  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [price, setPrice] = useState(service ? String(service.price) : "");
  const [duration, setDuration] = useState(service ? String(service.estimatedDuration) : "30");
  const [category, setCategory] = useState<ServiceCategory>(service?.category ?? "HAIR");
  const [status, setStatus] = useState<EditableStatus>(
    !service || service.status === "ACTIVE" ? "ACTIVE" : "INACTIVE",
  );
  const [consultation, setConsultation] = useState(service?.priorConsultationRequired ?? false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim() || null,
        price: Number(price),
        estimatedDuration: Number(duration),
        category,
        status,
        priorConsultationRequired: consultation,
      });
    } catch {
      // shown by the axios interceptor
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {service?.status === "DISCONTINUED" && (
        <p className="text-muted-foreground text-sm">This service is discontinued. Saving restores it with the status below.</p>
      )}
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" required minLength={3} maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="price">Price (Rs.)</Label>
          <Input id="price" type="number" required min={0} max={1000000} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="duration">Duration (minutes)</Label>
          <Input id="duration" type="number" required min={5} max={600} step={1} value={duration} onChange={(e) => setDuration(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Category</Label>
          <Select value={category} onValueChange={(v) => v && setCategory(v as ServiceCategory)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SERVICE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Status</Label>
          <Select value={status} onValueChange={(v) => v && setStatus(v as EditableStatus)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVE">ACTIVE</SelectItem>
              <SelectItem value="INACTIVE">INACTIVE</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="consultation" checked={consultation} onCheckedChange={(v) => setConsultation(v)} />
        <Label htmlFor="consultation">Consultation required before booking</Label>
      </div>
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? "Saving…" : service ? "Save changes" : "Create service"}
      </Button>
    </form>
  );
}
