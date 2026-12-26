"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropZone, moveItem, useDragSort, validateFiles } from "./drop-zone";

// Gives each file a fixed key, so previews stay correct after moving.
const keys = new WeakMap<File, number>();
let lastKey = 0;
function fileKey(file: File) {
  if (!keys.has(file)) keys.set(file, ++lastKey);
  return keys.get(file)!;
}

export function FilePreview({ file, className }: { file: File; className?: string }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  if (!url) return null;

  const style = className ?? "aspect-square w-full rounded-md object-cover";

  return file.type.startsWith("video/") ? (
    <video src={url} className={style} muted draggable={false} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={file.name} className={style} draggable={false} />
  );
}

export function FilePicker({
  files,
  onChange,
  disabled,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}) {
  const move = (from: number, to: number) => onChange(moveItem(files, from, to));
  const { dragProps, dragClass } = useDragSort(move, disabled);

  return (
    <div className="space-y-3">
      <DropZone
        disabled={disabled}
        onFiles={(added) => {
          if (validateFiles(added, files.length)) onChange([...files, ...added]);
        }}
      />

      {files.length > 1 && (
        <p className="text-xs text-muted-foreground">
          Drag to change position. The first image is the main image.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {files.map((file, i) => (
          <div
            key={fileKey(file)}
            {...dragProps(i)}
            className={`cursor-grab space-y-1 rounded-lg border p-2 active:cursor-grabbing ${dragClass(i)}`}
          >
            <div className="relative">
              <FilePreview file={file} />
              {i === 0 && <Badge className="absolute left-1 top-1">Main</Badge>}
            </div>
            <div className="flex justify-between">
              <Button type="button" size="icon" variant="ghost" aria-label="Move left" disabled={disabled || i === 0} onClick={() => move(i, i - 1)}>
                <ArrowLeft className="size-4" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Remove" disabled={disabled} onClick={() => onChange(files.filter((_, n) => n !== i))}>
                <Trash2 className="size-4 text-destructive" />
              </Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Move right" disabled={disabled || i === files.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}