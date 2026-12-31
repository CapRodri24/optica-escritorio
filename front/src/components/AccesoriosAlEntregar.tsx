// Al entregar: franela y estuche de cada lente (se descuentan del stock en ese momento).
// Se buscan por nombre o código.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Info, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { searchMaterialsByType } from "@/api/NuevaVentaApi";

export interface LenteEntrega {
  id: string;
  tipo: string;
  organico: string;
  franelaId?: string;
  estucheId?: string;
  franela?: string;
  estuche?: string;
}
export interface AccesorioElegido { idLente: string; franelaId: string; estucheId: string }

type Opcion = { id: string; nombre: string; codigo: string; disponible: boolean };

const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

const cargar = async (tipo: string, tiendaId: string): Promise<Opcion[]> => {
  const lista = await searchMaterialsByType(tipo, "", tiendaId);
  return lista.map((m) => ({
    id: String(m.id),
    nombre: m.nombre,
    codigo: (m as { codigo?: string | null }).codigo || "",
    // Sin control de stock = siempre disponible.
    disponible: m.stock === null || m.stock === undefined || m.stock > 0,
  }));
};

/** Campo con buscador: muestra lo elegido y, al abrirlo, filtra por nombre o código. */
function Buscador({ etiqueta, opciones, valor, onElegir }: {
  etiqueta: string;
  opciones: Opcion[];
  valor: string;
  onElegir: (id: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const elegido = opciones.find((o) => o.id === valor);
  const lista = useMemo(() => {
    const b = normal(q.trim());
    if (!b) return [];   // la lista aparece al escribir
    return opciones.filter((o) => normal(`${o.nombre} ${o.codigo}`).includes(b)).slice(0, 30);
  }, [opciones, q]);

  if (!abierto) {
    return (
      <button
        type="button"
        className="flex h-9 w-full items-center justify-between rounded-md border px-3 text-left text-sm hover:bg-muted/40"
        onClick={() => { setQ(""); setAbierto(true); }}
      >
        <span className={`truncate ${elegido ? "" : "text-muted-foreground"}`}>{elegido ? elegido.nombre : `${etiqueta}: elegir`}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    );
  }
  return (
    <div className="rounded-md border">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          className="h-9 border-0 pl-8 pr-8 shadow-none focus-visible:ring-0"
          placeholder={`Buscar ${etiqueta.toLowerCase()} por nombre o código`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button type="button" aria-label="Cerrar" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={() => setAbierto(false)}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-44 overflow-auto border-t">
        <button type="button" className="w-full px-3 py-1.5 text-left text-sm text-muted-foreground hover:bg-muted/50"
          onClick={() => { onElegir(""); setAbierto(false); }}>
          Sin {etiqueta.toLowerCase()}
        </button>
        {lista.map((o) => (
          <button
            key={o.id}
            type="button"
            disabled={!o.disponible}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-muted/50 disabled:opacity-50"
            onClick={() => { onElegir(o.id); setAbierto(false); }}
          >
            <span className="flex-1 truncate">{o.nombre}{o.codigo ? <span className="text-muted-foreground"> · {o.codigo}</span> : null}</span>
            {!o.disponible && <span className="text-xs text-muted-foreground">sin stock</span>}
            {o.id === valor && <Check className="h-4 w-4 text-primary" />}
          </button>
        ))}
        {lista.length === 0 && (
          <p className="px-3 py-2 text-sm text-muted-foreground">{q.trim() ? "No hay resultados" : "Escribe para buscar"}</p>
        )}
      </div>
    </div>
  );
}

export function AccesoriosAlEntregar({ lentes, tiendaId, value, onChange, onSinRegistrados }: {
  lentes: LenteEntrega[];
  tiendaId: string;
  value: AccesorioElegido[];
  onChange: (v: AccesorioElegido[]) => void;
  /** Avisa si la tienda no tiene ni franelas ni estuches registrados. */
  onSinRegistrados?: (sin: boolean) => void;
}) {
  const [franelas, setFranelas] = useState<Opcion[]>([]);
  const [estuches, setEstuches] = useState<Opcion[]>([]);
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    let vivo = true;
    void Promise.all([cargar("Franela", tiendaId), cargar("Estuche", tiendaId)])
      .then(([f, e]) => { if (vivo) { setFranelas(f); setEstuches(e); setCargado(true); onSinRegistrados?.(f.length === 0 && e.length === 0); } })
      .catch(() => undefined);
    return () => { vivo = false; };
  }, [tiendaId]);

  if (lentes.length === 0) return null;

  const poner = (idLente: string, campo: "franelaId" | "estucheId", v: string) => {
    const actual = value.find((x) => x.idLente === idLente) || { idLente, franelaId: "", estucheId: "" };
    onChange([...value.filter((x) => x.idLente !== idLente), { ...actual, [campo]: v }]);
  };

  // Qué falta registrar en Productos (solo se avisa cuando ya se consultó).
  const sinFranelas = cargado && franelas.length === 0;
  const sinEstuches = cargado && estuches.length === 0;
  const faltan = [sinFranelas && "franelas", sinEstuches && "estuches"].filter(Boolean).join(" ni ");

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <p className="text-sm font-medium">Franela y estuche</p>
      {faltan && (
        <div className="flex gap-2 rounded-md bg-muted/40 p-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            No tienes {faltan} registrados en esta tienda. Puedes entregar sin {sinFranelas && sinEstuches ? "ellos" : "eso"}, o
            registrarlos en <Link to="/materiales" className="font-medium text-primary underline-offset-2 hover:underline">Productos</Link> con
            tipo {[sinFranelas && "FRANELA", sinEstuches && "ESTUCHE"].filter(Boolean).join(" o ")}.
          </p>
        </div>
      )}
      {lentes.map((l, i) => {
        const elegido = value.find((x) => x.idLente === l.id);
        return (
          <div key={l.id} className="space-y-1.5">
            <p className="text-xs text-muted-foreground">
              {lentes.length > 1 ? `Lente ${i + 1} · ` : ""}{l.tipo} · {l.organico || "Solo montura"}
            </p>
            <div className="grid gap-2">
              {l.franelaId
                ? <p className="text-xs text-muted-foreground">Franela: {l.franela || "asignada"}</p>
                : sinFranelas ? null : <Buscador etiqueta="Franela" opciones={franelas} valor={elegido?.franelaId || ""} onElegir={(v) => poner(l.id, "franelaId", v)} />}
              {l.estucheId
                ? <p className="text-xs text-muted-foreground">Estuche: {l.estuche || "asignado"}</p>
                : sinEstuches ? null : <Buscador etiqueta="Estuche" opciones={estuches} valor={elegido?.estucheId || ""} onElegir={(v) => poner(l.id, "estucheId", v)} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}
