// Acciones secundarias de una fila agrupadas en un menú "⋯" (la principal queda visible).
import type { ComponentType } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface Accion {
  texto: string;
  icono: ComponentType<{ className?: string }>;
  onClick: () => void;
  oculta?: boolean;
}

export function MenuAcciones({ acciones }: { acciones: Accion[] }) {
  const visibles = acciones.filter((a) => !a.oculta);
  if (visibles.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="Más acciones">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {visibles.map(({ texto, icono: Icono, onClick }) => (
          <DropdownMenuItem key={texto} onClick={onClick} className="gap-2">
            <Icono className="h-4 w-4 text-muted-foreground" />
            {texto}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
