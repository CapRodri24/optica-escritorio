import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, DollarSign, Package, Receipt, X } from "lucide-react";
import type { Entrega } from "@/data/entregasStore";

type Vista = "venta" | "pagos" | "entregas";

interface Props {
  ventaId: string;
  entrega?: Entrega;
  vista: Vista;
  onClear: () => void;
}

/**
 * Barra de contexto que mantiene la venta seleccionada mientras el vendedor
 * navega entre Ventas, Pagos y Entregas.
 */
export default function VentaContextBanner({ ventaId, entrega, vista, onClear }: Props) {
  const navigate = useNavigate();
  const saldo = entrega ? entrega.total - entrega.montoPagado : 0;

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardContent className="p-3 md:p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Receipt className="w-4 h-4 text-primary shrink-0" />
            <span className="font-semibold text-sm">Venta {ventaId}</span>
            {entrega && <span className="text-sm text-muted-foreground">· {entrega.clientName}</span>}
            {entrega && (
              <Badge variant="outline" className="text-xs">
                Pago: {entrega.estadoPago}
              </Badge>
            )}
            {entrega && (
              <Badge variant="outline" className="text-xs">
                Entrega: {entrega.estadoEntrega}
              </Badge>
            )}
          </div>
          {entrega ? (
            <p className="text-xs text-muted-foreground mt-1">
              Total Bs {entrega.total.toFixed(2)} · Pagado Bs {entrega.montoPagado.toFixed(2)} · Saldo Bs {saldo.toFixed(2)}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground mt-1">Sin pedido vinculado a esta venta</p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {vista !== "venta" && (
            <Button size="sm" variant="outline" onClick={() => navigate(`/historial?venta=${ventaId}`)}>
              <ArrowLeft className="w-3 h-3 mr-1" /> Volver a la venta
            </Button>
          )}
          {vista !== "pagos" && (
            <Button size="sm" variant="outline" onClick={() => navigate(`/pagos?venta=${ventaId}`)}>
              <DollarSign className="w-3 h-3 mr-1" /> Pagos
            </Button>
          )}
          {vista !== "entregas" && (
            <Button size="sm" variant="outline" onClick={() => navigate(`/entregas?venta=${ventaId}`)}>
              <Package className="w-3 h-3 mr-1" /> Entregas
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onClear} title="Quitar contexto">
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}