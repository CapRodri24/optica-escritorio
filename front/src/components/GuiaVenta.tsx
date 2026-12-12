// Guía de primeros pasos: qué falta registrar antes de poder vender lentes.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { getCatalogoVenta, type CatalogoVenta } from "@/api/NuevaVentaApi";

const PASOS: { k: "organicos" | "montura"; t: string; d: string; ir: string }[] = [
  { k: "organicos", t: "Tus lunas (orgánicos)", d: "Con sus rangos de grado y precio", ir: "/organicos" },
  { k: "montura", t: "Una montura", d: "En Productos, con tipo Montura", ir: "/materiales" },
];

export function GuiaVenta() {
  const navigate = useNavigate();
  const [c, setC] = useState<CatalogoVenta | null>(null);

  useEffect(() => {
    let vivo = true;
    void getCatalogoVenta().then((x) => vivo && setC(x));
    return () => { vivo = false; };
  }, []);

  // Sin respuesta o con todo listo, no se muestra nada.
  if (!c || PASOS.every((p) => c[p.k] > 0)) return null;
  const listos = PASOS.filter((p) => c[p.k] > 0).length;

  return (
    <div className="mb-6 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-primary" />
        <p className="font-semibold">Preparemos tu primera venta con lentes</p>
        <span className="ml-auto text-xs text-muted-foreground">{listos} de {PASOS.length}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(listos / PASOS.length) * 100}%` }} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Solo falta registrar esto una vez. Mientras tanto puedes vender productos sueltos.
        Franelas y estuches no son necesarios aquí: se eligen al entregar.
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {PASOS.map((p, i) => {
          const listo = c[p.k] > 0;
          return (
            <li key={p.k}>
              <button
                type="button"
                disabled={listo}
                onClick={() => navigate(p.ir)}
                className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors ${
                  listo ? "bg-muted/40" : "hover:border-primary hover:bg-primary/5"
                }`}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  listo ? "bg-primary text-primary-foreground" : "border-2 border-primary/40 text-primary"
                }`}>
                  {listo ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-medium ${listo ? "text-muted-foreground line-through" : ""}`}>{p.t}</span>
                  {!listo && <span className="block text-xs text-muted-foreground">{p.d}</span>}
                </span>
                {!listo && <ArrowRight className="h-4 w-4 text-primary" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default GuiaVenta;
