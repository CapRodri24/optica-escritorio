// src/pages/resumensales.tsx
import React, { useState, useEffect } from "react";
import { AccesoriosLente, TipoLente, getTipoLenteLabel } from "@/api/NuevaVentaApi";
import { Client } from "@/api/ClientesApi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Check, Package, User, Banknote, Smartphone, CreditCard, Trash2, AlertCircle, Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { faltaEnLente } from "./salesproducts";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ResumenSalesProps {
  selectedClient: Client | null;
  tipoLente: TipoLente;
  tieneMedidasLejos: boolean;
  tieneMedidasCerca: boolean;
  lentesPrincipales: any[];
  lentesAdicionales: any[];
  productosAdicionales: any[];
  descuento: string;
  setDescuento: (value: string) => void;
  descuentoNum: number;
  motivoDescuento: string;
  setMotivoDescuento: (value: string) => void;
  subtotal: number;
  total: number;
  metodoPago: "Efectivo" | "QR" | "Mixto" | "";
  setMetodoPago: (value: "Efectivo" | "QR" | "Mixto" | "") => void;
  pagoEfectivo: string;
  setPagoEfectivo: (value: string) => void;
  pagoQR: string;
  setPagoQR: (value: string) => void;
  pagoEfectivoNum: number;
  pagoQRNum: number;
  montoPagado: string;
  setMontoPagado: (value: string) => void;
  montoPagadoNum: number;
  saldo: number;
  handleMontoPagadoChange: (value: string) => void;
  handlePagoEfectivoChange: (value: string) => void;
  handlePagoQRChange: (value: string) => void;
  handleConfirmSave: () => void;
  medidasValidas: boolean;
  materialLejosId: string;
  materialCercaId: string;
  onRemoveProducto: (id: string) => void;
  mostrarLenteLejos: boolean;
  mostrarLenteCerca: boolean;
  accesoriosLejos?: AccesoriosLente;
  accesoriosCerca?: AccesoriosLente;
  // ============================================
  // NUEVA PROP: estado de la caja
  // ============================================
  cajaAbierta?: boolean;
  /** Venta directa a cuenta: el cliente deja una parte y el saldo queda pendiente. */
  pagoACuenta: boolean;
  setPagoACuenta: (v: boolean) => void;
}

// Cache para nombres de materiales y orgánicos
let cachedOrganicNames: { [key: string]: string } = {};
let cachedMaterialNames: { [key: string]: { nombre: string; precio: number } } = {};

// Función para obtener el nombre del orgánico
const getOrganicName = (id: string): string => {
  return cachedOrganicNames[id] || id;
};

// Función para obtener el nombre del material (montura, franela, estuche)
const getMaterialName = (id: string): string => {
  if (!id) return "";
  const found = cachedMaterialNames[id];
  return found ? found.nombre : id;
};

// Función para obtener el precio del material
const getMaterialPrice = (id: string): number => {
  if (!id) return 0;
  const found = cachedMaterialNames[id];
  return found ? found.precio : 0;
};

const ResumenSales: React.FC<ResumenSalesProps> = ({
  selectedClient,
  tipoLente,
  tieneMedidasLejos,
  tieneMedidasCerca,
  lentesPrincipales,
  lentesAdicionales,
  productosAdicionales,
  descuento,
  setDescuento,
  descuentoNum,
  motivoDescuento,
  setMotivoDescuento,
  subtotal,
  total,
  metodoPago,
  setMetodoPago,
  pagoEfectivo,
  setPagoEfectivo,
  pagoQR,
  setPagoQR,
  pagoEfectivoNum,
  pagoQRNum,
  montoPagado,
  setMontoPagado,
  montoPagadoNum,
  saldo,
  handleMontoPagadoChange,
  handlePagoEfectivoChange,
  handlePagoQRChange,
  handleConfirmSave,
  medidasValidas,
  materialLejosId,
  materialCercaId,
  onRemoveProducto,
  mostrarLenteLejos,
  mostrarLenteCerca,
  accesoriosLejos,
  accesoriosCerca,
  cajaAbierta = true,
  pagoACuenta,
  setPagoACuenta,
}) => {
  const [montoPagadoAnterior, setMontoPagadoAnterior] = useState<string>("");
  const [efectivoAnterior, setEfectivoAnterior] = useState<string>("");
  const [qrAnterior, setQrAnterior] = useState<string>("");
  
  useEffect(() => {
    if (metodoPago === "Mixto") {
      // Guardar los valores actuales de efectivo y QR antes de cambiar
      if (pagoEfectivo && pagoEfectivo !== "0") {
        setEfectivoAnterior(pagoEfectivo);
      }
      if (pagoQR && pagoQR !== "0") {
        setQrAnterior(pagoQR);
      }
      
      // Los dos campos empiezan vacíos: al llenar uno, el otro se completa.
      handlePagoEfectivoChange("");
      handlePagoQRChange("");
    } else {
      // Cuando se cambia de Mixto a Efectivo o QR
      if (metodoPago === "Efectivo") {
        // Si hay un valor en efectivo, usarlo como monto pagado
        if (directaCompleta) {
          setPagoEfectivo(montoPagado); // el monto es el total de la venta
        } else if (pagoEfectivoNum > 0) {
          setMontoPagado(pagoEfectivo);
        } else if (montoPagadoNum > 0) {
          // Si no hay efectivo pero hay monto pagado, usar ese
          setPagoEfectivo(montoPagado);
        } else {
          setMontoPagado("");
        }
        setPagoQR("");
        setQrAnterior("");
      } else if (metodoPago === "QR") {
        if (directaCompleta) {
          setPagoQR(montoPagado); // el monto es el total de la venta
        } else if (pagoQRNum > 0) {
          setMontoPagado(pagoQR);
        } else if (montoPagadoNum > 0) {
          setPagoQR(montoPagado);
        } else {
          setMontoPagado("");
        }
        setPagoEfectivo("");
        setEfectivoAnterior("");
      }
    }
  }, [metodoPago]);

  // Función para obtener los items de un lente para el resumen
  const getLenteItems = (lente: any) => {
    const items: { name: string; price: number }[] = [];
    
    // Orgánico (2 lentes) - usar nombre del orgánico
    if (lente.materialId) {
      const nombre = getOrganicName(lente.materialId);
      const precio = lente.precioMaterial || 0;
      items.push({
        name: `Orgánico: ${nombre}`,
        price: precio * 2
      });
    }
    
    // Montura - usar nombre de la montura
    if (lente.frameId) {
      const nombre = getMaterialName(lente.frameId);
      const precio = lente.precioMontura || getMaterialPrice(lente.frameId) || 0;
      items.push({
        name: `Montura: ${nombre}`,
        price: precio
      });
    }
    
    // Franela y estuche se eligen al entregar.
    return items;
  };

  // Construir lista de todos los lentes para el resumen
  const todosLosLentes: any[] = [];

  // Lentes adicionales
  for (const lente of lentesAdicionales) {
    const yaExiste = todosLosLentes.some(existing => existing.id === lente.id);
    if (!yaExiste) {
      todosLosLentes.push({
        ...lente,
        esPrincipal: false,
        label: lente.tipo || "Lente",
        precioTotal: lente.precioTotal || 0
      });
    }
  }

  // También agregar lentes principales si existen (por compatibilidad)
  for (const lente of lentesPrincipales) {
    const yaExiste = todosLosLentes.some(existing => existing.id === lente.id);
    if (!yaExiste && lente.id) {
      todosLosLentes.push({
        ...lente,
        esPrincipal: true,
        label: lente.tipo || "Lente Principal",
        precioTotal: lente.precioTotal || 0
      });
    }
  }

  // Calcular subtotal real (suma de todos los productos)
  // El descuento se muestra solo si se marca "Aplicar descuento".
  const [conDescuento, setConDescuento] = useState(!!descuento && Number(descuento) > 0);
  // Al terminar una venta (sin productos) se vuelve a plegar.
  useEffect(() => { if (subtotal === 0) setConDescuento(false); }, [subtotal]);

  const subtotalReal = todosLosLentes.reduce((sum, lente) => sum + (lente.precioTotal || 0), 0) + 
    productosAdicionales.reduce((sum, p) => sum + (p.precio * (p.cantidad || 1)), 0);

  // USAR el total que viene del padre (ya incluye el descuento)
  const totalReal = total;

  const hayLentesSinMaterial = todosLosLentes.some(l => faltaEnLente(l) === "Material");
  const hayLentesSinMontura = todosLosLentes.some(l => faltaEnLente(l) === "Montura");

  // Venta directa (sin lentes): se entrega en el momento y se paga completa,
  // salvo que se active "Pago a cuenta".
  const soloVentaDirecta = todosLosLentes.length === 0 && productosAdicionales.length > 0;
  const directaCompleta = soloVentaDirecta && !pagoACuenta;
  const faltaClienteACuenta = soloVentaDirecta && pagoACuenta && saldo > 0 && !selectedClient;
  // Al vaciar la venta se vuelve al pago completo.
  useEffect(() => { if (!soloVentaDirecta && pagoACuenta) setPagoACuenta(false); }, [soloVentaDirecta]); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarPagoACuenta = (activar: boolean) => {
    // Al activarlo el monto queda vacío para escribirlo; al quitarlo vuelve al total.
    setMontoPagado("");
    setPagoEfectivo("");
    setPagoQR("");
    setPagoACuenta(activar);
  };

  useEffect(() => {
    if (!directaCompleta) return;
    const completo = totalReal > 0 ? String(Math.round(totalReal * 100) / 100) : "";
    if (montoPagado !== completo) handleMontoPagadoChange(completo);
  }, [directaCompleta, totalReal]); // eslint-disable-line react-hooks/exhaustive-deps


  const isButtonDisabled = () => {
    // ============================================
    // NUEVA VALIDACIÓN: caja cerrada bloquea el botón
    // ============================================
    if (!cajaAbierta) return true;

    if (todosLosLentes.length === 0 && productosAdicionales.length === 0) return true;
    if (hayLentesSinMaterial || hayLentesSinMontura) return true;
    if (faltaClienteACuenta) return true;
    if (descuentoNum > 0 && !motivoDescuento) return true;
    if (!metodoPago) return true;
    if (subtotalReal > 0 && montoPagadoNum === 0) return true;

    if (metodoPago === "Mixto") {
      if (pagoEfectivoNum === 0 || pagoQRNum === 0) return true;
      // Verificar que la suma de efectivo + QR sea igual al monto pagado
      const sumaPagos = pagoEfectivoNum + pagoQRNum;
      if (Math.abs(sumaPagos - montoPagadoNum) > 0.01) return true;
    }

    return false;
  };

  const getButtonErrorMessage = () => {
    // ============================================
    // MENSAJE: caja cerrada
    // ============================================
    if (!cajaAbierta) {
      return "🔒 La caja está cerrada. Debes abrir la caja para registrar una venta.";
    }

    if (hayLentesSinMaterial) {
      return "⚠️ Seleccione el material del orgánico para todos los lentes";
    }
    if (hayLentesSinMontura) {
      return "⚠️ Seleccione la montura en los lentes marcados como Solo montura";
    }
    if (descuentoNum > 0 && !motivoDescuento) {
      return "⚠️ Ingrese el motivo del descuento";
    }
    if (!metodoPago) {
      return "Seleccione un método de pago antes de confirmar la venta";
    }
    if (subtotalReal > 0 && montoPagadoNum === 0) {
      return "⚠️ Ingrese el monto que paga el cliente";
    }
    if (faltaClienteACuenta) {
      return "⚠️ Seleccione el cliente: el saldo queda pendiente a su nombre";
    }
    if (metodoPago === "Mixto") {
      if (pagoEfectivoNum === 0 || pagoQRNum === 0) {
        return "⚠️ Complete ambos campos de pago (Efectivo y QR)";
      }
      const sumaPagos = pagoEfectivoNum + pagoQRNum;
      if (Math.abs(sumaPagos - montoPagadoNum) > 0.01) {
        return `⚠️ La suma de Efectivo (${pagoEfectivoNum}) + QR (${pagoQRNum}) debe ser igual al monto pagado (${montoPagadoNum})`;
      }
    }
    return "";
  };

  // Función para manejar el cambio en el campo de efectivo (modo mixto)
  const handleEfectivoChangeMixto = (value: string) => {
    if (value === "") {
      handlePagoEfectivoChange("");
      handlePagoQRChange("");
      return;
    }
    if (montoPagadoNum === 0) {
      // Si no hay monto pagado, no se puede dividir
      handlePagoEfectivoChange(value);
      return;
    }
    
    const numValue = parseFloat(value) || 0;
    
    // No permitir que el efectivo exceda el monto pagado
    if (numValue > montoPagadoNum) {
      handlePagoEfectivoChange(montoPagadoNum.toString());
      // Calcular automáticamente QR como montoPagado - efectivo
      const resto = montoPagadoNum - montoPagadoNum;
      handlePagoQRChange(resto.toString());
      return;
    }
    
    handlePagoEfectivoChange(value);
    
    // Calcular automáticamente el QR como el resto del monto pagado menos el efectivo
    const resto = montoPagadoNum - numValue;
    if (resto >= 0) {
      handlePagoQRChange(resto.toString());
    } else {
      handlePagoQRChange("0");
    }
  };

  // Función para manejar el cambio en el campo de QR (modo mixto)
  const handleQRChangeMixto = (value: string) => {
    if (value === "") {
      handlePagoEfectivoChange("");
      handlePagoQRChange("");
      return;
    }
    if (montoPagadoNum === 0) {
      // Si no hay monto pagado, no se puede dividir
      handlePagoQRChange(value);
      return;
    }
    
    const numValue = parseFloat(value) || 0;
    
    // No permitir que el QR exceda el monto pagado
    if (numValue > montoPagadoNum) {
      handlePagoQRChange(montoPagadoNum.toString());
      // Calcular automáticamente efectivo como montoPagado - QR
      const resto = montoPagadoNum - montoPagadoNum;
      handlePagoEfectivoChange(resto.toString());
      return;
    }
    
    handlePagoQRChange(value);
    
    // Calcular automáticamente el efectivo como el resto del monto pagado menos el QR
    const resto = montoPagadoNum - numValue;
    if (resto >= 0) {
      handlePagoEfectivoChange(resto.toString());
    } else {
      handlePagoEfectivoChange("0");
    }
  };

  // Exponer funciones para actualizar el caché desde el componente padre
  (window as any).__updateOrganicNames = (names: { [key: string]: string }) => {
    cachedOrganicNames = { ...cachedOrganicNames, ...names };
  };
  
  (window as any).__updateMaterialNames = (names: { [key: string]: { nombre: string; precio: number } }) => {
    cachedMaterialNames = { ...cachedMaterialNames, ...names };
  };

  return (
    <div className="sticky top-6">
      <Card className="border shadow-sm overflow-hidden">
        <CardHeader className="py-3 px-4 bg-gradient-to-r from-primary/5 to-transparent border-b">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary" />
            Resumen y Pago
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Resumen de Venta</h3>

            {/* ============================================
                Aviso visual de caja cerrada
                ============================================ */}
            {!cajaAbierta && (
              <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-start gap-2">
                <Lock className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-red-700 dark:text-red-400">
                  <p className="font-medium">Caja cerrada</p>
                  <p className="text-xs">Debes abrir la caja para poder registrar ventas.</p>
                </div>
              </div>
            )}

            {selectedClient && (
              <div className="bg-primary/5 rounded-lg p-3 border border-primary/10">
                <div className="flex items-center gap-2 mb-1">
                  <User className="w-4 h-4 text-primary" />
                  <span className="text-xs font-medium text-primary">CLIENTE</span>
                </div>
                <p className="font-medium text-sm">
                  {selectedClient.nombre} {selectedClient.apellidos}
                </p>
                <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                  <span>CI: {selectedClient.carnet}</span>
                  {selectedClient.celular && <span>•  {selectedClient.celular}</span>}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">PRODUCTOS</span>
              </div>
              
              <div className="bg-card rounded-lg border border-border divide-y divide-border">
                {todosLosLentes.map((lente, index) => {
                  const items = getLenteItems(lente);
                  const falta = faltaEnLente(lente);
                  
                  return (
                    <div 
                      key={lente.id || `lente-${index}`} 
                      className={`p-3 ${falta ? 'border-l-4 border-l-red-500' : ''}`}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <div>
                          <span className="text-sm font-medium">
                            {lente.label || lente.tipo || "Lente"}
                            {lente.esPrincipal && (
                              <Badge variant="default" className="ml-2 text-[10px]">Principal</Badge>
                            )}
                          </span>
                          {lente.soloMontura && (
                            <Badge variant="secondary" className="ml-2 text-[10px]">Solo montura</Badge>
                          )}
                          {falta && (
                            <Badge variant="destructive" className="ml-2 text-[10px]">
                              <AlertCircle className="w-3 h-3 mr-1" />
                              {falta === "Montura" ? "Montura requerida" : "Material requerido"}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-primary text-sm">
                            Bs. {lente.precioTotal?.toFixed(2) || "0.00"}
                          </span>
                          {!lente.esPrincipal && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive"
                              onClick={() => onRemoveProducto(lente.id)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                      
                      <div className="space-y-0.5">
                        {items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-xs">
                            <span className="text-muted-foreground">{item.name}</span>
                            <span className="font-medium">
                              {item.price === 0 ? "0Bs" : `${item.price}Bs`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {productosAdicionales.map((producto) => (
                  <div key={producto.id} className="p-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-sm font-medium">{producto.nombre}</span>
                        {producto.cantidad && producto.cantidad > 1 && (
                          <span className="text-xs text-muted-foreground ml-2">
                            x{producto.cantidad}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">
                          Bs. {(producto.precio * (producto.cantidad || 1)).toFixed(2)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive"
                          onClick={() => onRemoveProducto(producto.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}

                {todosLosLentes.length === 0 && productosAdicionales.length === 0 && (
                  <div className="p-4 text-center text-muted-foreground">
                    No hay productos seleccionados
                  </div>
                )}
              </div>

              <div className={conDescuento ? "bg-card rounded-lg border border-border p-3 space-y-3" : ""}>
                <button
                  type="button"
                  disabled={subtotalReal === 0}
                  className="text-sm text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
                  onClick={() => {
                    if (conDescuento) { setDescuento(""); setMotivoDescuento(""); }
                    setConDescuento(!conDescuento);
                  }}
                >
                  {conDescuento ? "Quitar descuento" : "+ Aplicar descuento"}
                </button>
                {conDescuento && (
                <>
                <div>
                  <Label className="text-xs flex items-center gap-2 mb-2">
                    <span>Descuento (Bs.)</span>
                  </Label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={descuento}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (subtotalReal > 0) {
                        if (val === "" || /^\d+$/.test(val)) {
                          setDescuento(val);
                        }
                      }
                    }}
                    className="text-right w-full"
                    placeholder={subtotalReal > 0 ? "0" : "Total 0, no aplica descuento"}
                    disabled={subtotalReal === 0}
                  />
                </div>
                {descuentoNum > 0 && (
                  <div>
                    <Label className="text-xs flex items-center gap-2 mb-2">
                      <span className="text-red-600 font-bold">*</span> Motivo del descuento <span className="text-red-600 text-xs">(obligatorio)</span>
                    </Label>
                    <Input
                      type="text"
                      value={motivoDescuento}
                      onChange={(e) => setMotivoDescuento(e.target.value)}
                      placeholder="Ej: Promoción, cliente frecuente..."
                      className={`text-sm w-full ${descuentoNum > 0 && !motivoDescuento ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                    />
                    {descuentoNum > 0 && !motivoDescuento && (
                      <p className="text-xs text-red-500 mt-1">El motivo del descuento es obligatorio</p>
                    )}
                  </div>
                )}
                </>
                )}
              </div>

              <div className="bg-primary/5 rounded-lg p-4 border border-primary/10">
                <div className="flex justify-between items-center">
                  <span className="font-medium">Subtotal:</span>
                  <span>Bs. {subtotalReal.toFixed(2)}</span>
                </div>
                {descuentoNum > 0 && (
                  <div className="flex justify-between items-center text-sm text-green-600 mt-1">
                    <span>Descuento:</span>
                    <span>- Bs. {descuentoNum.toFixed(2)}</span>
                  </div>
                )}
                <Separator className="my-2" />
                <div className="flex justify-between items-center text-lg font-bold">
                  <span>TOTAL A PAGAR</span>
                  <span className="text-primary text-2xl">Bs. {totalReal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {soloVentaDirecta && (
              <label className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 cursor-pointer">
                <span>
                  <span className="block text-sm font-medium">Pago a cuenta</span>
                  <span className="block text-xs text-muted-foreground">El cliente deja una parte y debe el resto.</span>
                </span>
                <Switch checked={pagoACuenta} onCheckedChange={cambiarPagoACuenta} aria-label="Pago a cuenta" />
              </label>
            )}

            {directaCompleta ? (
              <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm dark:border-green-800 dark:bg-green-950/20">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-medium"><Check className="h-4 w-4 text-green-600" /> Pago completo</span>
                  <span className="font-semibold text-green-700">Bs. {totalReal.toFixed(2)}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Venta directa: se cobra y se entrega ahora, no queda pendiente.</p>
              </div>
            ) : (
            <div className="space-y-3">
              <div className="bg-blue-50 dark:bg-blue-950/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                <Label className="text-sm font-medium flex items-center gap-2 mb-3">
                  <Banknote className="w-4 h-4 text-blue-600" />
                  <span>¿Cuánto paga el cliente?</span>
                  <span className="text-red-600 font-bold text-sm">*</span>
                </Label>
                <div className="relative">
                  <Input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={montoPagado}
                    onChange={(e) => {
                      const value = e.target.value;
                      // Permitir solo números
                      if (value === "" || /^\d+$/.test(value)) {
                        const numValue = parseFloat(value) || 0;
                        // No permitir que el monto pagado exceda el total
                        if (numValue <= totalReal || value === "") {
                          handleMontoPagadoChange(value);
                          // Si estamos en modo mixto y el monto pagado cambia, ajustar QR/efectivo
                          if (metodoPago === "Mixto") {
                            const currentEfectivo = parseFloat(pagoEfectivo) || 0;
                            const currentQR = parseFloat(pagoQR) || 0;
                            const totalPagos = currentEfectivo + currentQR;
                            
                            // Si la suma de pagos excede el nuevo monto pagado, ajustar
                            if (totalPagos > numValue && numValue > 0) {
                              // Mantener el efectivo y ajustar QR
                              if (currentEfectivo <= numValue) {
                                const resto = numValue - currentEfectivo;
                                handlePagoQRChange(resto.toString());
                              } else {
                                // Si el efectivo excede, ajustar efectivo y poner QR en 0
                                handlePagoEfectivoChange(numValue.toString());
                                handlePagoQRChange("0");
                              }
                            } else if (numValue === 0) {
                              handlePagoEfectivoChange("");
                              handlePagoQRChange("");
                            }
                          }
                        }
                      }
                    }}
                    className={`text-right text-lg h-12 pr-12 ${subtotalReal > 0 && montoPagadoNum === 0 ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                    placeholder="0"
                    disabled={totalReal === 0}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                    Bs.
                  </span>
                </div>
                {subtotalReal > 0 && montoPagadoNum === 0 && (
                  <p className="text-xs text-red-500 mt-2">El monto pagado es obligatorio</p>
                )}
                
                {faltaClienteACuenta && (
                  <p className="text-xs text-red-500 mt-2">Seleccione el cliente: el saldo queda pendiente a su nombre</p>
                )}

                {montoPagadoNum > 0 && (
                  <div className="mt-3 space-y-2">
                    <div className="flex justify-between items-center text-sm">
                      <span>Monto pagado:</span>
                      <span className="font-semibold text-green-600">Bs. {montoPagadoNum.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span>Saldo pendiente:</span>
                      <span className={`font-semibold ${saldo > 0 ? "text-yellow-600" : "text-green-600"}`}>
                        Bs. {saldo.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">MÉTODO DE PAGO</span>
              </div>
              
              <RadioGroup
                value={metodoPago}
                onValueChange={(v) => setMetodoPago(v as "Efectivo" | "QR" | "Mixto")}
                className="grid grid-cols-3 gap-2"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="Efectivo" id="efectivo" />
                  <Label htmlFor="efectivo" className="flex items-center gap-1 text-sm cursor-pointer">
                    <Banknote className="w-4 h-4" /> Efectivo
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="QR" id="qr" />
                  <Label htmlFor="qr" className="flex items-center gap-1 text-sm cursor-pointer">
                    <Smartphone className="w-4 h-4" /> QR
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="Mixto" id="mixto" />
                  <Label htmlFor="mixto" className="flex items-center gap-1 text-sm cursor-pointer">
                    <CreditCard className="w-4 h-4" /> Mixto
                  </Label>
                </div>
                </RadioGroup>
                {!metodoPago && (
                  <p className="text-xs text-red-500 mt-1">Seleccione un método de pago para continuar</p>
                )}

              {metodoPago === "Mixto" && (
                <div className="bg-card rounded-lg border border-border p-3 space-y-3">
                  <div className="text-xs text-muted-foreground mb-2">
                    Divida el monto pagado de <strong>Bs. {montoPagadoNum.toFixed(2)}</strong> entre efectivo y QR
                    <span className="text-red-600 ml-1">*</span>
                  </div>
                  <div>
                    <Label className="text-xs mb-2 block">
                      <span className="text-red-600 font-bold">*</span> Efectivo (Bs.)
                    </Label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={pagoEfectivo}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (montoPagadoNum > 0) {
                          if (val === "" || /^\d+$/.test(val)) {
                            handleEfectivoChangeMixto(val);
                          }
                        }
                      }}
                      className={`text-right w-full ${metodoPago === "Mixto" && (pagoEfectivoNum === 0 || (pagoEfectivoNum + pagoQRNum) !== montoPagadoNum) ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                      placeholder={montoPagadoNum > 0 ? "0" : "Ingrese primero el monto pagado"}
                      disabled={montoPagadoNum === 0}
                    />
                    {pagoEfectivoNum > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Restante para QR: Bs. {(montoPagadoNum - pagoEfectivoNum).toFixed(2)}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label className="text-xs mb-2 block">
                      <span className="text-red-600 font-bold">*</span> QR (Bs.)
                    </Label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={pagoQR}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (montoPagadoNum > 0) {
                          if (val === "" || /^\d+$/.test(val)) {
                            handleQRChangeMixto(val);
                          }
                        }
                      }}
                      className={`text-right w-full ${metodoPago === "Mixto" && (pagoQRNum === 0 || (pagoEfectivoNum + pagoQRNum) !== montoPagadoNum) ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                      placeholder={montoPagadoNum > 0 ? "0" : "Ingrese primero el monto pagado"}
                      disabled={montoPagadoNum === 0}
                    />
                    {pagoQRNum > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Restante para Efectivo: Bs. {(montoPagadoNum - pagoQRNum).toFixed(2)}
                      </p>
                    )}
                  </div>
                  <div className="flex justify-between text-sm pt-2 border-t">
                    <span>Total pagado:</span>
                    <span className={`font-bold ${(pagoEfectivoNum + pagoQRNum) > montoPagadoNum ? 'text-red-600' : (pagoEfectivoNum + pagoQRNum) === montoPagadoNum ? 'text-green-600' : 'text-yellow-600'}`}>
                      Bs. {(pagoEfectivoNum + pagoQRNum).toFixed(2)}
                    </span>
                  </div>
                  {metodoPago === "Mixto" && (pagoEfectivoNum === 0 || pagoQRNum === 0 || (pagoEfectivoNum + pagoQRNum) !== montoPagadoNum) && (
                    <p className="text-xs text-red-500 mt-1">Ambos campos son obligatorios y deben sumar el monto pagado</p>
                  )}
                </div>
              )}
            </div>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    onClick={handleConfirmSave}
                    className="w-full mt-3 h-12 text-base gap-2"
                    disabled={isButtonDisabled()}
                  >
                    {!cajaAbierta ? (
                      <>
                        <Lock className="w-5 h-5" />
                        Caja Cerrada
                      </>
                    ) : (
                      <>
                        <Check className="w-5 h-5" />
                        Confirmar Venta
                      </>
                    )}
                  </Button>
                </TooltipTrigger>
                {isButtonDisabled() && (
                  <TooltipContent side="bottom" className="max-w-xs">
                    <p className="text-xs">{getButtonErrorMessage() || "Complete todos los campos requeridos"}</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ResumenSales;