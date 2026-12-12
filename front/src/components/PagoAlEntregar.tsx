// src/components/PagoAlEntregar.tsx
import { CheckCircle2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type PagoForm } from "@/lib/pagoAlEntregar";

export { calcularPago, PAGO_INICIAL, type PagoForm } from "@/lib/pagoAlEntregar";

interface Props {
  total: number;
  pagado: number;
  saldo: number;
  puedeCobrar: boolean;
  cajaAbierta: boolean | null; // null = consultando
  value: PagoForm;
  onChange: (value: PagoForm) => void;
  error: string | null;
}

export function PagoAlEntregar({ total, pagado, saldo, puedeCobrar, cajaAbierta, value, onChange, error }: Props) {
  const set = (cambios: Partial<PagoForm>) => onChange({ ...value, ...cambios });

  if (saldo <= 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-green-700">
        <CheckCircle2 className="w-4 h-4" /> El pedido ya está pagado por completo.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
        <div className="flex justify-between"><span>Total</span><span>Bs {total.toFixed(2)}</span></div>
        <div className="flex justify-between"><span>Pagado</span><span className="text-green-600">Bs {pagado.toFixed(2)}</span></div>
        <div className="flex justify-between font-medium"><span>Saldo</span><span className="text-red-600">Bs {saldo.toFixed(2)}</span></div>
      </div>

      {puedeCobrar && (
        <div className="flex items-center gap-2">
          <Checkbox
            id="cobrar-al-entregar"
            checked={value.activo}
            disabled={!cajaAbierta}
            onCheckedChange={(v) => set({ activo: v === true })}
          />
          <Label htmlFor="cobrar-al-entregar">Registrar el pago ahora</Label>
        </div>
      )}

      {puedeCobrar && cajaAbierta === false && (
        <p className="flex items-center gap-2 text-xs text-red-600">
          <Lock className="w-3 h-3" /> Caja cerrada: ábrela para cobrar. Puedes entregar sin registrar el pago.
        </p>
      )}

      {puedeCobrar && value.activo && (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label>Método de pago</Label>
            <Select value={value.metodo} onValueChange={(v) => set({ metodo: v as PagoForm["metodo"] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Efectivo">Efectivo</SelectItem>
                <SelectItem value="QR">QR</SelectItem>
                <SelectItem value="Mixto">Mixto</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {value.metodo === "Mixto" ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="entrega-qr">Monto QR</Label>
                <Input id="entrega-qr" type="number" min="0" step="0.01" placeholder="0.00" value={value.qr} onChange={(e) => set({ qr: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="entrega-efectivo">Monto efectivo</Label>
                <Input id="entrega-efectivo" type="number" min="0" step="0.01" placeholder="0.00" value={value.efectivo} onChange={(e) => set({ efectivo: e.target.value })} />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="entrega-monto">Monto</Label>
              <div className="flex gap-2">
                <Input id="entrega-monto" type="number" min="0" step="0.01" placeholder="0.00" value={value.monto} onChange={(e) => set({ monto: e.target.value })} />
                <Button type="button" variant="outline" onClick={() => set({ monto: saldo.toFixed(2) })}>Todo</Button>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
