// Arqueo de caja: resumen del día, impresión, reimpresión y anulación (administrador).
import { useEffect, useState } from "react";
import { FileText, Printer, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectorFecha } from "@/components/SelectorFecha";
import { anularArqueo, getArqueo, type Arqueo } from "@/api/CajaApi";
import { descargar, imprimir, logoComoDataUrl, pdfArqueo, prepararLogo } from "@/lib/tickets";
import { getLogo } from "@/api/ConfiguracionApi";

const bs = (n?: number) => (Number(n) || 0).toFixed(2);
const hoyBolivia = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });

/** Imprime el arqueo con el logo de la tienda (si tiene). */
export const imprimirArqueo = async (a: Arqueo, tiendaId?: string) => {
  const logo = tiendaId ? logoComoDataUrl(await getLogo(tiendaId).catch(() => null)) : null;
  await prepararLogo(logo);
  const doc = pdfArqueo({ ...a, tiendaLogo: logo });
  if (window.innerWidth < 768) descargar(doc, `arqueo-${a.fecha}`);
  else await imprimir(doc);
};

/** Resumen corto del arqueo (en pantalla). */
export function ResumenArqueo({ a }: { a: Arqueo }) {
  const fila = (k: string, v?: number, fuerte = false) => (
    <div className={`flex justify-between ${fuerte ? "font-semibold" : ""}`}><span>{k}</span><span className="tabular-nums">{bs(v)}</span></div>
  );
  return (
    <div className="space-y-1 rounded-lg bg-muted/40 p-3 text-sm">
      {a.ingresos.filter((i) => i.monto > 0).map((i, k) => <div key={k}>{fila(i.concepto, i.monto)}</div>)}
      {fila("Total ingresos", a.totalIngresos, true)}
      {a.egresos.map((e, k) => <div key={k} className="text-muted-foreground">{fila(e.concepto, -e.monto)}</div>)}
      {fila("Saldo total", a.saldoTotal, true)}
      {fila("QR", a.qr)}
    </div>
  );
}

/**
 * Formulario del cierre del día: el cajero escribe el efectivo que entrega.
 * Total entregado = efectivo + QR; la diferencia con el saldo necesita un motivo.
 */
export function FormularioCierreDelDia({ tiendaId, efectivo, setEfectivo, motivo, setMotivo, onListo }: {
  tiendaId: string;
  efectivo: string; setEfectivo: (v: string) => void;
  motivo: string; setMotivo: (v: string) => void;
  /** Avisa si ya se puede cerrar (o el motivo por el que no). */
  onListo: (error: string | null) => void;
}) {
  const [datos, setDatos] = useState<{ hecho: boolean; arqueo: Arqueo } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    getArqueo(tiendaId).then((d) => vivo && setDatos(d)).catch((e) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [tiendaId]);

  const a = datos?.arqueo;
  const ef = parseFloat(efectivo);
  const entregado = (Number.isFinite(ef) ? ef : 0) + (a?.qr || 0);
  const diferencia = a ? Math.round((entregado - a.saldoTotal) * 100) / 100 : 0;
  const falta = !a ? "Cargando el arqueo..." : datos?.hecho ? "El arqueo de hoy ya fue hecho" : !Number.isFinite(ef) || ef < 0
    ? "Escribe el efectivo que entregas" : diferencia !== 0 && !motivo.trim() ? "Hay diferencia: escribe el motivo" : null;

  useEffect(() => { onListo(error || falta); }, [error, falta, onListo]);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!a) return <p className="text-sm text-muted-foreground">Calculando el arqueo del día...</p>;
  if (datos?.hecho) {
    return (
      <div className="space-y-2 text-sm">
        <p>El arqueo de hoy ya fue hecho. Si fue un error, el administrador puede anularlo desde <b>Arqueo</b>.</p>
        <Button size="sm" variant="outline" className="gap-2" onClick={() => void imprimirArqueo(a, tiendaId)}>
          <Printer className="h-4 w-4" /> Reimprimir arqueo
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <ResumenArqueo a={a} />
      <div className="space-y-1.5">
        <Label>Efectivo que entregas (contado)</Label>
        <Input type="number" inputMode="decimal" min="0" step="0.01" value={efectivo} onChange={(e) => setEfectivo(e.target.value)} placeholder="0.00" />
      </div>
      <div className="flex justify-between text-sm">
        <span>Total entregado (efectivo + QR)</span><span className="tabular-nums font-medium">{bs(entregado)}</span>
      </div>
      <div className={`flex justify-between text-sm font-semibold ${diferencia === 0 ? "text-green-600" : "text-amber-600"}`}>
        <span>Diferencia</span><span className="tabular-nums">{bs(diferencia)}</span>
      </div>
      {diferencia !== 0 && (
        <Textarea placeholder="Motivo de la diferencia" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} rows={2} />
      )}
    </div>
  );
}

/** Ver, imprimir o anular el arqueo de un día. Otros días: solo el administrador. */
export function ArqueoDialog({ open, onOpenChange, tiendaId, esAdmin, onCambio }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  tiendaId: string;
  esAdmin: boolean;
  onCambio?: () => void;
}) {
  const [fecha, setFecha] = useState(hoyBolivia());
  const [datos, setDatos] = useState<{ hecho: boolean; arqueo: Arqueo } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState("");

  useEffect(() => {
    if (!open) return;
    let vivo = true;
    setDatos(null); setError(null); setAnulando(false); setMotivo("");
    getArqueo(tiendaId, fecha).then((d) => vivo && setDatos(d)).catch((e) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [open, tiendaId, fecha]);

  const anular = async () => {
    if (!datos?.arqueo.id) return;
    try {
      await anularArqueo(datos.arqueo.id, motivo);
      setDatos(await getArqueo(tiendaId, fecha));
      setAnulando(false);
      onCambio?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo anular");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> Arqueo de caja</DialogTitle>
          <DialogDescription>
            {datos ? (datos.hecho ? "Arqueo hecho al cerrar la caja." : "Aún no se hizo el arqueo de este día.") : " "}
          </DialogDescription>
        </DialogHeader>
        {esAdmin && (
          <div className="space-y-1.5">
            <Label>Día</Label>
            <SelectorFecha valor={fecha} max={hoyBolivia()} onChange={(v) => v && setFecha(v)} />
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {!datos && !error && <p className="text-sm text-muted-foreground">Cargando...</p>}
        {datos && (
          <div className="space-y-3">
            <ResumenArqueo a={datos.arqueo} />
            {datos.hecho && (
              <div className="space-y-1 text-sm">
                <div className="flex justify-between"><span>Efectivo entregado</span><span className="tabular-nums">{bs(datos.arqueo.efectivoEntregado)}</span></div>
                <div className="flex justify-between font-semibold"><span>Diferencia</span><span className="tabular-nums">{bs(datos.arqueo.diferencia)}</span></div>
                {datos.arqueo.motivoDiferencia && <p className="text-muted-foreground">{datos.arqueo.motivoDiferencia}</p>}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {(datos.hecho || esAdmin) && (
                <Button className="gap-2" onClick={() => void imprimirArqueo(datos.arqueo, tiendaId)}>
                  <Printer className="h-4 w-4" /> {datos.hecho ? "Imprimir" : "Imprimir sin cierre"}
                </Button>
              )}
              {esAdmin && datos.hecho && !anulando && (
                <Button variant="outline" className="gap-2 text-destructive" onClick={() => setAnulando(true)}>
                  <RotateCcw className="h-4 w-4" /> Anular arqueo
                </Button>
              )}
            </div>
            {anulando && (
              <div className="space-y-2 rounded-lg border border-destructive/40 p-3">
                <p className="text-sm">El día quedará sin arqueo y se podrá volver a hacer al cerrar la caja.</p>
                <Textarea placeholder="Motivo (opcional)" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} />
                <div className="flex gap-2">
                  <Button variant="destructive" size="sm" onClick={() => void anular()}>Anular</Button>
                  <Button variant="ghost" size="sm" onClick={() => setAnulando(false)}>Cancelar</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
