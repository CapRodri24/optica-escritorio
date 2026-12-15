// Selector de fecha: se puede escribir (DD/MM/AAAA) o elegir en el calendario.
// Trabaja con texto "AAAA-MM-DD". El calendario se abre dentro del mismo formulario
// (no en una capa aparte): dentro de una ventana modal, una capa aparte no recibía
// los clics y estos caían en el campo de atrás.
import { useEffect, useRef, useState } from "react";
import { CalendarDays, X } from "lucide-react";
import { es } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const aFecha = (s?: string | null) => {
  if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return undefined;
  const [a, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d);
};
const aTexto = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const aVista = (s?: string | null) => {
  const d = aFecha(s);
  return d ? `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}` : "";
};
/** "15071990" o "15/07/1990" → Date válida, o null. */
const leer = (t: string): Date | null => {
  const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(a, mes - 1, d);
  return f.getFullYear() === a && f.getMonth() === mes - 1 && f.getDate() === d ? f : null;
};
/** Pone las barras mientras se escribe: 1507 → 15/07. */
const conBarras = (t: string) => {
  const n = t.replace(/\D/g, "").slice(0, 8);
  return [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join("/");
};

export function SelectorFecha({ valor, onChange, placeholder = "DD/MM/AAAA", max, nacimiento, disabled, borrable }: {
  valor: string;
  onChange: (v: string) => void;
  placeholder?: string;
  /** Fecha máxima elegible (AAAA-MM-DD). */
  max?: string;
  /** Selectores de mes y año desde 1920 (para fechas lejanas, como nacimiento). */
  nacimiento?: boolean;
  disabled?: boolean;
  borrable?: boolean;
}) {
  const hoy = new Date();
  const fecha = aFecha(valor);
  const tope = aFecha(max) ?? (nacimiento ? hoy : undefined);
  const [texto, setTexto] = useState(aVista(valor));
  const [abierto, setAbierto] = useState(false);
  const [mes, setMes] = useState<Date>(fecha ?? (nacimiento ? new Date(hoy.getFullYear() - 30, 0, 1) : hoy));
  const [error, setError] = useState("");
  const caja = useRef<HTMLDivElement>(null);

  // Si el valor cambia desde afuera (editar otro cliente), se refleja aquí.
  useEffect(() => { setTexto(aVista(valor)); if (fecha) setMes(fecha); }, [valor]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cerrar el calendario al hacer clic fuera de él.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);

  const escribir = (t: string) => {
    const v = conBarras(t);
    setTexto(v);
    setError("");
    if (v === "") { onChange(""); return; }
    if (v.length < 10) return;
    const f = leer(v);
    if (!f) { setError("Fecha inválida"); return; }
    if (tope && f > tope) { setError("La fecha no puede ser futura"); return; }
    if (nacimiento && f.getFullYear() < 1900) { setError("Revisa el año"); return; }
    setMes(f);
    onChange(aTexto(f));
  };

  const anios = Array.from({ length: hoy.getFullYear() - 1920 + 1 }, (_, i) => hoy.getFullYear() - i);

  return (
    <div ref={caja} className="relative">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            inputMode="numeric"
            placeholder={placeholder}
            value={texto}
            disabled={disabled}
            onChange={(e) => escribir(e.target.value)}
            onBlur={() => { if (texto && texto.length < 10) setError("Completa la fecha: DD/MM/AAAA"); }}
            className={error ? "border-destructive pr-8" : "pr-8"}
          />
          {borrable && texto && !disabled && (
            <button type="button" aria-label="Borrar fecha" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              onClick={() => { setTexto(""); setError(""); onChange(""); }}>
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button type="button" disabled={disabled} onClick={() => setAbierto((a) => !a)} aria-label="Abrir calendario"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-input bg-background hover:bg-muted disabled:opacity-50">
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}

      {abierto && (
        <div className="absolute left-0 top-full z-50 mt-1 rounded-md border bg-popover p-2 shadow-md">
          {nacimiento && (
            <div className="flex gap-2 px-1 pb-1">
              <select aria-label="Mes" className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-sm"
                value={mes.getMonth()} onChange={(e) => setMes(new Date(mes.getFullYear(), Number(e.target.value), 1))}>
                {MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </select>
              <select aria-label="Año" className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm"
                value={mes.getFullYear()} onChange={(e) => setMes(new Date(Number(e.target.value), mes.getMonth(), 1))}>
                {anios.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          )}
          <Calendar
            mode="single"
            locale={es}
            selected={fecha}
            month={mes}
            onMonthChange={setMes}
            onSelect={(d) => { if (d) { onChange(aTexto(d)); setTexto(aVista(aTexto(d))); setError(""); setAbierto(false); } }}
            disabled={tope ? { after: tope } : undefined}
            toDate={tope}
          />
        </div>
      )}
    </div>
  );
}
