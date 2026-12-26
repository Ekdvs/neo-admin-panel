"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import * as serviceApi from "@/services/service.service";
import type { Service } from "@/types/servicetype";
import { showError } from "./service-fields";

type Props = {
  service: Service | null;
  onClose: () => void;
  onDeleted: () => void;
};

export function DeleteServiceDialog({ service, onClose, onDeleted }: Props) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const expected = service?.name?.trim() || "DELETE";
  const matches = typed.trim() === expected;

  function close() {
    if (busy) return;
    setTyped("");
    onClose();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!service || !matches || busy) return;

    setBusy(true);
    try {
      await serviceApi.deleteService(service.id);
      toast.success("Service discontinued.");
      setTyped("");
      onDeleted();
      onClose();
    } catch (error) {
      showError(error, "Failed to delete service.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog open={!!service} onOpenChange={(open) => !open && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {expected}?</AlertDialogTitle>
          <AlertDialogDescription>
            It will be marked discontinued. Past appointments keep their history.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="confirm-name">
              Type <span className="font-bold select-all">{expected}</span> to confirm
            </Label>
            <Input
              id="confirm-name"
              autoComplete="off"
              value={typed}
              disabled={busy}
              placeholder={expected}
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={busy}>
              Cancel
            </AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={!matches || busy}>
              {busy ? "Deleting..." : "Delete service"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}