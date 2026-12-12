import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Store, Package } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface RangeEntry {
  id: string;
  esferaInicio: number;
  esferaFin: number;
  cilindroInicio: number;
  cilindroFin: number;
  precioCompra: number;
  precioVenta: number;
  stock?: StockEntry[];
}

interface StockEntry {
  esfera: number;
  cantidad: number | null;
  stockMinimo: number | null;
  esferaNegativa: number;
  cantidadNegativa: number | null;
  stockMinimoNegativa: number | null;
  cilindro: number;
  cantidadCilindro: number | null;
  stockMinimoCilindro: number | null;
}

interface StockPorTienda {
  [tiendaId: string]: StockEntry[];
}

interface Organico {
  id: string;
  nombre: string;
  stockPorTienda: StockPorTienda;
  rangos: RangeEntry[];
}

interface Tienda {
  id: string;
  nombre: string;
}

interface OrganicoTransferenciaProps {
  organico: Organico;
  onTransferir: (organico: Organico, tiendaDestinoId: string, stockParaDestino: StockEntry[]) => void;
  onCancelar: () => void;
  showToast: (message: string, type: "success" | "error" | "cancel") => void;
  tiendasDisponibles: Tienda[];
  tiendasUsuario: Tienda[];
}

const formatQuarter = (value: number): string => {
  return value.toFixed(2);
};

const generateQuarterValues = (inicio: number, fin: number): number[] => {
  const values: number[] = [];
  let current = inicio;
  while (current <= fin + 0.001) {
    values.push(current);
    current = Math.round((current + 0.25) * 4) / 4;
  }
  return values;
};

const OrganicoTransferencia = ({ 
  organico, 
  onTransferir, 
  onCancelar,
  showToast,
  tiendasDisponibles,
  tiendasUsuario
}: OrganicoTransferenciaProps) => {
  const { user } = useAuth();
  
  const [tiendaOrigen, setTiendaOrigen] = useState("");
  const [tiendaDestino, setTiendaDestino] = useState("");
  const [rangoSeleccionado, setRangoSeleccionado] = useState("");
  const [cantidadTransferir, setCantidadTransferir] = useState<number | null>(null);
  const [transferirTodo, setTransferirTodo] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const adminStoreIds = user?.tiendaIds ?? (user?.tiendaId ? [user.tiendaId] : []);
  
  // Tiendas donde el orgánico tiene stock
  const tiendasConStock = useMemo(() => {
    return Object.keys(organico.stockPorTienda).filter(id => 
      adminStoreIds.includes(id)
    );
  }, [organico, adminStoreIds]);

  // Tiendas destino disponibles (todas las tiendas del usuario, excepto la origen)
  const tiendasDestinoDisponibles = useMemo(() => {
    return tiendasUsuario.filter(t => 
      adminStoreIds.includes(t.id) && t.id !== tiendaOrigen
    );
  }, [tiendasUsuario, adminStoreIds, tiendaOrigen]);

  const getTiendaNombre = (tiendaId: string) => {
    const tienda = tiendasDisponibles.find(t => t.id === tiendaId);
    return tienda ? tienda.nombre : "Sin tienda";
  };

  // Calcular el offset para un rango específico
  const getRangoOffset = (rangoId: string): number => {
    let offset = 0;
    for (const r of organico.rangos) {
      if (r.id === rangoId) break;
      offset += generateQuarterValues(r.esferaInicio, r.esferaFin).length;
    }
    return offset;
  };

  // Obtener la cantidad de entradas de stock para un rango
  const getRangoCantidad = (rangoId: string): number => {
    const rango = organico.rangos.find(r => r.id === rangoId);
    if (!rango) return 0;
    return generateQuarterValues(rango.esferaInicio, rango.esferaFin).length;
  };

  // Obtener el stock para un rango en una tienda
  const getStockForRange = (tiendaId: string, rangoId: string): StockEntry[] => {
    const stockTienda = organico.stockPorTienda[tiendaId];
    if (!stockTienda) return [];
    
    const offset = getRangoOffset(rangoId);
    const cantidad = getRangoCantidad(rangoId);
    return stockTienda.slice(offset, offset + cantidad).map(s => ({ ...s }));
  };

  // Calcular stock total para un rango en una tienda
  const getTotalStockForRange = (tiendaId: string, rangoId: string) => {
    const stock = getStockForRange(tiendaId, rangoId);
    return stock.reduce((sum, s) => {
      const cant = s.cantidad || 0;
      const cantNeg = s.cantidadNegativa || 0;
      const cantCil = s.cantidadCilindro || 0;
      return sum + cant + cantNeg + cantCil;
    }, 0);
  };

  // Obtener rangos con stock en la tienda origen
  const rangosConStock = useMemo(() => {
    if (!tiendaOrigen) return [];
    
    return organico.rangos.filter(r => {
      const total = getTotalStockForRange(tiendaOrigen, r.id);
      return total > 0;
    });
  }, [tiendaOrigen, organico]);

  // Stock total a transferir
  const stockTotalATransferir = useMemo(() => {
    if (!tiendaOrigen) return 0;
    
    if (transferirTodo) {
      return organico.stockPorTienda[tiendaOrigen]?.reduce((sum, s) => {
        const cant = s.cantidad || 0;
        const cantNeg = s.cantidadNegativa || 0;
        const cantCil = s.cantidadCilindro || 0;
        return sum + cant + cantNeg + cantCil;
      }, 0) || 0;
    } else if (rangoSeleccionado) {
      return getTotalStockForRange(tiendaOrigen, rangoSeleccionado);
    }
    return 0;
  }, [tiendaOrigen, transferirTodo, rangoSeleccionado]);

  // Stock total en la tienda origen
  const stockTotalOrigen = useMemo(() => {
    if (!tiendaOrigen) return 0;
    return organico.stockPorTienda[tiendaOrigen]?.reduce((sum, s) => {
      const cant = s.cantidad || 0;
      const cantNeg = s.cantidadNegativa || 0;
      const cantCil = s.cantidadCilindro || 0;
      return sum + cant + cantNeg + cantCil;
    }, 0) || 0;
  }, [tiendaOrigen, organico]);

  // Validar que la cantidad no exceda el stock disponible
  const cantidadMaxima = useMemo(() => {
    if (transferirTodo) return stockTotalATransferir;
    if (!rangoSeleccionado || !tiendaOrigen) return 0;
    return getTotalStockForRange(tiendaOrigen, rangoSeleccionado);
  }, [transferirTodo, rangoSeleccionado, tiendaOrigen, stockTotalATransferir]);

  // Cuando se selecciona "Transferir todo", la cantidad se establece automáticamente
  const handleTransferirTodoChange = (checked: boolean) => {
    setTransferirTodo(checked);
    if (checked) {
      setCantidadTransferir(null);
    }
  };

  const handleCantidadChange = (value: string) => {
    const num = Number(value);
    if (value === "") {
      setCantidadTransferir(null);
    } else if (!isNaN(num) && num >= 0) {
      setCantidadTransferir(num);
    }
  };

  const handleTransferir = () => {
    if (!tiendaOrigen) {
      showToast("Seleccione una tienda origen", "error");
      return;
    }
    if (!tiendaDestino) {
      showToast("Seleccione una tienda destino", "error");
      return;
    }
    if (!transferirTodo && !rangoSeleccionado) {
      showToast("Seleccione un rango para transferir", "error");
      return;
    }

    // Validar cantidad
    const cantidad = transferirTodo ? stockTotalATransferir : (cantidadTransferir || 0);
    if (cantidad <= 0) {
      showToast("Ingrese una cantidad válida para transferir", "error");
      return;
    }
    if (cantidad > cantidadMaxima) {
      showToast(`La cantidad no puede exceder el stock disponible (${cantidadMaxima} unidades)`, "error");
      return;
    }

    setIsLoading(true);
    
    setTimeout(() => {
      let stockParaDestino: StockEntry[] = [];
      
      if (transferirTodo) {
        // Transferir todo el stock de la tienda origen
        stockParaDestino = organico.stockPorTienda[tiendaOrigen]?.map(s => ({ ...s })) || [];
      } else if (rangoSeleccionado) {
        // Transferir solo un rango con la cantidad especificada
        const stockOrigen = getStockForRange(tiendaOrigen, rangoSeleccionado);
        if (stockOrigen) {
          // Reducir las cantidades según lo especificado
          stockParaDestino = stockOrigen.map(s => {
            const nuevoS = { ...s };
            const totalOriginal = stockOrigen.reduce((sum, item) => {
              return sum + (item.cantidad || 0) + (item.cantidadNegativa || 0) + (item.cantidadCilindro || 0);
            }, 0);
            
            if (totalOriginal > 0) {
              const factor = cantidad / totalOriginal;
              if (s.cantidad !== null) {
                nuevoS.cantidad = Math.round((s.cantidad || 0) * factor);
              }
              if (s.cantidadNegativa !== null) {
                nuevoS.cantidadNegativa = Math.round((s.cantidadNegativa || 0) * factor);
              }
              if (s.cantidadCilindro !== null) {
                nuevoS.cantidadCilindro = Math.round((s.cantidadCilindro || 0) * factor);
              }
            }
            return nuevoS;
          });
        }
      }
      
      // Filtrar entradas con cantidad 0
      stockParaDestino = stockParaDestino.filter(s => 
        (s.cantidad !== null && s.cantidad > 0) ||
        (s.cantidadNegativa !== null && s.cantidadNegativa > 0) ||
        (s.cantidadCilindro !== null && s.cantidadCilindro > 0)
      );
      
      if (stockParaDestino.length === 0) {
        showToast("No hay stock para transferir", "error");
        setIsLoading(false);
        return;
      }
      
      onTransferir(organico, tiendaDestino, stockParaDestino);
      setIsLoading(false);
    }, 500);
  };

  return (
    <Dialog open={true} onOpenChange={(open) => {
      if (!open && !isLoading) {
        onCancelar();
      }
    }}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Transferir Stock</DialogTitle>
          <DialogDescription>
            Transfiere stock del orgánico <span className="font-medium text-foreground">"{organico.nombre}"</span> entre tiendas.
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-4 space-y-4">
          {/* Tienda Origen */}
          <div className="space-y-2">
            <Label>Desde (Origen)</Label>
            <Select value={tiendaOrigen} onValueChange={(value) => {
              setTiendaOrigen(value);
              setRangoSeleccionado("");
              setTiendaDestino("");
              setCantidadTransferir(null);
            }} disabled={isLoading}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar tienda origen" />
              </SelectTrigger>
              <SelectContent>
                {tiendasConStock.map(t => (
                  <SelectItem key={t} value={t}>
                    <span className="flex items-center gap-2">
                      <Store className="w-3.5 h-3.5" />
                      {getTiendaNombre(t)}
                      <span className="text-xs text-muted-foreground">
                        ({organico.stockPorTienda[t]?.reduce((sum, s) => {
                          const cant = s.cantidad || 0;
                          const cantNeg = s.cantidadNegativa || 0;
                          const cantCil = s.cantidadCilindro || 0;
                          return sum + cant + cantNeg + cantCil;
                        }, 0)} uds.)
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {tiendasConStock.length === 0 && (
              <p className="text-xs text-muted-foreground">
                El orgánico no tiene stock en ninguna tienda
              </p>
            )}
          </div>

          {/* Tienda Destino */}
          <div className="space-y-2">
            <Label>Hacia (Destino)</Label>
            <Select value={tiendaDestino} onValueChange={setTiendaDestino} disabled={isLoading || !tiendaOrigen}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar tienda destino" />
              </SelectTrigger>
              <SelectContent>
                {tiendasDestinoDisponibles.map(t => (
                  <SelectItem key={t.id} value={t.id}>
                    <span className="flex items-center gap-2">
                      <Store className="w-3.5 h-3.5" />
                      {t.nombre}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {tiendasDestinoDisponibles.length === 0 && tiendaOrigen && (
              <p className="text-xs text-muted-foreground">
                No hay tiendas disponibles para transferir
              </p>
            )}
          </div>

          {/* Opciones de transferencia */}
          {tiendaOrigen && tiendaDestino && (
            <>
              <div className="space-y-2">
                <Label>¿Qué deseas transferir?</Label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={transferirTodo}
                      onCheckedChange={handleTransferirTodoChange}
                    />
                    <span>Transferir todo el stock ({stockTotalOrigen} uds.)</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={!transferirTodo}
                      onCheckedChange={(checked) => {
                        setTransferirTodo(!checked);
                        if (!checked) setCantidadTransferir(null);
                      }}
                    />
                    <span>Transferir cantidad específica</span>
                  </label>
                </div>
              </div>

              {!transferirTodo && (
                <>
                  <div className="space-y-2">
                    <Label>Seleccionar Rango</Label>
                    <Select value={rangoSeleccionado} onValueChange={(value) => {
                      setRangoSeleccionado(value);
                      setCantidadTransferir(null);
                    }} disabled={isLoading}>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccionar rango" />
                      </SelectTrigger>
                      <SelectContent>
                        {organico.rangos.map(r => {
                          const total = getTotalStockForRange(tiendaOrigen, r.id);
                          const tieneStock = total > 0;
                          return (
                            <SelectItem key={r.id} value={r.id} disabled={!tieneStock}>
                              <span className="flex items-center gap-2">
                                <Package className="w-3.5 h-3.5" />
                                {formatQuarter(r.esferaInicio)} – {formatQuarter(r.esferaFin)}
                                {tieneStock ? (
                                  <span className="text-xs text-green-600">({total} uds.)</span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">(sin stock)</span>
                                )}
                              </span>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  {rangoSeleccionado && (
                    <div className="space-y-2">
                      <Label>Cantidad a transferir</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={1}
                          max={cantidadMaxima}
                          value={cantidadTransferir !== null ? cantidadTransferir : ""}
                          onChange={(e) => handleCantidadChange(e.target.value)}
                          placeholder="Cantidad"
                          className="w-32"
                          disabled={isLoading}
                        />
                        <span className="text-xs text-muted-foreground">
                          (máx. {cantidadMaxima} uds.)
                        </span>
                      </div>
                      {cantidadTransferir !== null && cantidadTransferir > cantidadMaxima && (
                        <p className="text-xs text-red-500">
                          La cantidad no puede exceder el stock disponible ({cantidadMaxima} uds.)
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              {stockTotalATransferir > 0 && (
                <div className="text-xs text-muted-foreground bg-muted/30 p-2 rounded">
                  Stock a transferir: <span className="font-medium">
                    {transferirTodo ? stockTotalATransferir : (cantidadTransferir || 0)} unidades
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter>
          <Button 
            type="button" 
            variant="destructive" 
            onClick={onCancelar}
            disabled={isLoading}
          >
            Cancelar
          </Button>
          <Button 
            type="submit" 
            onClick={handleTransferir}
            disabled={
              isLoading || 
              !tiendaOrigen || 
              !tiendaDestino || 
              (!transferirTodo && (!rangoSeleccionado || !cantidadTransferir || cantidadTransferir <= 0)) ||
              tiendasDestinoDisponibles.length === 0 ||
              (transferirTodo && stockTotalATransferir === 0)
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

export default OrganicoTransferencia;