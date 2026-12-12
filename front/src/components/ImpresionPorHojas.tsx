// Imprime varias hojas como trabajos separados (la térmica corta entre cada una).
// El navegador no espera a que se cierre una ventana de impresión antes de abrir otra y
// descarta la segunda; por eso la primera sale sola y las siguientes se piden con un botón.
import { useCallback, useState } from "react";
import type { jsPDF } from "jspdf";
import { Printer } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { esEscritorio, imprimir } from "@/lib/tickets";

type Hoja = { titulo: string; doc: jsPDF };

export function useImpresionPorHojas() {
  const [pendientes, setPendientes] = useState<Hoja[]>([]);
  const [total, setTotal] = useState(0);

  /** Imprime la primera hoja y deja las demás esperando el botón. */
  const imprimirHojas = useCallback((hojas: Hoja[]) => {
    if (hojas.length === 0) return;
    // En la app de escritorio todas salen directo, una tras otra, sin preguntar.
    if (esEscritorio()) {
      void (async () => { for (const h of hojas) await imprimir(h.doc); })()
        .catch((e) => window.alert(e instanceof Error ? e.message : "No se pudo imprimir"));
      return;
    }
    void imprimir(hojas[0].doc);
    setTotal(hojas.length);
    setPendientes(hojas.slice(1));
  }, []);

  const siguiente = pendientes[0];
  const numero = total - pendientes.length + 1;

  const dialogo = (
    <AlertDialog open={!!siguiente} onOpenChange={(abierto) => { if (!abierto) setPendientes([]); }}>
      <AlertDialogContent className="sm:max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Hoja {numero} de {total}: {siguiente?.titulo}</AlertDialogTitle>
          <AlertDialogDescription>
            Cuando termine de imprimirse la hoja anterior, imprime esta.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Omitir</AlertDialogCancel>
          <AlertDialogAction
            className="gap-2"
            autoFocus
            onClick={(e) => {
              e.preventDefault();
              if (!siguiente) return;
              void imprimir(siguiente.doc);
              setPendientes((p) => p.slice(1));
            }}
          >
            <Printer className="h-4 w-4" /> Imprimir {siguiente?.titulo.toLowerCase()}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { imprimirHojas, dialogo };
}
