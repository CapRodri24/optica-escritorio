// src/components/MaterialTransferencia.tsx
import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface Tienda {
  id: string;
  nombre: string;
}

interface Material {
  id: number;
  nombre: string;
  tipo: string;
  precioCompra: number;
  precioVenta: number;
  stockMinimo: { [key: string]: number };
  codigo: string | null;
  stockPorTienda: { [key: string]: number };
}

interface MaterialTransferenciaProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  material: Material | null;
  tiendasDisponibles: Tienda[];
  tiendasUsuario: Tienda[];
  getTiendaNombre: (id: string) => string;
  onTransfer: (tiendaOrigen: string, tiendaDestino: string, cantidad: number) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

const MaterialTransferencia = ({
  open,
  onOpenChange,
  material,
  tiendasDisponibles,
  tiendasUsuario,
  getTiendaNombre,
  onTransfer,
  onCancel,
  isLoading = false
}: MaterialTransferenciaProps) => {
  const [tiendaOrigen, setTiendaOrigen] = useState<string>("");
  const [tiendaDestino, setTiendaDestino] = useState<string>("");
  const [cantidad, setCantidad] = useState<string>("");

  // Resetear formulario cuando se cierra
  useEffect(() => {
    if (!open) {
      setTiendaOrigen("");
      setTiendaDestino("");
      setCantidad("");
    }
  }, [open]);

  // Resetear destino cuando cambia el origen
  useEffect(() => {
    if (tiendaDestino === tiendaOrigen) {
      setTiendaDestino("");
    }
  }, [tiendaOrigen, tiendaDestino]);

  const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    e.currentTarget.blur();
  };

  const handleTransfer = () => {
    if (!material) return;
    if (!tiendaOrigen || !tiendaDestino || !cantidad) return;
    if (tiendaOrigen === tiendaDestino) {
      return;
    }
    const cantidadNum = parseInt(cantidad);
    if (isNaN(cantidadNum) || cantidadNum <= 0) return;
    if (cantidadNum > (material.stockPorTienda[tiendaOrigen] || 0)) return;

    onTransfer(tiendaOrigen, tiendaDestino, cantidadNum);
    setTiendaOrigen("");
    setTiendaDestino("");
    setCantidad("");
  };

  if (!material) return null;

  const stockPorTienda = material.stockPorTienda || {};
  
  // Tiendas que tienen stock disponible (para origen)
  const tiendasConStock = tiendasUsuario.filter(t => {
    const stock = stockPorTienda[t.id] || 0;
    return stock > 0;
  });

  // Tiendas destino disponibles (excluyendo la tienda origen y usando tiendasUsuario)
  const tiendasDestino = tiendasUsuario.filter(t => {
    // Excluir la tienda origen
    if (t.id === tiendaOrigen) return false;
    // Si no hay origen seleccionado, mostrar todas
    return true;
  });

  // Verificar si la tienda destino actual es la misma que el origen
  const isDestinoSameAsOrigen = tiendaDestino && tiendaDestino === tiendaOrigen;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Transferir Stock</DialogTitle>
          <DialogDescription>
            Transfiere stock de <span className="font-medium">{material?.nombre}</span> entre tiendas
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {/* Stock actual */}
          <div className="space-y-2">
            <Label>Stock actual por tienda</Label>
            <div className="max-h-32 overflow-y-auto space-y-1">
              {Object.keys(stockPorTienda).length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin stock registrado</p>
              ) : (
                tiendasUsuario.map(tienda => {
                  const stock = stockPorTienda[tienda.id] || 0;
                  return (
                    <div key={tienda.id} className="flex justify-between text-sm">
                      <span>{tienda.nombre}:</span>
                      <span className={cn(
                        "font-semibold",
                        stock === 0 && "text-muted-foreground"
                      )}>
                        {stock} unidades
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex justify-between text-sm font-medium border-t pt-1">
              <span>Total:</span>
              <span>{Object.values(stockPorTienda).reduce((a, b) => a + b, 0)} unidades</span>
            </div>
          </div>

          {/* Tienda Origen */}
          <div className="space-y-2">
            <Label>Desde (Origen) <span className="text-red-500">*</span></Label>
            <Select 
              value={tiendaOrigen} 
              onValueChange={(value: string) => {
                setTiendaOrigen(value);
                // Si la destino actual es la misma que la nueva origen, limpiarla
                if (tiendaDestino === value) {
                  setTiendaDestino("");
                }
              }} 
              disabled={isLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar tienda origen" />
              </SelectTrigger>
              <SelectContent>
                {tiendasConStock.length > 0 ? (
                  tiendasConStock.map(tienda => (
                    <SelectItem key={tienda.id} value={tienda.id}>
                      {tienda.nombre} ({stockPorTienda[tienda.id] || 0} uds.)
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="no-disponible" disabled>
                    No hay tiendas con stock disponible
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            {tiendaOrigen && (
              <p className="text-xs text-muted-foreground">
                Stock disponible: <span className="font-medium">{stockPorTienda[tiendaOrigen] || 0}</span> unidades
              </p>
            )}
          </div>

          {/* Tienda Destino */}
          <div className="space-y-2">
            <Label>Hacia (Destino) <span className="text-red-500">*</span></Label>
            <Select 
              value={tiendaDestino} 
              onValueChange={(value: string) => {
                // No permitir seleccionar la misma tienda origen
                if (value !== tiendaOrigen) {
                  setTiendaDestino(value);
                }
              }} 
              disabled={isLoading || !tiendaOrigen}
            >
              <SelectTrigger>
                <SelectValue placeholder={!tiendaOrigen ? "Primero selecciona origen" : "Seleccionar tienda destino"} />
              </SelectTrigger>
              <SelectContent>
                {!tiendaOrigen ? (
                  <SelectItem value="no-origen" disabled>
                    Selecciona una tienda origen primero
                  </SelectItem>
                ) : tiendasDestino.length > 0 ? (
                  tiendasDestino.map(tienda => {
                    const tieneStock = (stockPorTienda[tienda.id] || 0) > 0;
                    const stockActual = stockPorTienda[tienda.id] || 0;
                    return (
                      <SelectItem key={tienda.id} value={tienda.id}>
                        {tienda.nombre}
                        {tieneStock ? (
                          <span className="text-xs text-muted-foreground ml-1">
                            (ya tiene {stockActual} uds.)
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground ml-1">
                            (sin stock)
                          </span>
                        )}
                      </SelectItem>
                    );
                  })
                ) : (
                  <SelectItem value="no-disponible" disabled>
                    No hay tiendas destino disponibles
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            {isDestinoSameAsOrigen && (
              <p className="text-xs text-destructive">
                ⚠️ No puedes transferir a la misma tienda de origen
              </p>
            )}
          </div>

          {/* Cantidad */}
          <div className="space-y-2">
            <Label>Cantidad a transferir <span className="text-red-500">*</span></Label>
            <Input
              type="number"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              placeholder="0"
              min="1"
              max={tiendaOrigen ? stockPorTienda[tiendaOrigen] || 0 : 0}
              onWheel={handleWheel}
              className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              disabled={isLoading || !tiendaOrigen}
            />
            {tiendaOrigen && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">
                  Máximo disponible: <span className="font-medium">{stockPorTienda[tiendaOrigen] || 0}</span> unidades
                </span>
                {cantidad && parseInt(cantidad) > (stockPorTienda[tiendaOrigen] || 0) && (
                  <span className="text-destructive">⚠️ Excede el stock disponible</span>
                )}
              </div>
            )}
          </div>

          {/* Resumen de la transferencia */}
          {cantidad && tiendaOrigen && tiendaDestino && tiendaOrigen !== tiendaDestino && (
            <div className="text-xs text-muted-foreground bg-muted/30 p-3 rounded-md space-y-1">
              <p className="font-medium text-foreground">Resumen de transferencia:</p>
              <div className="grid grid-cols-2 gap-1">
                <span className="text-muted-foreground">Origen:</span>
                <span>{getTiendaNombre(tiendaOrigen)}</span>
                <span className="text-muted-foreground">Destino:</span>
                <span>{getTiendaNombre(tiendaDestino)}</span>
                <span className="text-muted-foreground">Cantidad:</span>
                <span className="font-medium">{cantidad} uds.</span>
              </div>
              <div className="border-t pt-1 mt-1">
                <div className="grid grid-cols-2 gap-1">
                  <span className="text-muted-foreground">Stock final origen:</span>
                  <span>{(stockPorTienda[tiendaOrigen] || 0) - Number(cantidad)} uds.</span>
                  <span className="text-muted-foreground">Stock final destino:</span>
                  <span>{(stockPorTienda[tiendaDestino] || 0) + Number(cantidad)} uds.</span>
                </div>
              </div>
            </div>
          )}

          {tiendaOrigen === tiendaDestino && tiendaOrigen && (
            <p className="text-xs text-destructive bg-destructive/10 p-2 rounded-md">
              ⚠️ La tienda de origen y destino no pueden ser la misma
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={isLoading}>
            Cancelar
          </Button>
          <Button
            variant="default"
            onClick={handleTransfer}
            disabled={
              isLoading ||
              !tiendaOrigen ||
              !tiendaDestino ||
              tiendaOrigen === tiendaDestino ||
              !cantidad ||
              parseInt(cantidad) <= 0 ||
              (tiendaOrigen && parseInt(cantidad) > (stockPorTienda[tiendaOrigen] || 0))
            }
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? "Transfiriendo..." : "Transferir Stock"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MaterialTransferencia;