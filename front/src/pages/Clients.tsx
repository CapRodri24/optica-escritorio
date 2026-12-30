// src/pages/Clients.tsx
import { enlaceWhatsApp, numeroLocal } from "@/lib/telefono";
import { mensajeCliente, ponerCliente, useCrearClienteSinDuplicados } from "@/components/ClientesSimilares";
import { useState, useEffect, useMemo } from "react";
import {
  Users, Plus, Search, Edit, Trash2, CheckCircle2, XCircle, Loader2,
  Phone, User, IdCard, Calendar, Tag, Ruler, Package, ChevronDown, ChevronUp,
  CalendarDays, ShoppingBag, FileText, Printer, Download, ChevronLeft, ChevronRight,
  MapPin, History, Eye, Glasses, Store,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import ClientForm, { ClientFormData } from "./ClientForm";
import { Separator } from "@/components/ui/separator";
import { EyeMeasurement } from "@/api/NuevaVentaApi";
import { PdfMedidas } from "./PdfMedidas";
import { EditarMedida } from "@/components/EditarMedida";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import {
  getClients,
  searchClients,
  createClient,
  updateClient,
  deleteClient,
  getClientMeasurements,
  getClientMeasurementsHistory,
  getClientOrdersHistory,
  getClientTypes,
  getClientZones,
  Client,
  ClientType,
  ClientZone,
  MedidaGuardada,
  PedidoCliente,
} from "@/api/ClientesApi";
import { cn } from "@/lib/utils";

/** Atajo para escribirle al cliente por WhatsApp (solo si el número es un celular). */
const BotonWhatsApp = ({ celular, nombre }: { celular?: string; nombre?: string }) => {
  const url = enlaceWhatsApp(celular, nombre ? `Hola ${nombre}` : undefined);
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title="Enviar mensaje por WhatsApp"
      aria-label="Enviar mensaje por WhatsApp"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#25D366] hover:bg-[#25D366]/10"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.2z" />
      </svg>
    </a>
  );
};// ✅ Cambiado a 50


const ITEMS_PER_PAGE = 50;

const MONTHS = [
  { value: "01", label: "Enero" },
  { value: "02", label: "Febrero" },
  { value: "03", label: "Marzo" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Mayo" },
  { value: "06", label: "Junio" },
  { value: "07", label: "Julio" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Septiembre" },
  { value: "10", label: "Octubre" },
  { value: "11", label: "Noviembre" },
  { value: "12", label: "Diciembre" },
];

const formatDate = (dateStr: string): string => {
  if (!dateStr) return "-";
  try {
    const date = parseISO(dateStr);
    if (isNaN(date.getTime())) return "-";
    return format(date, "dd/MM/yyyy", { locale: es });
  } catch {
    return "-";
  }
};

const formatDateTime = (dateStr: string | null | undefined): string => {
  if (!dateStr) return "Sin fecha";
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return "Sin fecha";
    return format(date, "dd MMM yyyy, HH:mm", { locale: es });
  } catch {
    return "Sin fecha";
  }
};

const getMonthFromDate = (dateStr: string): string => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  return String(date.getMonth() + 1).padStart(2, "0");
};

const getClientTypeColor = (type: string): string => {
  switch (type) {
    case "Premium":
      return "bg-purple-100 text-purple-800 border-purple-300";
    case "VIP":
      return "bg-amber-100 text-amber-800 border-amber-300";
    case "Frecuente":
      return "bg-green-100 text-green-800 border-green-300";
    case "Nuevo":
      return "bg-blue-100 text-blue-800 border-blue-300";
    default:
      return "bg-gray-100 text-gray-800 border-gray-300";
  }
};

const getZoneColor = (zone: string): string => {
  const colors = [
    "bg-indigo-100 text-indigo-800 border-indigo-300",
    "bg-pink-100 text-pink-800 border-pink-300",
    "bg-cyan-100 text-cyan-800 border-cyan-300",
    "bg-emerald-100 text-emerald-800 border-emerald-300",
    "bg-orange-100 text-orange-800 border-orange-300",
  ];
  const index = zone.length % colors.length;
  return colors[index];
};

// ============================================
// HELPERS DE BÚSQUEDA ESTRICTA
// ============================================

const normalizeText = (s: string): string =>
  (s || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // quita acentos
    .trim();

const normalizeDigits = (s: string): string =>
  (s || "").toString().replace(/\D/g, "");

/**
 * Búsqueda estricta de cliente:
 * - Si el término es numérico (carnet o celular): comparar por PREFIJO o IGUALDAD
 *   de carnet/celular (no substring en el medio).
 * - Si es texto: exigir que TODAS las palabras del término aparezcan como
 *   PREFIJO de alguna palabra del nombre completo.
 */
const matchClient = (client: Client, term: string): boolean => {
  const rawTerm = term.trim();
  if (!rawTerm) return true;

  const isNumericTerm = /^[\d\s+()-]+$/.test(rawTerm);

  if (isNumericTerm) {
    const termDigits = normalizeDigits(rawTerm);
    if (!termDigits) return true;

    const carnetDigits = normalizeDigits(client.carnet || "");
    const celularDigits = normalizeDigits(client.celular || "");
    const celularLocal = numeroLocal(client.celular);

    // Coincide si alguno empieza con el término o es exactamente igual
    return (
      carnetDigits === termDigits ||
      celularDigits === termDigits ||
      carnetDigits.startsWith(termDigits) ||
      celularDigits.startsWith(termDigits) ||
      celularLocal.startsWith(termDigits)
    );
  }

  // Búsqueda por texto: todas las palabras del término deben aparecer
  // como PREFIJO de alguna palabra del nombre completo
  const words = normalizeText(rawTerm).split(/\s+/).filter(Boolean);
  const fullName = normalizeText(
    `${client.nombre || ""} ${client.apellidos || ""}`
  );
  const nameWords = fullName.split(/\s+/).filter(Boolean);

  return words.every((w) => nameWords.some((nw) => nw.startsWith(w)));
};

// ============================================
// MEDIDAS DIALOG (con historial + PDF)
// ============================================

const MedidasDialog = ({
  open,
  onOpenChange,
  client,
  measurements,
  onEditada,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: any;
  measurements: any;
  /** Tras corregir una medida: vuelve a cargar la actual. */
  onEditada: () => Promise<void>;
}) => {
  const [editando, setEditando] = useState<MedidaGuardada | null>(null);
  const [historial, setHistorial] = useState<MedidaGuardada[]>([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);
  const [showHistorial, setShowHistorial] = useState(false);

  useEffect(() => {
    if (open && client?.id) {
      setLoadingHistorial(true);
      getClientMeasurementsHistory(client.id)
        .then((data) => setHistorial(data))
        .catch((err) => console.error("Error cargando historial:", err))
        .finally(() => setLoadingHistorial(false));
    } else {
      setHistorial([]);
      setShowHistorial(false);
      setEditando(null);
    }
  }, [open, client?.id]);

  const alGuardarEdicion = async () => {
    // La medida ya se guardó: un fallo al refrescar no debe parecer un error al guardar.
    await Promise.all([
      onEditada(),
      getClientMeasurementsHistory(client.id).then(setHistorial),
    ]).catch((err) => console.error("Error actualizando medidas:", err));
    setEditando(null);
  };

  const handlePrint = () => {
    if (!measurements) return;
    const fechaActual = format(new Date(), "dd/MM/yyyy", { locale: es });
    PdfMedidas.imprimir({
      nombreCompleto: `${client.nombre} ${client.apellidos}`,
      carnet: client.carnet || "",
      celular: client.celular || "",
      medidas: measurements,
      fecha: fechaActual,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("max-h-[90vh] overflow-y-auto", editando ? "sm:max-w-4xl" : "sm:max-w-2xl")}
        // Editando, un clic afuera no debe perder lo escrito.
        onInteractOutside={(e) => { if (editando) e.preventDefault(); }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ruler className="h-5 w-5 text-primary" />
            {editando ? `Editar medida del ${formatDateTime(editando.fecha)}` : "Medidas Oftálmicas"}
          </DialogTitle>
          <DialogDescription>
            {client && (
              <span>
                Cliente: <strong>{client.nombre} {client.apellidos}</strong>
                {client.carnet && <span className="ml-2 text-muted-foreground">| Carnet: {client.carnet}</span>}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        {editando ? (
          <EditarMedida
            key={editando.id}
            clientId={client.id}
            medida={editando}
            onCancelar={() => setEditando(null)}
            onGuardada={alGuardarEdicion}
          />
        ) : (
        <>
        {measurements ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Eye className="w-4 h-4 text-primary" />
                Medida actual
              </h4>
              {measurements.fecha && (
                <Badge variant="outline" className="text-[10px]">
                  <Calendar className="w-3 h-3 mr-1" />
                  {formatDateTime(measurements.fecha)}
                </Badge>
              )}
            </div>

            {(measurements.lejosDerecho || measurements.lejosIzquierdo) && (
              <div className="bg-muted/20 rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-blue-600">LEJOS</p>
                <div className="grid grid-cols-4 gap-1 text-xs">
                  <div className="font-medium text-muted-foreground">OJO</div>
                  <div className="font-medium text-muted-foreground">ESFERA</div>
                  <div className="font-medium text-muted-foreground">CIL.</div>
                  <div className="font-medium text-muted-foreground">EJE</div>
                  <div className="font-medium">OD</div>
                  <div>{measurements.lejosDerecho?.esfera || "—"}</div>
                  <div>{measurements.lejosDerecho?.cilindro || "—"}</div>
                  <div>{measurements.lejosDerecho?.eje || "—"}</div>
                  <div className="font-medium">OI</div>
                  <div>{measurements.lejosIzquierdo?.esfera || "—"}</div>
                  <div>{measurements.lejosIzquierdo?.cilindro || "—"}</div>
                  <div>{measurements.lejosIzquierdo?.eje || "—"}</div>
                </div>
              </div>
            )}

            {(measurements.cercaDerecho || measurements.cercaIzquierdo) && (
              <div className="bg-muted/20 rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-green-600">CERCA</p>
                <div className="grid grid-cols-4 gap-1 text-xs">
                  <div className="font-medium text-muted-foreground">OJO</div>
                  <div className="font-medium text-muted-foreground">ESFERA</div>
                  <div className="font-medium text-muted-foreground">CIL.</div>
                  <div className="font-medium text-muted-foreground">EJE</div>
                  <div className="font-medium">OD</div>
                  <div>{measurements.cercaDerecho?.esfera || "—"}</div>
                  <div>{measurements.cercaDerecho?.cilindro || "—"}</div>
                  <div>{measurements.cercaDerecho?.eje || "—"}</div>
                  <div className="font-medium">OI</div>
                  <div>{measurements.cercaIzquierdo?.esfera || "—"}</div>
                  <div>{measurements.cercaIzquierdo?.cilindro || "—"}</div>
                  <div>{measurements.cercaIzquierdo?.eje || "—"}</div>
                </div>
              </div>
            )}

            {(measurements.dip || measurements.add) && (
              <div className="flex gap-4 text-xs bg-muted/20 rounded-lg p-3">
                {measurements.dip && (
                  <div>
                    <span className="text-muted-foreground">DIP:</span>
                    <span className="ml-1 font-medium">{measurements.dip} mm</span>
                  </div>
                )}
                {measurements.add && (
                  <div>
                    <span className="text-muted-foreground">ADD:</span>
                    <span className="ml-1 font-medium">{measurements.add}</span>
                  </div>
                )}
              </div>
            )}

            {measurements.nota && (
              <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-lg p-3">
                <p className="text-xs font-medium text-amber-800 dark:text-amber-400 mb-1 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  Nota
                </p>
                <p className="text-xs italic text-amber-900 dark:text-amber-300">{measurements.nota}</p>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button className="flex-1" onClick={() => setEditando(measurements)}>
                <Edit className="h-4 w-4 mr-2" />
                Editar medida
              </Button>
              <Button variant="outline" className="flex-1" onClick={handlePrint}>
                <Printer className="h-4 w-4 mr-2" />
                Imprimir
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Ruler className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
            <p>Este cliente no tiene medidas registradas</p>
          </div>
        )}

        <Separator className="my-2" />

        <div>
          <button
            onClick={() => setShowHistorial(!showHistorial)}
            className="w-full flex items-center justify-between text-sm font-semibold py-2 hover:text-primary transition-colors"
          >
            <span className="flex items-center gap-2">
              <History className="w-4 h-4" />
              Historial de medidas ({historial.length})
            </span>
            {showHistorial ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showHistorial && (
            <div className="space-y-3 mt-2">
              {loadingHistorial ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              ) : historial.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">
                  No hay medidas en el historial
                </p>
              ) : (
                historial.map((m, idx) => (
                  <Card key={m.id} className="border shadow-sm">
                    <CardContent className="p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge variant={idx === 0 ? "default" : "outline"} className="text-[10px]">
                          {idx === 0 ? "Más reciente" : `#${historial.length - idx}`}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDateTime(m.fecha)}
                          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs gap-1 text-primary" onClick={() => setEditando(m)}>
                            <Edit className="w-3 h-3" /> Editar
                          </Button>
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded p-2">
                          <p className="font-semibold text-blue-600 dark:text-blue-400 text-[10px]">LEJOS OD</p>
                          <p className="font-mono">
                            {m.lejosDerecho.esfera || "-"} / {m.lejosDerecho.cilindro || "-"} / {m.lejosDerecho.eje || "-"}
                          </p>
                        </div>
                        <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded p-2">
                          <p className="font-semibold text-blue-600 dark:text-blue-400 text-[10px]">LEJOS OI</p>
                          <p className="font-mono">
                            {m.lejosIzquierdo.esfera || "-"} / {m.lejosIzquierdo.cilindro || "-"} / {m.lejosIzquierdo.eje || "-"}
                          </p>
                        </div>
                        <div className="bg-green-50/50 dark:bg-green-950/20 rounded p-2">
                          <p className="font-semibold text-green-600 dark:text-green-400 text-[10px]">CERCA OD</p>
                          <p className="font-mono">
                            {m.cercaDerecho.esfera || "-"} / {m.cercaDerecho.cilindro || "-"} / {m.cercaDerecho.eje || "-"}
                          </p>
                        </div>
                        <div className="bg-green-50/50 dark:bg-green-950/20 rounded p-2">
                          <p className="font-semibold text-green-600 dark:text-green-400 text-[10px]">CERCA OI</p>
                          <p className="font-mono">
                            {m.cercaIzquierdo.esfera || "-"} / {m.cercaIzquierdo.cilindro || "-"} / {m.cercaIzquierdo.eje || "-"}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-between text-[10px] text-muted-foreground pt-1 border-t">
                        <span>DIP: <span className="font-mono text-foreground">{m.dip || "-"}</span></span>
                        <span>ADD: <span className="font-mono text-foreground">{m.add || "-"}</span></span>
                      </div>

                      {m.nota && (
                        <div className="pt-1 border-t">
                          <p className="text-[10px] text-muted-foreground">Nota:</p>
                          <p className="text-[11px] italic">{m.nota}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </div>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
};

// ============================================
// PEDIDOS DIALOG
// ============================================

const PedidosDialog = ({
  open,
  onOpenChange,
  client,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: any;
}) => {
  const [pedidos, setPedidos] = useState<PedidoCliente[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && client?.id) {
      setLoading(true);
      getClientOrdersHistory(client.id)
        .then((data) => setPedidos(data))
        .catch((err) => console.error("Error cargando pedidos:", err))
        .finally(() => setLoading(false));
    } else {
      setPedidos([]);
    }
  }, [open, client?.id]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-primary" />
            Historial de Pedidos
          </DialogTitle>
          <DialogDescription>
            {client && (
              <span>
                Cliente: <strong>{client.nombre} {client.apellidos}</strong>
                {client.carnet && <span className="ml-2 text-muted-foreground">| Carnet: {client.carnet}</span>}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : pedidos.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <ShoppingBag className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
            <p>Este cliente no tiene pedidos registrados</p>
          </div>
        ) : (
          <div className="space-y-4">
            {pedidos.map((p) => (
              <Card key={p.id} className="border shadow-sm">
                <CardHeader className="py-2 px-3 bg-gradient-to-r from-primary/5 to-transparent border-b">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {p.codigo}
                      </Badge>
                      {p.tiendaNombre && (
                        <Badge variant="secondary" className="text-[10px] gap-1">
                          <Store className="w-3 h-3" />
                          {p.tiendaNombre}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <CalendarDays className="w-3 h-3" />
                        {formatDateTime(p.fecha)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          p.estadoPago === "Completo"
                            ? "default"
                            : p.estadoPago === "Parcial"
                            ? "secondary"
                            : "outline"
                        }
                        className="text-[10px]"
                      >
                        {p.estadoPago}
                      </Badge>
                      <span className="text-sm font-bold text-primary">Bs. {p.total.toFixed(2)}</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-3 space-y-3">
                  {p.lentes.length > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-2 flex items-center gap-1">
                        <Glasses className="w-3 h-3" />
                        Lentes
                      </p>
                      <div className="space-y-2">
                        {p.lentes.map((l) => (
                          <div key={l.id} className="bg-muted/30 rounded p-2 text-xs space-y-1">
                            <div className="flex justify-between items-center">
                              <span className="font-semibold text-primary">Tipo: {l.tipo}</span>
                              <span className="font-mono font-semibold">Bs. {l.total.toFixed(2)}</span>
                            </div>
                            <div className="grid grid-cols-1 gap-0.5 text-muted-foreground">
                              {l.materialNombre && (
                                <p>
                                  <span className="font-medium">Orgánico:</span> {l.materialNombre}
                                </p>
                              )}
                              {l.frameNombre && (
                                <p>
                                  <span className="font-medium">Montura:</span> {l.frameNombre}
                                </p>
                              )}
                              {l.franelaNombre && (
                                <p>
                                  <span className="font-medium">Franela:</span> {l.franelaNombre}
                                </p>
                              )}
                              {l.estucheNombre && (
                                <p>
                                  <span className="font-medium">Estuche:</span> {l.estucheNombre}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {p.productos.length > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-2 flex items-center gap-1">
                        <Package className="w-3 h-3" />
                        Productos adicionales
                      </p>
                      <div className="space-y-1">
                        {p.productos.map((prod) => (
                          <div
                            key={prod.id}
                            className="flex justify-between items-center bg-muted/30 rounded p-2 text-xs"
                          >
                            <span>
                              {prod.nombre}
                              {prod.cantidad > 1 && (
                                <span className="text-muted-foreground"> x{prod.cantidad}</span>
                              )}
                            </span>
                            <span className="font-mono font-semibold">Bs. {prod.total.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t text-[10px] text-muted-foreground space-y-0.5">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span className="font-mono">Bs. {p.subtotal.toFixed(2)}</span>
                    </div>
                    {p.descuento > 0 && (
                      <div className="flex justify-between">
                        <span>Descuento{p.motivoDescuento ? ` (${p.motivoDescuento})` : ""}:</span>
                        <span className="font-mono text-red-600">- Bs. {p.descuento.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Pagado:</span>
                      <span className="font-mono">Bs. {p.montoPagado.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-foreground">
                      <span>Saldo:</span>
                      <span className="font-mono">
                        Bs. {(p.total - p.montoPagado).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

// ============================================
// PÁGINA PRINCIPAL
// ============================================

export default function ClientsPage() {
  const { user } = useAuth();
  const isStoreAdmin = user?.role === "Administrador";
  const similares = useCrearClienteSinDuplicados();

  const [clients, setClients] = useState<Client[]>([]);
  const [clientTypes, setClientTypes] = useState<ClientType[]>([]);
  const [clientZones, setClientZones] = useState<ClientZone[]>([]);
  const [search, setSearch] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedZone, setSelectedZone] = useState<string>("all");
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isEditClientOpen, setIsEditClientOpen] = useState(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [isMedidasOpen, setIsMedidasOpen] = useState(false);
  const [isPedidosOpen, setIsPedidosOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [selectedClientMedidas, setSelectedClientMedidas] = useState<any>(null);
  const [selectedClientPedidos, setSelectedClientPedidos] = useState<Client | null>(null);
  const [isPopStateHandling, setIsPopStateHandling] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editClient, setEditClient] = useState<ClientFormData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  const [pageInput, setPageInput] = useState("");

  const [toast, setToast] = useState<{
    show: boolean;
    message: string;
    type: "success" | "error" | "cancel";
  }>({
    show: false,
    message: "",
    type: "success",
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [clientsData, typesData, zonesData] = await Promise.all([
          getClients(),
          getClientTypes(),
          getClientZones(),
        ]);
        setClients(clientsData);
        setClientTypes(typesData || []);
        setClientZones(zonesData || []);
        setCurrentPage(1);
      } catch (error) {
        console.error("Error loading clients:", error);
        showToast("Error al cargar los datos", "error");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // ✅ FILTRADO ESTRICTO + DEDUPLICADO
  const filteredClients = useMemo(() => {
    // 1. Deduplicar por id (por si el backend trae repetidos)
    const uniqueMap = new Map<string, Client>();
    for (const c of clients) {
      if (!uniqueMap.has(c.id)) {
        uniqueMap.set(c.id, c);
      }
    }
    let filtered = Array.from(uniqueMap.values());

    // 2. Filtro por texto (estricto: prefijo de palabra, o igualdad de carnet/celular)
    if (search && search.trim()) {
      filtered = filtered.filter((c) => matchClient(c, search));
    }

    // 3. Filtro por mes de cumpleaños
    if (selectedMonth && selectedMonth !== "all") {
      filtered = filtered.filter((c) => getMonthFromDate(c.fecha_nacimiento) === selectedMonth);
    }

    // 4. Filtro por tipo
    if (selectedType && selectedType !== "all") {
      filtered = filtered.filter((c) =>
        selectedType === "__cliente" ? !c.tipo_cliente : c.tipo_cliente === selectedType
      );
    }

    // 5. Filtro por zona
    if (selectedZone && selectedZone !== "all") {
      filtered = filtered.filter((c) => c.zona_cliente === selectedZone);
    }

    // 6. Ordenar por nombre/apellido para que sea estable
    filtered.sort((a, b) => {
      const na = `${a.nombre || ""} ${a.apellidos || ""}`.toLowerCase();
      const nb = `${b.nombre || ""} ${b.apellidos || ""}`.toLowerCase();
      return na.localeCompare(nb);
    });

    return filtered;
  }, [clients, search, selectedMonth, selectedType, selectedZone]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedMonth, selectedType, selectedZone]);

  const paginatedClients = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredClients.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredClients, currentPage]);

  const totalPages = Math.ceil(filteredClients.length / ITEMS_PER_PAGE);

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page);
  };
  const goToPreviousPage = () => currentPage > 1 && goToPage(currentPage - 1);
  const goToNextPage = () => currentPage < totalPages && goToPage(currentPage + 1);

  const handleJumpToPage = () => {
    const parsed = parseInt(pageInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= totalPages) {
      setCurrentPage(parsed);
      setPageInput("");
    } else {
      showToast(`Ingresa un número entre 1 y ${totalPages}`, "error");
    }
  };

  const uniqueZones = useMemo(() => {
    const zones = new Set<string>();
    clients.forEach((c) => c.zona_cliente && zones.add(c.zona_cliente));
    return Array.from(zones).sort();
  }, [clients]);

  useEffect(() => {
    setSelectedMonth("all");
    setSelectedType("all");
    setSelectedZone("all");
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setIsPopStateHandling(true);
      if (isNewClientOpen) { setIsNewClientOpen(false); showToast("Registro de cliente cancelado", "cancel"); }
      if (isEditClientOpen) { setIsEditClientOpen(false); setEditClient(null); showToast("Edición de cliente cancelada", "cancel"); }
      if (isConfirmDeleteOpen) { setIsConfirmDeleteOpen(false); setSelectedClient(null); showToast("Eliminación cancelada", "cancel"); }
      if (isMedidasOpen) { setIsMedidasOpen(false); setSelectedClientMedidas(null); showToast("Ventana de medidas cerrada", "cancel"); }
      if (isPedidosOpen) { setIsPedidosOpen(false); setSelectedClientPedidos(null); showToast("Ventana de pedidos cerrada", "cancel"); }
      setTimeout(() => setIsPopStateHandling(false), 100);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isNewClientOpen, isEditClientOpen, isConfirmDeleteOpen, isMedidasOpen, isPedidosOpen]);

  const showToast = (message: string, type: "success" | "error" | "cancel") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3000);
  };

  const openDialog = (setter: (value: boolean) => void, value: boolean) => {
    if (value) window.history.pushState({ dialog: true }, "");
    setter(value);
  };

  const handleCreateClient = async (data: ClientFormData) => {
    setIsCreating(true);
    try {
      const fullPhone = `${data.countryCode} ${data.celular}`;
      const clientData = {
        nombre: data.nombre.trim(),
        apellidos: data.apellidos.trim(),
        carnet: data.carnet.trim(),
        celular: fullPhone,
        fecha_nacimiento: data.fechaNacimiento || null,
        tipoClienteId: data.tipoClienteId || null,
        zonaClienteId: data.zonaClienteId || null,
      };
      const r = await similares.guardar(clientData);
      if (!r) return;
      setClients((prev) => ponerCliente(prev, r.cliente));
      showToast(mensajeCliente(r), "success");
      setIsNewClientOpen(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Error al crear cliente", "error");
    } finally {
      setIsCreating(false);
    }
  };

  const handleUpdateClient = async (data: ClientFormData) => {
    if (!editClient || !selectedClient) return;
    setIsUpdating(true);
    try {
      const fullPhone = `${data.countryCode} ${data.celular}`;
      const updatedData = {
        nombre: data.nombre.trim(),
        apellidos: data.apellidos.trim(),
        carnet: data.carnet.trim(),
        celular: fullPhone,
        fecha_nacimiento: data.fechaNacimiento || null,
        tipoClienteId: data.tipoClienteId || null,
        zonaClienteId: data.zonaClienteId || null,
      };
      const updatedClient = await updateClient(selectedClient.id, updatedData);
      setClients((prev) => prev.map((c) => (c.id === updatedClient.id ? updatedClient : c)));
      showToast(`Cliente actualizado: ${updatedClient.nombre} ${updatedClient.apellidos}`, "success");
      setIsEditClientOpen(false);
      setEditClient(null);
      setSelectedClient(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Error al actualizar cliente", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteClient = async () => {
    if (!selectedClient) return;
    setIsDeleting(true);
    try {
      await deleteClient(selectedClient.id);
      setClients((prev) => prev.filter((c) => c.id !== selectedClient.id));
      showToast(`Cliente eliminado: ${selectedClient.nombre} ${selectedClient.apellidos}`, "error");
      setIsConfirmDeleteOpen(false);
      setSelectedClient(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Error al eliminar cliente", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEdit = (client: Client) => {
    const phoneParts = client.celular?.split(" ") || [];
    const countryCode = phoneParts[0] || "+591";
    const phoneNumber = phoneParts.slice(1).join(" ") || "";
    const formData: ClientFormData = {
      nombre: client.nombre || "",
      apellidos: client.apellidos || "",
      carnet: client.carnet || "",
      countryCode: countryCode,
      celular: phoneNumber,
      fechaNacimiento: client.fecha_nacimiento || "",
      tipoCliente: client.tipo_cliente || "",
      tipoClienteId: client.tipo_cliente_id || null,
      zonaCliente: client.zona_cliente || "",
      zonaClienteId: client.zona_cliente_id || null,
    };
    setEditClient(formData);
    setSelectedClient(client);
    openDialog(setIsEditClientOpen, true);
  };

  const confirmDelete = (client: Client) => {
    setSelectedClient(client);
    openDialog(setIsConfirmDeleteOpen, true);
  };

  const handleEditCancel = () => {
    setIsEditClientOpen(false);
    setEditClient(null);
    setSelectedClient(null);
    if (!isPopStateHandling) showToast("Edición de cliente cancelada", "cancel");
  };

  const handleViewMedidas = async (client: Client) => {
    try {
      const measurements = await getClientMeasurements(client.id);
      setSelectedClientMedidas({ client, measurements: measurements || null });
      openDialog(setIsMedidasOpen, true);
    } catch (error) {
      showToast("Error al cargar las medidas del cliente", "error");
    }
  };

  const handleMedidasClose = () => {
    setIsMedidasOpen(false);
    setSelectedClientMedidas(null);
    if (!isPopStateHandling) showToast("Ventana de medidas cerrada", "cancel");
  };

  const handleViewPedidos = (client: Client) => {
    setSelectedClientPedidos(client);
    openDialog(setIsPedidosOpen, true);
  };

  const handlePedidosClose = () => {
    setIsPedidosOpen(false);
    setSelectedClientPedidos(null);
    if (!isPopStateHandling) showToast("Ventana de pedidos cerrada", "cancel");
  };

  const clearMonthFilter = () => setSelectedMonth("all");
  const clearTypeFilter = () => setSelectedType("all");
  const clearZoneFilter = () => setSelectedZone("all");

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Cargando clientes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {toast.show && (
        <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top-2">
          <div
            className={`rounded-lg shadow-lg p-4 flex items-center gap-3 ${
              toast.type === "success"
                ? "bg-green-500"
                : toast.type === "cancel"
                ? "bg-stone-200 text-stone-800"
                : "bg-red-500"
            } text-white`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : toast.type === "cancel" ? (
              <XCircle className="h-5 w-5 text-stone-600" />
            ) : (
              <XCircle className="h-5 w-5" />
            )}
            <p className={toast.type === "cancel" ? "text-stone-800" : "text-white"}>{toast.message}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Clientes</h1>
          <p className="text-muted-foreground text-sm md:text-base">Gestión de clientes</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {isStoreAdmin && (
            <Button
              variant="default"
              className="shrink-0 bg-green-500 hover:bg-green-600"
              onClick={() => openDialog(setIsNewClientOpen, true)}
              disabled={isCreating || isUpdating || isDeleting}
            >
              <Plus className="h-4 w-4 mr-2" />
              Nuevo Cliente
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="pt-4 md:pt-6">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre, carnet, celular..."
                className="pl-10 w-full"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <Select value={selectedType} onValueChange={setSelectedType}>
                  <SelectTrigger className="w-[140px] md:w-[180px]">
                    <SelectValue placeholder="Tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los tipos</SelectItem>
                    <SelectItem value="__cliente">CLIENTE</SelectItem>
                    {clientTypes.map((type) => (
                      <SelectItem key={type.id} value={type.nombre}>
                        {type.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedType !== "all" && (
                <Button variant="ghost" size="sm" onClick={clearTypeFilter} className="h-10 px-2">
                  <XCircle className="h-4 w-4" />
                </Button>
              )}

              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <Select value={selectedZone} onValueChange={setSelectedZone}>
                  <SelectTrigger className="w-[140px] md:w-[180px]">
                    <SelectValue placeholder="Zona" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas las zonas</SelectItem>
                    {uniqueZones.map((zone) => (
                      <SelectItem key={zone} value={zone}>
                        {zone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedZone !== "all" && (
                <Button variant="ghost" size="sm" onClick={clearZoneFilter} className="h-10 px-2">
                  <XCircle className="h-4 w-4" />
                </Button>
              )}

              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="w-[140px] md:w-[180px]">
                    <SelectValue placeholder="Cumpleaños" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los meses</SelectItem>
                    {MONTHS.map((month) => (
                      <SelectItem key={month.value} value={month.value}>
                        {month.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedMonth !== "all" && (
                <Button variant="ghost" size="sm" onClick={clearMonthFilter} className="h-10 px-2">
                  <XCircle className="h-4 w-4" />
                </Button>
              )}

              <Badge variant="secondary" className="h-10 flex items-center">
                {filteredClients.length} clientes
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Mobile Cards */}
      <div className="grid gap-3 md:hidden">
        {paginatedClients.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              No hay clientes para mostrar
            </CardContent>
          </Card>
        ) : (
          paginatedClients.map((c) => (
            <Card key={c.id}>
              <CardContent className="pt-4">
                <div className="flex justify-between items-start mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate">
                      {c.nombre} {c.apellidos}
                    </p>
                    <div className="flex items-center gap-1 mt-1">
                      <IdCard className="h-3 w-3 text-muted-foreground" />
                      <p className="text-xs text-muted-foreground truncate">{c.carnet}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className={cn("shrink-0 ml-2", getClientTypeColor(c.tipo_cliente || ""))}>
                    {c.tipo_cliente || "CLIENTE"}
                  </Badge>
                </div>

                <div className="space-y-1 mt-2 text-xs">
                  <div className="flex items-center gap-1">
                    <Phone className="h-3 w-3 text-muted-foreground" />
                    <span className="text-muted-foreground">{c.celular}</span>
                    <BotonWhatsApp celular={c.celular} nombre={c.nombre} />
                  </div>
                  {c.zona_cliente && (
                    <div className="flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-muted-foreground" />
                      <Badge variant="outline" className={cn("text-xs", getZoneColor(c.zona_cliente))}>
                        {c.zona_cliente}
                      </Badge>
                    </div>
                  )}
                  <p className="text-muted-foreground">Nacimiento: {formatDate(c.fecha_nacimiento)}</p>
                </div>

                <div className="grid grid-cols-3 gap-1 mt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1"
                    onClick={() => handleViewMedidas(c)}
                  >
                    <Ruler className="h-3 w-3" />
                    Medidas
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1"
                    onClick={() => handleViewPedidos(c)}
                  >
                    <ShoppingBag className="h-3 w-3" />
                    Pedidos
                  </Button>

                  {isStoreAdmin && (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleEdit(c)}
                        disabled={isUpdating || isDeleting}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 hover:bg-red-100 hover:text-red-600"
                        onClick={() => confirmDelete(c)}
                        disabled={isDeleting}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block">
        <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2 flex-wrap">
            Lista de Clientes
            {selectedMonth !== "all" && (
              <Badge variant="secondary">
                Cumpleañeros de {MONTHS.find((m) => m.value === selectedMonth)?.label}
              </Badge>
            )}
            {selectedType !== "all" && (
              <Badge variant="secondary" className="bg-purple-100 text-purple-800">
                {selectedType}
              </Badge>
            )}
            {selectedZone !== "all" && (
              <Badge variant="secondary" className="bg-indigo-100 text-indigo-800">
                <MapPin className="h-3 w-3 mr-1" />
                {selectedZone}
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              Mostrando {paginatedClients.length > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0} -{" "}
              {Math.min(currentPage * ITEMS_PER_PAGE, filteredClients.length)} de {filteredClients.length}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-2 font-medium text-sm">Nombres</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Apellidos</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Carnet</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Celular</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Tipo</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Zona</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Fecha Nac.</th>
                  <th className="text-center py-3 px-2 font-medium text-sm">Medidas</th>
                  <th className="text-center py-3 px-2 font-medium text-sm">Pedidos</th>
                  {isStoreAdmin && <th className="text-right py-3 px-2 font-medium text-sm">Editar</th>}
                </tr>
              </thead>
              <tbody>
                {paginatedClients.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isStoreAdmin ? 10 : 9}
                      className="py-8 text-center text-muted-foreground"
                    >
                      No hay clientes para mostrar
                    </td>
                  </tr>
                ) : (
                  paginatedClients.map((c) => (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="py-3 px-2 font-medium">{c.nombre}</td>
                      <td className="py-3 px-2">{c.apellidos}</td>
                      <td className="py-3 px-2">{c.carnet}</td>
                      <td className="py-3 px-2">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          {c.celular}
                          <BotonWhatsApp celular={c.celular} nombre={c.nombre} />
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        <Badge variant="outline" className={getClientTypeColor(c.tipo_cliente || "")}>
                          {c.tipo_cliente || "CLIENTE"}
                        </Badge>
                      </td>
                      <td className="py-3 px-2">
                        {c.zona_cliente ? (
                          <Badge variant="outline" className={getZoneColor(c.zona_cliente)}>
                            <MapPin className="h-3 w-3 mr-1" />
                            {c.zona_cliente}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-sm text-muted-foreground">
                        {formatDate(c.fecha_nacimiento)}
                      </td>

                      <td className="py-3 px-2 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs gap-1"
                          onClick={() => handleViewMedidas(c)}
                          title="Ver medidas"
                        >
                          <Ruler className="h-3 w-3" />
                          Ver
                        </Button>
                      </td>

                      <td className="py-3 px-2 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs gap-1"
                          onClick={() => handleViewPedidos(c)}
                          title="Ver pedidos"
                        >
                          <ShoppingBag className="h-3 w-3" />
                          Ver
                        </Button>
                      </td>

                      {isStoreAdmin && (
                        <td className="py-3 px-2 text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(c)}
                              disabled={isUpdating || isDeleting}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => confirmDelete(c)}
                              className="hover:bg-red-100 hover:text-red-600"
                              disabled={isDeleting}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between flex-wrap gap-4 pt-4 border-t mt-4">
              <div className="flex items-center gap-2 flex-wrap">
                <Button variant="outline" size="sm" onClick={goToPreviousPage} disabled={currentPage === 1} className="h-8">
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNumber;
                    if (totalPages <= 5) pageNumber = i + 1;
                    else if (currentPage <= 3) pageNumber = i + 1;
                    else if (currentPage >= totalPages - 2) pageNumber = totalPages - 4 + i;
                    else pageNumber = currentPage - 2 + i;
                    return (
                      <Button
                        key={pageNumber}
                        variant={currentPage === pageNumber ? "default" : "outline"}
                        size="sm"
                        onClick={() => goToPage(pageNumber)}
                        className={cn("h-8 w-8", currentPage === pageNumber && "pointer-events-none")}
                      >
                        {pageNumber}
                      </Button>
                    );
                  })}
                </div>
                <Button variant="outline" size="sm" onClick={goToNextPage} disabled={currentPage === totalPages} className="h-8">
                  Siguiente
                  <ChevronRight className="w-4 h-4" />
                </Button>

                <div className="flex items-center gap-2 ml-2">
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    Ir a:
                  </span>
                  <Input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleJumpToPage();
                      } else if (e.key === "Escape") {
                        setPageInput("");
                      }
                    }}
                    placeholder={String(currentPage)}
                    className="h-8 w-16 text-sm text-center"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleJumpToPage}
                    disabled={!pageInput}
                    className="h-8 px-2 text-xs"
                  >
                    Ir
                  </Button>
                </div>
              </div>

              <span className="text-xs text-muted-foreground">
                Página {currentPage} de {totalPages}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {similares.dialogo}
      <ClientForm
        open={isNewClientOpen}
        onOpenChange={(open) => {
          if (!open && !isCreating) {
            setIsNewClientOpen(false);
            if (!isPopStateHandling) showToast("Registro de cliente cancelado", "cancel");
          }
          setIsNewClientOpen(open);
        }}
        onSave={handleCreateClient}
        onCancel={() => {
          setIsNewClientOpen(false);
          if (!isPopStateHandling) showToast("Registro de cliente cancelado", "cancel");
        }}
        isSubmitting={isCreating}
      />

      <ClientForm
        open={isEditClientOpen}
        onOpenChange={(open) => {
          if (!open && !isUpdating) handleEditCancel();
          setIsEditClientOpen(open);
        }}
        onSave={handleUpdateClient}
        onCancel={handleEditCancel}
        initialData={editClient}
        isSubmitting={isUpdating}
        title="Editar Cliente"
        description="Modifica los datos del cliente"
      />

      <MedidasDialog
        open={isMedidasOpen}
        onOpenChange={(open) => {
          if (!open) handleMedidasClose();
          setIsMedidasOpen(open);
        }}
        client={selectedClientMedidas?.client}
        measurements={selectedClientMedidas?.measurements}
        onEditada={async () => {
          const cliente = selectedClientMedidas?.client;
          showToast("Medida actualizada", "success");
          const measurements = await getClientMeasurements(cliente.id);
          setSelectedClientMedidas({ client: cliente, measurements: measurements || null });
        }}
      />

      <PedidosDialog
        open={isPedidosOpen}
        onOpenChange={(open) => {
          if (!open) handlePedidosClose();
          setIsPedidosOpen(open);
        }}
        client={selectedClientPedidos}
      />

      <Dialog
        open={isConfirmDeleteOpen}
        onOpenChange={(open) => {
          if (!open) {
            setIsConfirmDeleteOpen(false);
            setSelectedClient(null);
            if (!isPopStateHandling) showToast("Eliminación cancelada", "cancel");
          }
          setIsConfirmDeleteOpen(open);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirmar Eliminación</DialogTitle>
            <DialogDescription>¿Estás seguro de que deseas eliminar este cliente?</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Esta acción no se puede deshacer. El cliente será eliminado permanentemente.
            </p>
            {selectedClient && (
              <p className="text-sm font-medium mt-2">
                {selectedClient.nombre} {selectedClient.apellidos}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsConfirmDeleteOpen(false);
                setSelectedClient(null);
                if (!isPopStateHandling) showToast("Eliminación cancelada", "cancel");
              }}
              className="bg-stone-200 text-stone-800 hover:bg-stone-300 border-0"
              disabled={isDeleting}
            >
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDeleteClient} disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Eliminando...
                </>
              ) : (
                "Eliminar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}