"use client";

import { useRef, useState, type DragEvent } from "react";
import toast from "react-hot-toast";
import { ImagePlus } from "lucide-react";

import * as serviceApi from "@/services/service.service";

const TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];
export const MAX_FILES = 10;

/** Returns false and shows a message if any file is not allowed. */
export function validateFiles(files: File[], existing: number) {
  if (existing + files.length > MAX_FILES) {
    toast.error(`Maximum ${MAX_FILES} files`);
    return false;
  }

  for (const file of files) {
    if (!TYPES.includes(file.type)) {
      toast.error(`${file.name}: file type not allowed`);
      return false;
    }
    const limit = file.type.startsWith("video/")
      ? serviceApi.VIDEO_MAX_BYTES
      : serviceApi.IMAGE_MAX_BYTES;
    if (file.size > limit) {
      toast.error(`${file.name} is too large`);
      return false;
    }
  }
  return true;
}

export function DropZone({
  onFiles,
  disabled,
  busy,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  function dragOver(e: DragEvent) {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault(); // without this the browser opens the file
    if (!disabled) setOver(true);
  }

  function drop(e: DragEvent) {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    setOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (!disabled && files.length) onFiles(files);
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={TYPES.join(",")}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={dragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={drop}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-sm transition-colors disabled:opacity-50 ${
          over ? "border-primary bg-primary/10" : "border-input hover:bg-muted"
        }`}
      >
        <ImagePlus className="size-6" />
        <span className="font-medium">
          {busy ? "Working..." : "Drag and drop images or videos here"}
        </span>
        <span className="text-muted-foreground">or click to choose files</span>
      </button>
    </>
  );
}

/** Drag one tile onto another to change its position. */
export function useDragSort(onMove: (from: number, to: number) => void, disabled?: boolean) {
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);

  function reset() {
    setFrom(null);
    setOver(null);
  }

  function dragProps(index: number) {
    return {
      draggable: !disabled,
      onDragStart: (e: DragEvent) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(index)); // needed by Firefox
        setFrom(index);
      },
      onDragOver: (e: DragEvent) => {
        if (from === null) return;
        e.preventDefault();
        setOver(index);
      },
      onDrop: (e: DragEvent) => {
        if (from === null) return;
        e.preventDefault();
        if (from !== index) onMove(from, index);
        reset();
      },
      onDragEnd: reset,
    };
  }

  function dragClass(index: number) {
    if (from === index) return "opacity-40";
    if (over === index && from !== null) return "ring-2 ring-primary";
    return "";
  }

  return { dragProps, dragClass };
}

export function moveItem<T>(list: T[], from: number, to: number) {
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}