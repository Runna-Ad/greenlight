"use client";

import { useState } from "react";
import Image from "next/image";

import { cn } from "@/lib/utils";

/** La foto de un talento; sin foto (o con la liga vencida) sale su inicial. */
export function FotoTalento({ url, nombre, inicial, className }: { url: string | null; nombre: string; inicial: string; className?: string }) {
  const [rota, setRota] = useState<string | null>(null);
  const ver = url && rota !== url;
  return (
    <span className={cn("relative flex size-11 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-sm font-semibold text-muted-foreground", className)}>
      {ver ? (
        <Image src={url} alt={`Foto de ${nombre}`} fill sizes="64px" className="object-cover" unoptimized onError={() => setRota(url)} />
      ) : (
        <span aria-hidden>{inicial}</span>
      )}
    </span>
  );
}
