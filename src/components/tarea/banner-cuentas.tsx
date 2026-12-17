import { MessageSquareText } from "lucide-react";

import Link from "@/components/ui/link-intencion";
import { Button } from "@/components/ui/button";

/** El Project Manager en una tarea que tiene el cliente: los cambios a su nombre se ponen en el portal. */
export function BannerCuentas({ href }: { href: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/8 px-4 py-3">
      <p className="text-sm text-foreground">
        Esta tarea está con el cliente. Si te pidió un ajuste fuera de Greenlight, ponlo a su nombre.
      </p>
      <Button asChild size="sm">
        <Link href={href}>
          <MessageSquareText className="size-4" /> Solicitar cambios
        </Link>
      </Button>
    </div>
  );
}
