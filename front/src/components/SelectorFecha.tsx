// Selector de fecha con calendario (en lugar del campo de fecha del navegador).
// Trabaja con texto "AAAA-MM-DD".
import { useState } from "react";
import { CalendarDays, X } from "lucide-react";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const aFecha = (s?: string | null) => {
  if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return undefined;
  const [a, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d);
};
const aTexto = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function SelectorFecha({ valor, onChange, placeholder = "Elegir fecha", max, nacimiento, disabled, borrable }: {
  valor: string;
  onChange: (v: string) => void;
  placeholder?: string;
  /** Fecha máxima elegible (AAAA-MM-DD). */
  max?: string;
  /** Muestra selectores de mes y año (para fechas lejanas, como nacimiento). */
  nacimiento?: boolean;
  disabled?: boolean;
  borrable?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const fecha = aFecha(valor);
  const tope = aFecha(max) ?? (nacimiento ? new Date() : undefined);
  const hoy = new Date();
  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" disabled={disabled} className="w-full justify-start gap-2 font-normal">
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          <span className={fecha ? "" : "text-muted-foreground"}>
            {fecha ? fecha.toLocaleDateString("es-BO", { day: "2-digit", month: "long", year: "numeric" }) : placeholder}
          </span>
          {borrable && fecha && (
            <X className="ml-auto h-4 w-4 text-muted-foreground hover:text-foreground"
              onClick={(e) => { e.stopPropagation(); onChange(""); }} />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={es}
          selected={fecha}
          defaultMonth={fecha ?? (nacimiento ? new Date(hoy.getFullYear() - 30, 0, 1) : undefined)}
          onSelect={(d) => { if (d) { onChange(aTexto(d)); setAbierto(false); } }}
          disabled={tope ? { after: tope } : undefined}
          captionLayout={nacimiento ? "dropdown-buttons" : "buttons"}
          fromYear={nacimiento ? 1920 : undefined}
          toYear={nacimiento ? hoy.getFullYear() : undefined}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}
