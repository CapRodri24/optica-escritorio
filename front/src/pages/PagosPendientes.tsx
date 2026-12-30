// src/views/PagosPendientes.tsx
import { MenuAcciones } from "@/components/MenuAcciones";
import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { DollarSign, Search, Eye, CheckCircle2, Store, Calendar, RefreshCw, Printer, Receipt, Package, ChevronDown, ChevronUp, FileText, X, Lock } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  useEntregasConSaldo,
  useEntregasCompletas,
  registrarPago, 
  refreshEntregasState,
  type Entrega, 
  type EstadoPago, 
  type DateFilterParams
} from "@/api/PagosPendientesApi";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format, parse } from "date-fns";
import { es } from "date-fns/locale";
import { descargar, imprimir, pdfOrdenCliente, ticketDesdePedido, prepararLogo } from "@/lib/tickets";
import { cn } from "@/lib/utils";
import { getLogo } from "@/api/ConfiguracionApi";

// ============================================
// IMPORTAR EL API DE CAJA (ya existente y probado)
// ============================================
import { getCashBox } from "@/api/CajaApi";

type DateFilterType = "all" | "today" | "yesterday" | "thisWeek" | "lastWeek" | "thisMonth" | "lastMonth" | "specific" | "range";

export default function PagosPendientes() {
  const conSaldo = useEntregasConSaldo();
  const completos = useEntregasCompletas();
  
  const { user } = useAuth();
  const { selectedTienda, tiendaNombre, tiendas, hasMultipleStores } = useStore();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const ventaFocus = searchParams.get("venta");

  const [filtroEstado, setFiltroEstado] = useState<string>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [selectedEntrega, setSelectedEntrega] = useState<Entrega | null>(null);
  const [showDetalle, setShowDetalle] = useState(false);
  const [showPago, setShowPago] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const guardandoRef = useRef(false);
  const [pagoMonto, setPagoMonto] = useState("");
  const [pagoMetodo, setPagoMetodo] = useState<"QR" | "Efectivo" | "Mixto">("Efectivo");
  const [pagoMixtoQR, setPagoMixtoQR] = useState("");
  const [pagoMixtoEfectivo, setPagoMixtoEfectivo] = useState("");
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [manualDateFilter, setManualDateFilter] = useState(false);
  const [appliedDate, setAppliedDate] = useState<DateFilterParams>({ dateFilterType: "today" });
  const requestRef = useRef(0);
  const [dateFilterType, setDateFilterType] = useState<DateFilterType>("today");
  const [specificDate, setSpecificDate] = useState<Date>();
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [showCompletos, setShowCompletos] = useState(false);

  // ============================================
  // ESTADO DE CAJA
  // ============================================
  const [cajaAbierta, setCajaAbierta] = useState<boolean>(true);
  const [cargandoEstadoCaja, setCargandoEstadoCaja] = useState<boolean>(false);

  const adminStoreIds = user?.tiendaIds ?? (user?.tiendaId ? [user.tiendaId] : []);
  const showStoreSelector = user?.role === "Administrador" && adminStoreIds.length > 1;

  const getDateFilterParams = (): DateFilterParams => {
    if (!manualDateFilter && (busqueda.trim() || ventaFocus)) return { dateFilterType: "all" };
    return { ...appliedDate, includeHistoricalPending: true };
  };

  const getFilterDescription = () => {
    if (!manualDateFilter && (busqueda.trim() || ventaFocus)) return "Búsqueda en todas las fechas";
    if (!manualDateFilter) return "Hoy + todos los saldos pendientes";
    switch (appliedDate.dateFilterType) {
      case "today": return "Solo hoy";
      case "yesterday": return "Ayer";
      case "thisWeek": return "Esta semana";
      case "lastWeek": return "Semana pasada";
      case "thisMonth": return "Este mes";
      case "lastMonth": return "Mes pasado";
      case "specific": return appliedDate.specificDate ? format(appliedDate.specificDate, "dd/MM/yyyy") : "Fecha específica";
      case "range": return `${format(appliedDate.startDate!, "dd/MM/yyyy")} – ${format(appliedDate.endDate!, "dd/MM/yyyy")}`;
      default: return "Todas las fechas";
    }
  };

  // ============================================
  // CONSULTAR ESTADO DE CAJA AL CARGAR / CAMBIAR TIENDA
  // ============================================
  useEffect(() => {
    let cancelado = false;
    const cargarEstadoCaja = async () => {
      if (!selectedTienda || selectedTienda === "todas" || selectedTienda === "") {
        return;
      }
      setCargandoEstadoCaja(true);
      try {
        const caja = await getCashBox(selectedTienda);
        if (!cancelado) {
          setCajaAbierta(caja.estado === "abierta");
        }
      } catch (error) {
        console.error("Error consultando estado de caja:", error);
        if (!cancelado) {
          // Por seguridad, si no se puede determinar → cerrada
          setCajaAbierta(false);
        }
      } finally {
        if (!cancelado) {
          setCargandoEstadoCaja(false);
        }
      }
    };
    cargarEstadoCaja();
    return () => {
      cancelado = true;
    };
  }, [selectedTienda]);

  const globalSearch = !manualDateFilter && Boolean(busqueda.trim() || ventaFocus);
  useEffect(() => {
    const request = ++requestRef.current;
    const load = async () => {
      setLoading(true);
      try {
        await refreshEntregasState(selectedTienda === "todas" ? undefined : selectedTienda, getDateFilterParams());
      } catch {
        if (request === requestRef.current) toast({ title: "Error", description: "No se pudieron cargar los pagos", variant: "destructive" });
      } finally {
        if (request === requestRef.current) { setLoading(false); setInitialLoaded(true); }
      }
    };
    void load();
    return () => { requestRef.current++; };
  }, [selectedTienda, appliedDate, manualDateFilter, globalSearch]);

  const filteredConSaldo = conSaldo
    .filter((e) => {
      if (ventaFocus) return e.ventaId === ventaFocus;
      if (filtroEstado !== "todos" && e.estadoPago !== filtroEstado) return false;
      
      if (busqueda.trim()) {
        const q = busqueda.trim().toLowerCase();
        if (!e.clientName.toLowerCase().includes(q) && !e.id.toLowerCase().includes(q) && !e.ventaId?.toLowerCase().includes(q)) return false;
      }
      
      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.fechaVentaRaw || a.fechaVenta).getTime();
      const dateB = new Date(b.fechaVentaRaw || b.fechaVenta).getTime();
      return sortDirection === "desc" ? dateB - dateA : dateA - dateB;
    });

  const filteredCompletos = completos
    .filter((e) => {
      if (ventaFocus) return e.ventaId === ventaFocus;
      if (filtroEstado !== "todos" && e.estadoPago !== filtroEstado) return false;
      
      if (busqueda.trim()) {
        const q = busqueda.trim().toLowerCase();
        if (!e.clientName.toLowerCase().includes(q) && !e.id.toLowerCase().includes(q) && !e.ventaId?.toLowerCase().includes(q)) return false;
      }
      
      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.fechaVentaRaw || a.fechaVenta).getTime();
      const dateB = new Date(b.fechaVentaRaw || b.fechaVenta).getTime();
      return sortDirection === "desc" ? dateB - dateA : dateA - dateB;
    });

  const openPago = (e: Entrega) => {
    if (e.estadoPago === "Completo") {
      toast({ title: "Pago completo", description: "Este pedido no tiene saldo pendiente" });
      return;
    }
    // ============================================
    // VALIDACIÓN: caja cerrada
    // ============================================
    if (!cajaAbierta) {
      toast({
        title: "Caja cerrada",
        description: "Debes abrir la caja para poder registrar un pago",
        variant: "destructive",
      });
      return;
    }
    setSelectedEntrega(e);
    setPagoMonto("");
    setPagoMetodo("Efectivo");
    setPagoMixtoQR("");
    setPagoMixtoEfectivo("");
    setShowPago(true);
  };

  const handleRegistrarPago = async () => {
    if (!selectedEntrega) return;

    // ============================================
    // VALIDACIÓN: caja cerrada (defensa en profundidad)
    // ============================================
    if (!cajaAbierta) {
      toast({
        title: "Caja cerrada",
        description: "Debes abrir la caja para poder registrar un pago",
        variant: "destructive",
      });
      return;
    }

    if (guardandoRef.current) return;

    const saldo = Math.round((selectedEntrega.total - selectedEntrega.montoPagado) * 100) / 100;

    let montoTotal = 0;
    let detalleMixto: { qr: number; efectivo: number } | undefined;

    if (pagoMetodo === "Mixto") {
      const qr = parseFloat(pagoMixtoQR) || 0;
      const ef = parseFloat(pagoMixtoEfectivo) || 0;
      montoTotal = Math.round((qr + ef) * 100) / 100;
      if (qr <= 0 || ef <= 0) {
        toast({ title: "Monto inválido", description: "En pago mixto, QR y efectivo deben ser mayores a 0", variant: "destructive" });
        return;
      }
      detalleMixto = { qr, efectivo: ef };
    } else {
      montoTotal = parseFloat(pagoMonto) || 0;
    }

    if (montoTotal <= 0) {
      toast({ title: "Monto inválido", description: "Ingresa un monto mayor a 0", variant: "destructive" });
      return;
    }
    if (montoTotal > saldo) {
      toast({ title: "Monto excede el saldo", description: `El saldo pendiente es Bs ${saldo.toFixed(2)}`, variant: "destructive" });
      return;
    }

    guardandoRef.current = true;
    setGuardando(true);
    try {
      const pagada = await registrarPago(
        selectedEntrega.id,
        {
          monto: montoTotal,
          metodo: pagoMetodo,
          detalleMixto,
        },
        user?.name ?? "Usuario"
      );

      toast({ title: "Pago registrado", description: `Bs ${montoTotal.toFixed(2)} - ${pagoMetodo}` });
      setShowPago(false);
      setSelectedEntrega(null);

      // Comprobante con lo pagado y el saldo actualizados (en celular se descarga).
      void handlePrintAction(pagada);

      const tiendaId = selectedTienda === "todas" ? undefined : selectedTienda;
      // El pago ya se guardó: un fallo al refrescar no debe parecer un pago fallido.
      await refreshEntregasState(tiendaId, getDateFilterParams()).catch(() => undefined);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error?.message || "No se pudo registrar el pago",
        variant: "destructive",
      });
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const tiendaId = selectedTienda === "todas" ? undefined : selectedTienda;
      const dateParams = getDateFilterParams();
      await refreshEntregasState(tiendaId, dateParams);
      toast({
        title: "Datos actualizados",
        description: "La lista de pagos ha sido actualizada",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudieron actualizar los datos",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const applyDateFilter = () => {
    if (dateFilterType === "specific" && !specificDate) return;
    if (dateFilterType === "range" && (!startDate || !endDate || startDate > endDate)) return;
    setAppliedDate({ dateFilterType, specificDate, startDate, endDate });
    setManualDateFilter(true);
    setShowDateFilter(false);
  };

  const clearFilters = () => {
    setDateFilterType("today");
    setSpecificDate(undefined);
    setStartDate(undefined);
    setEndDate(undefined);
    setAppliedDate({ dateFilterType: "today" });
    setManualDateFilter(false);
    setFiltroEstado("todos");
    setBusqueda("");
    setShowCompletos(false);
    setShowDateFilter(false);
    if (ventaFocus) setSearchParams(prev => { const next = new URLSearchParams(prev); next.delete("venta"); return next; });
  };

  const badgePago = (estado: EstadoPago) => {
    const map = { Pendiente: "bg-red-100 text-red-800", Parcial: "bg-orange-100 text-orange-800", Completo: "bg-green-100 text-green-800" };
    return <Badge className={`${map[estado]} border-0`}>{estado}</Badge>;
  };

  const toggleSort = () => {
    setSortDirection(prev => prev === "desc" ? "asc" : "desc");
  };

  const stats = {
    conSaldo: conSaldo.length,
    completos: completos.length,
    saldoTotal: conSaldo.reduce((sum, e) => sum + (e.total - e.montoPagado), 0),
    filtradosConSaldo: filteredConSaldo.length,
    filtradosCompletos: filteredCompletos.length,
  };

  const openDetalle = (e: Entrega) => {
    setSelectedEntrega(e);
    setShowDetalle(true);
  };

  useEffect(() => {
    if (ventaFocus) {
      setBusqueda(ventaFocus);
      setShowCompletos(true);
    }
  }, [ventaFocus]);

  const mostrarColumnaTienda = showStoreSelector && selectedTienda === "todas";

  // ============================================
  // HELPER: FORMATO ISO PARA FECHAS DE IMPRESIÓN
  // ============================================

  const getFechaISO = (entrega: Entrega): string => {
    // 1. Si ya viene un raw ISO, usarlo
    if (entrega.fechaVentaRaw) {
      const d = new Date(entrega.fechaVentaRaw);
      if (!isNaN(d.getTime())) return d.toISOString();
    }
    
    // 2. Intentar parsear el string formateado (dd/MM/yyyy o similar)
    if (entrega.fechaVenta) {
      try {
        // Intentar con formato común
        const parsed = parse(entrega.fechaVenta, "dd/MM/yyyy HH:mm", new Date());
        if (!isNaN(parsed.getTime())) return parsed.toISOString();
        
        const parsed2 = parse(entrega.fechaVenta, "dd/MM/yyyy", new Date());
        if (!isNaN(parsed2.getTime())) return parsed2.toISOString();
        
        // Fallback a Date directo
        const d = new Date(entrega.fechaVenta);
        if (!isNaN(d.getTime())) return d.toISOString();
      } catch (e) {
        // ignorar
      }
    }
    
    // 3. Fallback: fecha actual
    return new Date().toISOString();
  };

  // ============================================
  // HANDLE GENERAR PDF - USANDO API EXISTENTE
  // ============================================

  /** Orden del cliente con lo pagado, saldo y CANCELADO. En celular se descarga. */
  const imprimirOrden = async (entrega: Entrega, descargarPdf: boolean) => {
    try {
      const logo = entrega.tiendaId ? await getLogo(entrega.tiendaId) : null;
      const ticket = ticketDesdePedido(entrega, logo);
      await prepararLogo(ticket.tiendaLogo);
      const doc = pdfOrdenCliente(ticket);
      if (descargarPdf) descargar(doc, `orden-${ticket.codigo}`);
      else await imprimir(doc);
    } catch (error) {
      console.error("Error al imprimir:", error);
      toast({ title: "Error", description: "No se pudo imprimir el comprobante", variant: "destructive" });
    }
  };

  const handleGenerarPDF = (entrega: Entrega) => imprimirOrden(entrega, true);
  const handleImprimir = (entrega: Entrega) => imprimirOrden(entrega, false);

  // ============================================
  // HANDLE ACCIÓN DE IMPRESIÓN/PDF
  // ============================================

  const handlePrintAction = async (entrega: Entrega) => {
    if (isMobile) {
      await handleGenerarPDF(entrega);
    } else {
      await handleImprimir(entrega);
    }
  };

  // Renderizar tarjeta mobile
  const renderPagoCard = (e: Entrega, esCompleto: boolean = false) => {
    const saldo = e.total - e.montoPagado;
    return (
      <Card key={e.id}>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-mono">{e.ventaId || "Sin venta"}</p>
              <p className="font-medium text-sm">{e.clientName}</p>
              <p className="text-xs text-muted-foreground">{e.fechaVenta}</p>
            </div>
            {badgePago(e.estadoPago)}
          </div>
          <div className="text-xs text-muted-foreground">
            Registrado por: <span className="text-foreground font-medium">{e.registradoPor}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div><p className="text-muted-foreground">Total</p><p className="font-semibold">Bs {e.total}</p></div>
            <div><p className="text-muted-foreground">Pagado</p><p className="text-green-600 font-semibold">Bs {e.montoPagado}</p></div>
            <div><p className="text-muted-foreground">Saldo</p><p className={cn("font-semibold", esCompleto ? "text-green-600" : "text-red-600")}>Bs {saldo}</p></div>
          </div>
          {mostrarColumnaTienda && e.tiendaNombre && (
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <Store className="w-3 h-3" />
              <span>{e.tiendaNombre}</span>
            </div>
          )}
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => openDetalle(e)}>
              <Eye className="w-3 h-3 mr-1" /> Historial
            </Button>
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => handlePrintAction(e)}>
              {isMobile ? (
                <><FileText className="w-3 h-3 mr-1" /> PDF</>
              ) : (
                <><Printer className="w-3 h-3 mr-1" /> Imprimir</>
              )}
            </Button>
            {!esCompleto && (
              <Button
                size="sm"
                className="flex-1 text-xs"
                onClick={() => openPago(e)}
                disabled={!cajaAbierta}
                title={!cajaAbierta ? "Caja cerrada: no se pueden registrar pagos" : undefined}
              >
                {!cajaAbierta ? <Lock className="w-3 h-3 mr-1" /> : <DollarSign className="w-3 h-3 mr-1" />}
                {!cajaAbierta ? "Caja cerrada" : "Pagar"}
              </Button>
            )}
          </div>
          {e.ventaId && (
            <div className="flex gap-2 pt-1">
              <Button size="sm" variant="ghost" className="flex-1 text-xs" onClick={() => navigate(`/historial?venta=${e.ventaId}`)}>
                <Receipt className="w-3 h-3 mr-1" /> Venta {e.ventaId}
              </Button>
              <Button size="sm" variant="ghost" className="flex-1 text-xs" onClick={() => navigate(`/entregas?venta=${e.ventaId}`)}>
                <Package className="w-3 h-3 mr-1" /> Entrega
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  if (!initialLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Cargando pagos pendientes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl md:text-2xl font-bold text-foreground">Pagos Pendientes</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={loading}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </Button>
      </div>

      {/* ============================================
          Aviso visual de caja cerrada
          ============================================ */}
      {!cajaAbierta && (
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-start gap-2">
          <Lock className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-red-700 dark:text-red-400">
            <p className="font-medium">Caja cerrada</p>
            <p className="text-xs">
              Debes abrir la caja para poder registrar pagos. Puedes consultar y ver los historiales, pero no registrar nuevos pagos.
            </p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center"><DollarSign className="w-5 h-5 text-red-700" /></div>
          <div><p className="text-xs text-muted-foreground">Con saldo</p><p className="text-lg font-bold">{stats.conSaldo}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center"><CheckCircle2 className="w-5 h-5 text-green-700" /></div>
          <div><p className="text-xs text-muted-foreground">Completos</p><p className="text-lg font-bold">{stats.completos}</p></div>
        </CardContent></Card>
        <Card className="col-span-2 md:col-span-1"><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center"><DollarSign className="w-5 h-5 text-amber-700" /></div>
          <div><p className="text-xs text-muted-foreground">Saldo total</p><p className="text-lg font-bold">Bs {stats.saldoTotal.toFixed(2)}</p></div>
        </CardContent></Card>
      </div>

      {/* Filtros de pagos */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto] gap-3 items-end">
            <div className="space-y-1">
              <Label htmlFor="buscar-pagos">Buscar</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input id="buscar-pagos" placeholder="Cliente o código de venta" value={busqueda} onChange={e => setBusqueda(e.target.value)} className="pl-9" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Fecha de venta</Label>
              <Popover open={showDateFilter} onOpenChange={open => {
                if (open) {
                  setDateFilterType(appliedDate.dateFilterType);
                  setSpecificDate(appliedDate.specificDate ?? undefined);
                  setStartDate(appliedDate.startDate ?? undefined);
                  setEndDate(appliedDate.endDate ?? undefined);
                }
                setShowDateFilter(open);
              }}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start"><Calendar className="w-4 h-4 mr-2" />{manualDateFilter ? getFilterDescription() : "Hoy"}<ChevronDown className="w-4 h-4 ml-auto" /></Button>
                </PopoverTrigger>
                <PopoverContent className="w-[290px] max-w-[90vw] space-y-3" align="start">
                  <Label>Periodo de venta</Label>
                  <Select value={dateFilterType} onValueChange={v => setDateFilterType(v as DateFilterType)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="today">Solo hoy</SelectItem>
                      <SelectItem value="yesterday">Ayer</SelectItem>
                      <SelectItem value="thisWeek">Esta semana</SelectItem>
                      <SelectItem value="lastWeek">Semana pasada</SelectItem>
                      <SelectItem value="thisMonth">Este mes</SelectItem>
                      <SelectItem value="lastMonth">Mes pasado</SelectItem>
                      <SelectItem value="specific">Fecha específica</SelectItem>
                      <SelectItem value="range">Rango de fechas</SelectItem>
                      <SelectItem value="all">Todas las fechas</SelectItem>
                    </SelectContent>
                  </Select>
                  {dateFilterType === "specific" && <CalendarComponent mode="single" selected={specificDate} onSelect={setSpecificDate} locale={es} />}
                  {dateFilterType === "range" && <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Toca el primer y el último día.</p>
                    <CalendarComponent mode="range" selected={{ from: startDate, to: endDate }} onSelect={(r) => { setStartDate(r?.from); setEndDate(r?.to); }} locale={es} className="rounded-md border" />
                    {startDate && endDate && startDate > endDate && <p className="text-xs text-red-600">La fecha final debe ser igual o posterior a la inicial.</p>}
                  </div>}
                  <Button className="w-full" onClick={applyDateFilter} disabled={(dateFilterType === "specific" && !specificDate) || (dateFilterType === "range" && (!startDate || !endDate || startDate > endDate))}>Aplicar fecha</Button>
                  <Button variant="outline" className="w-full" onClick={() => { setAppliedDate({ dateFilterType: "today" }); setManualDateFilter(false); setShowDateFilter(false); }}>Volver a vista inicial</Button>
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1">
              <Label>Estado del pago</Label>
              <Select value={filtroEstado} onValueChange={value => { setFiltroEstado(value); if (value === "Completo") setShowCompletos(true); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los estados</SelectItem>
                  <SelectItem value="Pendiente">Sin pagar</SelectItem>
                  <SelectItem value="Parcial">Pago parcial</SelectItem>
                  <SelectItem value="Completo">Pago completo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* SECCIÓN CON SALDO */}
      <div>
        <h2 className="text-lg font-semibold text-red-700 flex items-center gap-2 mb-3">
          <DollarSign className="w-5 h-5" />
          Con saldo pendiente ({filteredConSaldo.length})
        </h2>

        {isMobile ? (
          <div className="space-y-3">
            {filteredConSaldo.map((e) => renderPagoCard(e, false))}
            {filteredConSaldo.length === 0 && (
              <p className="text-center py-4 text-muted-foreground text-sm">No hay pagos pendientes</p>
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Venta</TableHead>
                    <TableHead 
                      className="cursor-pointer hover:text-primary transition-colors"
                      onClick={toggleSort}
                    >
                      <div className="flex items-center gap-1">
                        <span>Fecha</span>
                        {sortDirection === "desc" ? "↓" : "↑"}
                      </div>
                    </TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Registrado por</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Pagado</TableHead>
                    <TableHead className="text-right">Saldo</TableHead>
                    <TableHead>Estado</TableHead>
                    {mostrarColumnaTienda && <TableHead>Tienda</TableHead>}
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredConSaldo.map((e) => {
                    const saldo = e.total - e.montoPagado;
                    return (
                      <TableRow key={e.id}>
                        <TableCell className="text-sm font-mono">{e.ventaId || "—"}</TableCell>
                        <TableCell className="text-sm whitespace-nowrap">{e.fechaVenta}</TableCell>
                        <TableCell><p className="text-sm font-medium">{e.clientName}</p></TableCell>
                        <TableCell className="text-sm">{e.registradoPor}</TableCell> 
                        <TableCell className="text-right font-medium">Bs {e.total}</TableCell>
                        <TableCell className="text-right text-green-600">Bs {e.montoPagado}</TableCell>
                        <TableCell className="text-right"><span className="text-red-600 font-medium">Bs {saldo}</span></TableCell>
                        <TableCell>{badgePago(e.estadoPago)}</TableCell>
                        {mostrarColumnaTienda && <TableCell className="text-sm">{e.tiendaNombre || "N/A"}</TableCell>}
                        <TableCell>
                          <div className="flex flex-row-reverse items-center justify-start gap-1">
                            <MenuAcciones acciones={[
                              { texto: "Historial de pagos", icono: Eye, onClick: () => openDetalle(e) },
                              { texto: isMobile ? "Descargar comprobante" : "Imprimir comprobante", icono: isMobile ? FileText : Printer, onClick: () => void handlePrintAction(e) },
                              { texto: "Ver la venta", icono: Receipt, onClick: () => navigate(`/historial?venta=${e.ventaId}`), oculta: !e.ventaId },
                              { texto: "Ver la entrega", icono: Package, onClick: () => navigate(`/entregas?venta=${e.ventaId}`), oculta: !e.ventaId },
                            ]} />
                            <Button
                              size="sm"
                              onClick={() => openPago(e)}
                              disabled={!cajaAbierta}
                              title={!cajaAbierta ? "Caja cerrada: no se pueden registrar pagos" : undefined}
                            >
                              {!cajaAbierta ? (
                                <Lock className="w-3 h-3 mr-1" />
                              ) : (
                                <DollarSign className="w-3 h-3 mr-1" />
                              )}
                              {!cajaAbierta ? "Caja cerrada" : "Pagar"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filteredConSaldo.length === 0 && (
                    <TableRow>
                      <td colSpan={mostrarColumnaTienda ? 10 : 9} className="py-8 text-center text-muted-foreground">
                        No hay pagos pendientes con los filtros seleccionados
                      </td>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* SECCIÓN COMPLETOS */}
      {filteredCompletos.length > 0 && (
        <div className="mt-6">
          <div 
            className="flex items-center justify-between cursor-pointer p-2 hover:bg-muted/50 rounded-lg transition-colors"
            onClick={() => setShowCompletos(!showCompletos)}
          >
            <h2 className="text-lg font-semibold text-green-700 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              Pagos completos ({filteredCompletos.length})
            </h2>
            <Button variant="ghost" size="sm">
              {showCompletos ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>

          {showCompletos && (
            isMobile ? (
              <div className="space-y-3 mt-3">
                {filteredCompletos.map((e) => renderPagoCard(e, true))}
              </div>
            ) : (
              <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Venta</TableHead>
                      <TableHead 
                        className="cursor-pointer hover:text-primary transition-colors"
                        onClick={toggleSort}
                      >
                        <div className="flex items-center gap-1">
                          <span>Fecha</span>
                          {sortDirection === "desc" ? "↓" : "↑"}
                        </div>
                      </TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Registrado por</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Pagado</TableHead>
                      <TableHead className="text-right">Saldo</TableHead>
                      <TableHead>Estado</TableHead>
                      {mostrarColumnaTienda && <TableHead>Tienda</TableHead>}
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCompletos.map((e) => {
                      const saldo = e.total - e.montoPagado;
                      return (
                        <TableRow key={e.id}>
                          <TableCell className="text-sm font-mono">{e.ventaId || "—"}</TableCell>
                          <TableCell className="text-sm whitespace-nowrap">{e.fechaVenta}</TableCell>
                          <TableCell><p className="text-sm font-medium">{e.clientName}</p></TableCell>
                          <TableCell className="text-sm">{e.registradoPor}</TableCell>
                          <TableCell className="text-right font-medium">Bs {e.total}</TableCell>
                          <TableCell className="text-right text-green-600">Bs {e.montoPagado}</TableCell>
                          <TableCell className="text-right"><span className="text-red-600 font-medium">Bs {saldo}</span></TableCell>
                          <TableCell>{badgePago(e.estadoPago)}</TableCell>
                          {mostrarColumnaTienda && <TableCell className="text-sm">{e.tiendaNombre || "N/A"}</TableCell>}
                          <TableCell>
                            <div className="flex flex-row-reverse items-center justify-start gap-1">
                              <MenuAcciones acciones={[
                                { texto: "Historial de pagos", icono: Eye, onClick: () => openDetalle(e) },
                                { texto: isMobile ? "Descargar comprobante" : "Imprimir comprobante", icono: isMobile ? FileText : Printer, onClick: () => void handlePrintAction(e) },
                                { texto: "Ver la venta", icono: Receipt, onClick: () => navigate(`/historial?venta=${e.ventaId}`), oculta: !e.ventaId },
                                { texto: "Ver la entrega", icono: Package, onClick: () => navigate(`/entregas?venta=${e.ventaId}`), oculta: !e.ventaId },
                              ]} />
                              <Button
                                size="sm"
                                onClick={() => openPago(e)}
                                disabled={!cajaAbierta}
                                title={!cajaAbierta ? "Caja cerrada: no se pueden registrar pagos" : undefined}
                              >
                                {!cajaAbierta ? (
                                  <Lock className="w-3 h-3 mr-1" />
                                ) : (
                                  <DollarSign className="w-3 h-3 mr-1" />
                                )}
                                {!cajaAbierta ? "Caja cerrada" : "Pagar"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {filteredCompletos.length === 0 && (
                      <TableRow>
                        <td colSpan={mostrarColumnaTienda ? 10 : 9} className="py-8 text-center text-muted-foreground">
                          No hay pagos completos con los filtros seleccionados
                        </td>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
            )
          )}
        </div>
      )}

      {/* Detalle con Historial de Pagos */}
      <Dialog open={showDetalle} onOpenChange={setShowDetalle}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Historial de Pagos</DialogTitle>
            <DialogDescription>
              {selectedEntrega && (
                <div className="flex flex-col sm:flex-row sm:justify-between text-sm mt-1">
                  <span>Cliente: <strong>{selectedEntrega.clientName}</strong></span>
                  <span>Fecha Venta: <strong>{selectedEntrega.fechaVenta}</strong></span>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedEntrega && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 bg-muted/30 rounded-lg p-4 border border-muted">
                <div>
                  <p className="text-xs text-muted-foreground">Total del pedido</p>
                  <p className="text-lg font-bold text-primary">Bs {selectedEntrega.total}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Monto pagado</p>
                  <p className="text-lg font-bold text-green-600">Bs {selectedEntrega.montoPagado}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Saldo pendiente</p>
                  <p className="text-lg font-bold text-red-600">Bs {(selectedEntrega.total - selectedEntrega.montoPagado).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Estado del pago</p>
                  {badgePago(selectedEntrega.estadoPago)}
                </div>
              </div>

              <div className="border-t pt-3">
                <p className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-primary" />
                  Historial de Pagos
                </p>
                {selectedEntrega.pagos.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground text-sm">
                    Sin pagos registrados
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {selectedEntrega.pagos.map((p, i) => (
                      <div 
                        key={i} 
                        className="flex justify-between items-center bg-muted/30 rounded-lg px-3 py-2 border border-muted"
                      >
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">{p.fecha}</span>
                          <span className="text-xs text-muted-foreground">por {p.registradoPor}</span>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-sm font-medium">{p.metodo}</span>
                          {p.detalleMixto && (
                            <span className="text-xs text-muted-foreground">
                              QR: Bs {p.detalleMixto.qr.toFixed(2)} | Ef: Bs {p.detalleMixto.efectivo.toFixed(2)}
                            </span>
                          )}
                          <span className="text-sm font-bold text-green-600">+ Bs {p.monto.toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                    
                    <div className="bg-primary/5 rounded-lg p-3 border border-primary/20 mt-3">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Total pagos registrados:</span>
                        <span className="font-bold">Bs {selectedEntrega.pagos.reduce((sum, p) => sum + p.monto, 0).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Número de pagos:</span>
                        <span className="font-bold">{selectedEntrega.pagos.length}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetalle(false)}>Cerrar</Button>
            {selectedEntrega && selectedEntrega.estadoPago !== "Completo" && (
              <Button
                onClick={() => {
                  setShowDetalle(false);
                  openPago(selectedEntrega);
                }}
                disabled={!cajaAbierta}
                title={!cajaAbierta ? "Caja cerrada: no se pueden registrar pagos" : undefined}
              >
                {!cajaAbierta ? <Lock className="w-4 h-4 mr-2" /> : <DollarSign className="w-4 h-4 mr-2" />}
                {!cajaAbierta ? "Caja cerrada" : "Registrar Pago"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pago */}
      <Dialog open={showPago} onOpenChange={setShowPago}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar Pago</DialogTitle>
            <DialogDescription>
              {selectedEntrega && `${selectedEntrega.clientName} — Saldo: Bs ${(selectedEntrega.total - selectedEntrega.montoPagado).toFixed(2)}`}
            </DialogDescription>
          </DialogHeader>
          {selectedEntrega && (
            <div className="space-y-4">
              {!cajaAbierta && (
                <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-start gap-2">
                  <Lock className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-red-700 dark:text-red-400">
                    <p className="font-medium">Caja cerrada</p>
                    <p className="text-xs">Abre la caja para poder registrar el pago.</p>
                  </div>
                </div>
              )}
              <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span>Total</span><span>Bs {selectedEntrega.total}</span></div>
                <div className="flex justify-between"><span>Pagado</span><span className="text-green-600">Bs {selectedEntrega.montoPagado}</span></div>
                <div className="flex justify-between font-medium"><span>Saldo</span><span className="text-red-600">Bs {(selectedEntrega.total - selectedEntrega.montoPagado).toFixed(2)}</span></div>
              </div>
              <div className="space-y-2">
                <Label>Método de Pago</Label>
                <Select value={pagoMetodo} onValueChange={(v) => setPagoMetodo(v as "QR" | "Efectivo" | "Mixto")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Efectivo">Efectivo</SelectItem>
                    <SelectItem value="QR">QR</SelectItem>
                    <SelectItem value="Mixto">Mixto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {pagoMetodo === "Mixto" ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Monto QR</Label>
                    <Input type="number" placeholder="0.00" value={pagoMixtoQR} onChange={(e) => setPagoMixtoQR(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Monto Efectivo</Label>
                    <Input type="number" placeholder="0.00" value={pagoMixtoEfectivo} onChange={(e) => setPagoMixtoEfectivo(e.target.value)} />
                  </div>
                  {(pagoMixtoQR || pagoMixtoEfectivo) && (
                    <div className="col-span-2 text-xs text-muted-foreground">
                      Total: Bs {((parseFloat(pagoMixtoQR) || 0) + (parseFloat(pagoMixtoEfectivo) || 0)).toFixed(2)}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Monto</Label>
                  <Input type="number" placeholder="0.00" value={pagoMonto} onChange={(e) => setPagoMonto(e.target.value)} />
                  <Button variant="outline" size="sm" className="text-xs" onClick={() => setPagoMonto((selectedEntrega.total - selectedEntrega.montoPagado).toFixed(2))}>
                    Pagar todo (Bs {(selectedEntrega.total - selectedEntrega.montoPagado).toFixed(2)})
                  </Button>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPago(false)}>Cancelar</Button>
            <Button onClick={handleRegistrarPago} disabled={!cajaAbierta || guardando}>
              {!cajaAbierta ? <Lock className="w-4 h-4 mr-2" /> : null}
              {!cajaAbierta ? "Caja cerrada" : "Registrar Pago"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}