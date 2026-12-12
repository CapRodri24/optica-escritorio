import { useState, useEffect, useRef } from "react";
import { MenuAcciones } from "@/components/MenuAcciones";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useStore } from "@/context/StoreContext";
import { useAuth, getUserPermissions } from "@/context/AuthContext";
import { getCashBox } from "@/api/CajaApi";
import { PagoAlEntregar, calcularPago, type PagoForm, PAGO_INICIAL } from "@/components/PagoAlEntregar";
import { 
  Package, Clock, Search, CheckCircle2, Store, Download, Ruler, Receipt, DollarSign,
  Calendar, ArrowUpDown, RefreshCw, Printer, ChevronDown, ChevronUp, X, FileText
} from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  useEntregas, 
  useEntregasPendientes,
  useEntregasEntregadas,
  marcarEntregado, 
  type Entrega, 
  type SistemaLente,
  type MedidasEntrega,
  type AccesoriosEntrega,
  refreshEntregasState,
  type DateFilterParams
} from "@/api/EntregasPendientesApi";
import { descargar, imprimir, pdfLaboratorio, pdfNotaEntrega, ticketDesdePedido, type PedidoImprimible, prepararLogo } from "@/lib/tickets";
import { AccesoriosAlEntregar, type AccesorioElegido } from "@/components/AccesoriosAlEntregar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { format, subDays, startOfWeek, endOfWeek, subWeeks, startOfMonth, endOfMonth, subMonths, parse } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { getLogo } from "@/api/ConfiguracionApi";

type DateFilterType = "all" | "today" | "yesterday" | "thisWeek" | "lastWeek" | "thisMonth" | "lastMonth" | "specific" | "range";

interface EntregaConMedidas extends Entrega {
  medidas?: MedidasEntrega;
  accesorios?: AccesoriosEntrega;
}

export default function EntregasPendientes() {
  const data = useEntregas();
  const pendientes = data.pendientes as EntregaConMedidas[];
  const entregadas = data.entregadas as EntregaConMedidas[];
  
  const { selectedTienda, tiendaNombre } = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const ventaFocus = searchParams.get("venta");
  const [filtroLente, setFiltroLente] = useState<string>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [selectedEntrega, setSelectedEntrega] = useState<EntregaConMedidas | null>(null);
  const [showMedidas, setShowMedidas] = useState(false);
  const [confirmEntrega, setConfirmEntrega] = useState<EntregaConMedidas | null>(null);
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
  const [showEntregadas, setShowEntregadas] = useState(false);
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // Cobro al momento de entregar
  const { user } = useAuth();
  const puedeCobrar = !!user && getUserPermissions(user).includes("pagos");
  const [pago, setPago] = useState<PagoForm>(PAGO_INICIAL);
  const [accesorios, setAccesorios] = useState<AccesorioElegido[]>([]);
  // Aviso antes de entregar lentes sin franela ni estuche (se puede, pero se confirma).
  const [avisoSinAccesorios, setAvisoSinAccesorios] = useState(false);
  const [tiendaSinAccesorios, setTiendaSinAccesorios] = useState(false);
  const [cajaAbierta, setCajaAbierta] = useState<boolean | null>(null);
  const [guardando, setGuardando] = useState(false);
  const guardandoRef = useRef(false);

  const saldoEntrega = confirmEntrega
    ? Math.round((confirmEntrega.total - confirmEntrega.montoPagado) * 100) / 100
    : 0;
  const pagoCalculado = calcularPago(pago, saldoEntrega);
  const cobrar = pago.activo && puedeCobrar && saldoEntrega > 0;

  // La caja que importa es la de la tienda del pedido, aunque se vean "todas".
  const tiendaEntrega = confirmEntrega?.tiendaId;
  useEffect(() => {
    setCajaAbierta(null);
    if (!tiendaEntrega || !puedeCobrar) return;
    let cancelado = false;
    getCashBox(tiendaEntrega)
      .then((caja) => { if (!cancelado) setCajaAbierta(caja.estado === "abierta"); })
      .catch(() => { if (!cancelado) setCajaAbierta(false); });
    return () => { cancelado = true; };
  }, [tiendaEntrega, puedeCobrar]);

  const abrirEntrega = (entrega: EntregaConMedidas) => {
    const saldo = Math.round((entrega.total - entrega.montoPagado) * 100) / 100;
    setPago({ ...PAGO_INICIAL, monto: saldo.toFixed(2) });
    setAccesorios([]);
    setConfirmEntrega(entrega);
  };

  // ============================================
  // FUNCIÓN PARA OBTENER PARÁMETROS DE FILTRO DE FECHA
  // ============================================

  const getDateFilterParams = (): DateFilterParams => {
    if (!manualDateFilter && (busqueda.trim() || ventaFocus)) return { dateFilterType: "all" };
    return { ...appliedDate, includeHistoricalPending: true };
  };

  const getFilterDescription = () => {
    if (!manualDateFilter && (busqueda.trim() || ventaFocus)) return "Búsqueda en todas las fechas";
    if (!manualDateFilter) return "Hoy + todas las entregas pendientes";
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

  const globalSearch = !manualDateFilter && Boolean(busqueda.trim() || ventaFocus);
  useEffect(() => {
    const request = ++requestRef.current;
    const load = async () => {
      setLoading(true);
      try {
        await refreshEntregasState(selectedTienda === "todas" ? undefined : selectedTienda, getDateFilterParams());
      } catch {
        if (request === requestRef.current) toast({ title: "Error", description: "No se pudieron cargar las entregas", variant: "destructive" });
      } finally {
        if (request === requestRef.current) { setLoading(false); setInitialLoaded(true); }
      }
    };
    void load();
    return () => { requestRef.current++; };
  }, [selectedTienda, appliedDate, manualDateFilter, globalSearch]);

  // ============================================
  // EFECTO PARA PRE-POPULAR BÚSQUEDA
  // ============================================

  useEffect(() => {
    if (ventaFocus) {
      setBusqueda(ventaFocus);
    }
  }, [ventaFocus]);

  // ============================================
  // FILTRAR PENDIENTES
  // ============================================

  const filteredPendientes = pendientes
    .filter((e) => {
      if (ventaFocus) return e.ventaId === ventaFocus;
      if (filtroLente !== "todos" && e.sistemaLente !== filtroLente) return false;
      
      if (busqueda) {
        const q = busqueda.toLowerCase().trim();
        const ventaIdMatch = e.ventaId?.toLowerCase().includes(q) || false;
        const idMatch = e.id.toLowerCase().includes(q);
        const clientMatch = e.clientName.toLowerCase().includes(q);
        if (!ventaIdMatch && !idMatch && !clientMatch) return false;
      }
      
      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.fechaVentaRaw || a.fechaVenta).getTime();
      const dateB = new Date(b.fechaVentaRaw || b.fechaVenta).getTime();
      return sortDirection === "desc" ? dateB - dateA : dateA - dateB;
    });

  // ============================================
  // FILTRAR ENTREGADAS
  // ============================================

  const filteredEntregadas = entregadas
    .filter((e) => {
      if (ventaFocus) return e.ventaId === ventaFocus;
      if (filtroLente !== "todos" && e.sistemaLente !== filtroLente) return false;
      
      if (busqueda) {
        const q = busqueda.toLowerCase().trim();
        const ventaIdMatch = e.ventaId?.toLowerCase().includes(q) || false;
        const idMatch = e.id.toLowerCase().includes(q);
        const clientMatch = e.clientName.toLowerCase().includes(q);
        if (!ventaIdMatch && !idMatch && !clientMatch) return false;
      }
      
      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.fechaVentaRaw || a.fechaVenta).getTime();
      const dateB = new Date(b.fechaVentaRaw || b.fechaVenta).getTime();
      return sortDirection === "desc" ? dateB - dateA : dateA - dateB;
    });

  // ============================================
  // CONFIRMAR ENTREGA
  // ============================================

  const confirmarEntrega = async (sinAccesoriosConfirmado = false) => {
    if (!confirmEntrega || guardandoRef.current) return;
    if (cobrar && pagoCalculado.error) return;
    const llevaLentes = (confirmEntrega.lentes?.length ?? 0) > 0;
    if (llevaLentes && !sinAccesoriosConfirmado && !tiendaSinAccesorios && !accesorios.some((a) => a.franelaId || a.estucheId)) {
      setAvisoSinAccesorios(true);
      return;
    }
    setAvisoSinAccesorios(false);
    guardandoRef.current = true;
    setGuardando(true);
    let entregada: Awaited<ReturnType<typeof marcarEntregado>> | null = null;
    try {
      entregada = await marcarEntregado(
        confirmEntrega.id,
        cobrar ? pagoCalculado.pago : undefined,
        accesorios.filter((a) => a.franelaId || a.estucheId)
      );
    } catch (error) {
      toast({
        title: "No se guardó la entrega",
        description: error instanceof Error ? error.message : "No se pudo marcar el pedido como entregado",
        variant: "destructive",
      });
      return;
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }

    toast({
      title: cobrar ? "Pedido entregado y pago registrado" : "Pedido entregado",
      description: cobrar
        ? `${confirmEntrega.clientName} — Bs ${pagoCalculado.pago.monto.toFixed(2)} (${pagoCalculado.pago.metodo})`
        : `${confirmEntrega.ventaId || confirmEntrega.id} - ${confirmEntrega.clientName}`,
    });
    setConfirmEntrega(null);

    // Nota de entrega (en celular se descarga).
    void imprimirDocumento(entregada || confirmEntrega, "entrega");

    try {
      await refreshEntregasState(
        selectedTienda === "todas" ? undefined : selectedTienda,
        getDateFilterParams()
      );
    } catch (error) {
      toast({ title: "Entrega guardada", description: "No se pudo actualizar la lista. Pulsa Actualizar." });
    }
  };

  // ============================================
  // ACTUALIZAR DATOS
  // ============================================

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await refreshEntregasState(
        selectedTienda === "todas" ? undefined : selectedTienda,
        getDateFilterParams()
      );
      toast({
        title: "Datos actualizados",
        description: "La lista de entregas ha sido actualizada",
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

  // ============================================
  // APLICAR FILTRO DE FECHA
  // ============================================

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
    setFiltroLente("todos");
    setBusqueda("");
    setShowEntregadas(false);
    setShowDateFilter(false);
    if (ventaFocus) setSearchParams(prev => { const next = new URLSearchParams(prev); next.delete("venta"); return next; });
  };

  // ============================================
  // TOGGLE ORDEN
  // ============================================

  const toggleSort = () => {
    setSortDirection(prev => prev === "desc" ? "asc" : "desc");
  };

  // ============================================
  // BADGE PARA TIPO DE LENTE
  // ============================================

  const badgeLente = (tipo: string) => {
    const map: Record<string, string> = { 
      Lejos: "bg-blue-100 text-blue-800", 
      Intermedio: "bg-amber-100 text-amber-800",  
      Cerca: "bg-green-100 text-green-800", 
      Bifocal: "bg-purple-100 text-purple-800", 
      Multifocal: "bg-teal-100 text-teal-800"
    };
    return <Badge className={`${map[tipo] || "bg-gray-100 text-gray-800"} border-0 text-xs`}>{tipo}</Badge>;
  };

  // ============================================
  // RENDER ACCESORIOS
  // ============================================

  const renderAccesorios = (entrega: EntregaConMedidas) => {
    const accesorios = entrega.accesorios;
    if (!accesorios) return <span className="text-sm">Ninguno</span>;
    
    const tieneFranela = accesorios.franela && accesorios.franela.trim() !== "";
    const tieneEstuche = accesorios.estuche && accesorios.estuche.trim() !== "";
    
    if (!tieneFranela && !tieneEstuche) return <span className="text-sm">Ninguno</span>;
    
    return (
      <div className="text-sm leading-relaxed">
        {tieneFranela && <div>Franela: {accesorios.franela}</div>}
        {tieneEstuche && <div>Estuche: {accesorios.estuche}</div>}
      </div>
    );
  };

  // ============================================
  // STATS
  // ============================================

  const stats = {
    pendientes: pendientes.length,
    entregadas: entregadas.length,
    filtradosPendientes: filteredPendientes.length,
    filtradosEntregadas: filteredEntregadas.length,
  };

  // ============================================
  // HELPER: FORMATO ISO PARA FECHAS DE IMPRESIÓN
  // ============================================

  const getFechaISO = (entrega: EntregaConMedidas): string => {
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

  /** Laboratorio (reimpresión) o nota de entrega. En celular se descarga el PDF. */
  const imprimirDocumento = async (entrega: PedidoImprimible & { tiendaId?: string }, cual: "laboratorio" | "entrega") => {
    try {
      const logo = entrega.tiendaId ? await getLogo(entrega.tiendaId) : null;
      const ticket = ticketDesdePedido(entrega, logo);
      await prepararLogo(ticket.tiendaLogo);
      const doc = cual === "entrega" ? pdfNotaEntrega(ticket) : pdfLaboratorio(ticket);
      if (isMobile) descargar(doc, `${cual}-${ticket.codigo}`);
      else await imprimir(doc);
    } catch (error) {
      console.error("Error al imprimir:", error);
      toast({ title: "Error", description: "No se pudo imprimir", variant: "destructive" });
    }
  };

  const handleGenerarPDF = (entrega: EntregaConMedidas) => imprimirDocumento(entrega, "laboratorio");
  const handleImprimir = (entrega: EntregaConMedidas) => imprimirDocumento(entrega, "laboratorio");

  // ============================================
  // HANDLE ACCIÓN DE IMPRESIÓN/PDF
  // ============================================

  const handlePrintAction = async (entrega: EntregaConMedidas) => {
    if (isMobile) {
      await handleGenerarPDF(entrega);
    } else {
      await handleImprimir(entrega);
    }
  };

  // ============================================
  // RENDER TARJETA MOBILE
  // ============================================

  const renderEntregaCard = (e: EntregaConMedidas, isEntregada: boolean = false) => (
    <Card key={e.id}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-medium text-sm">{e.clientName}</p>
            <p className="text-xs text-muted-foreground">
              {e.ventaId ? `Venta: ${e.ventaId}` : `ID: ${e.id}`} • {e.fechaVenta}
            </p>
          </div>
          {badgeLente(e.sistemaLente)}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Orgánico: {e.materialName}</span>•<span>Montura: {e.frameName}</span>
        </div>
        <div className="text-xs text-muted-foreground">
          Accesorios: 
          <span className="text-foreground block">
            {renderAccesorios(e)}
          </span>
        </div>
        <div className="text-xs text-muted-foreground">
          Registrado por: <span className="text-foreground font-medium">{e.registradoPor}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Venta: {e.fechaVenta}</span>
          <span className="text-muted-foreground">Entrega: {e.fechaEntregaEstimada}</span>
        </div>
        {selectedTienda === "todas" && e.tiendaNombre && (
          <div className="text-xs text-muted-foreground flex items-center gap-1">
            <Store className="w-3 h-3" />
            <span>{e.tiendaNombre}</span>
          </div>
        )}
        {!isEntregada ? (
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => { setSelectedEntrega(e); setShowMedidas(true); }}>
              <Ruler className="w-3 h-3 mr-1" /> Medidas
            </Button>
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => handlePrintAction(e)}>
              {isMobile ? (
                <><FileText className="w-3 h-3 mr-1" /> PDF</>
              ) : (
                <><Printer className="w-3 h-3 mr-1" /> Imprimir</>
              )}
            </Button>
            <Button size="sm" className="flex-1 text-xs" onClick={() => abrirEntrega(e)}>
              <Package className="w-3 h-3 mr-1" /> Entregar
            </Button>
          </div>
        ) : (
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => { setSelectedEntrega(e); setShowMedidas(true); }}>
              <Ruler className="w-3 h-3 mr-1" /> Medidas
            </Button>
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => handlePrintAction(e)}>
              {isMobile ? <FileText className="w-3 h-3 mr-1" /> : <Printer className="w-3 h-3 mr-1" />} Laboratorio
            </Button>
            <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => void imprimirDocumento(e, "entrega")}>
              {isMobile ? <FileText className="w-3 h-3 mr-1" /> : <Printer className="w-3 h-3 mr-1" />} Nota de entrega
            </Button>
          </div>
        )}
        {e.ventaId && (
          <div className="flex gap-2 pt-1">
            <Button size="sm" variant="ghost" className="flex-1 text-xs" onClick={() => navigate(`/historial?venta=${e.ventaId}`)}>
              <Receipt className="w-3 h-3 mr-1" /> Venta {e.ventaId}
            </Button>
            <Button size="sm" variant="ghost" className="flex-1 text-xs" onClick={() => navigate(`/pagos?venta=${e.ventaId}`)}>
              <DollarSign className="w-3 h-3 mr-1" /> Pagos
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );

  // ============================================
  // RENDER FILA DESKTOP
  // ============================================

  const renderEntregaRow = (e: EntregaConMedidas, isEntregada: boolean = false) => (
    <TableRow key={e.id}>
      <TableCell className="text-sm font-mono">
        {e.ventaId || "—"}
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap">
        {e.fechaVenta}
      </TableCell>
      <TableCell>
        <div><p className="text-sm font-medium">{e.clientName}</p></div>
      </TableCell>
      <TableCell>{badgeLente(e.sistemaLente)}</TableCell>
      <TableCell className="text-sm">{e.materialName}</TableCell>
      <TableCell className="text-sm">{e.frameName}</TableCell>
      <TableCell className="text-sm">
        {renderAccesorios(e)}
      </TableCell>
      <TableCell className="text-sm">{e.registradoPor}</TableCell>
      {selectedTienda === "todas" && (
        <TableCell className="text-sm">{e.tiendaNombre || "N/A"}</TableCell>
      )}
      <TableCell>
        <div className="flex items-center justify-end gap-1">
          {!isEntregada ? (
            <Button size="sm" onClick={() => abrirEntrega(e)}>
              <Package className="w-3 h-3 mr-1" /> Entregar
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => void imprimirDocumento(e, "entrega")}>
              {isMobile ? <FileText className="w-3 h-3 mr-1" /> : <Printer className="w-3 h-3 mr-1" />} Nota de entrega
            </Button>
          )}
          <MenuAcciones acciones={[
            { texto: "Ver medidas", icono: Ruler, onClick: () => { setSelectedEntrega(e); setShowMedidas(true); } },
            { texto: isMobile ? "Descargar laboratorio" : "Imprimir laboratorio", icono: isMobile ? FileText : Printer, onClick: () => void handlePrintAction(e) },
            { texto: isMobile ? "Descargar nota de entrega" : "Imprimir nota de entrega", icono: isMobile ? FileText : Printer, onClick: () => void imprimirDocumento(e, "entrega"), oculta: !isEntregada },
            { texto: "Ver la venta", icono: Receipt, onClick: () => navigate(`/historial?venta=${e.ventaId}`), oculta: !e.ventaId },
            { texto: "Ver pagos", icono: DollarSign, onClick: () => navigate(`/pagos?venta=${e.ventaId}`), oculta: !e.ventaId },
          ]} />
        </div>
      </TableCell>
    </TableRow>
  );

  // ============================================
  // RENDER
  // ============================================

  if (!initialLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Cargando entregas...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl md:text-2xl font-bold text-foreground">Entregas Pendientes</h1>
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

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center"><Clock className="w-5 h-5 text-amber-700" /></div>
          <div><p className="text-xs text-muted-foreground">Pendientes</p><p className="text-lg font-bold">{stats.pendientes}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center"><CheckCircle2 className="w-5 h-5 text-green-700" /></div>
          <div><p className="text-xs text-muted-foreground">Entregadas</p><p className="text-lg font-bold">{stats.entregadas}</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center"><Package className="w-5 h-5 text-blue-700" /></div>
          <div><p className="text-xs text-muted-foreground">Total</p><p className="text-lg font-bold">{stats.pendientes + stats.entregadas}</p></div>
        </CardContent></Card>
      </div>

      {/* Filtros de entregas */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto] gap-3 items-end">
            <div className="space-y-1">
              <Label htmlFor="buscar-entregas">Buscar</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input id="buscar-entregas" placeholder="Cliente, código de venta o ID" value={busqueda} onChange={e => setBusqueda(e.target.value)} className="pl-9" />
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
              <Label>Tipo de lente</Label>
              <Select value={filtroLente} onValueChange={setFiltroLente}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los lentes</SelectItem>
                  <SelectItem value="Lejos">Lejos</SelectItem>
                  <SelectItem value="Cerca">Cerca</SelectItem>
                  <SelectItem value="Bifocal">Bifocal</SelectItem>
                  <SelectItem value="Multifocal">Multifocal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* SECCIÓN PENDIENTES */}
      <div>
        <h2 className="text-lg font-semibold text-amber-700 flex items-center gap-2 mb-3">
          <Clock className="w-5 h-5" />
          Pendientes ({filteredPendientes.length})
        </h2>

        {isMobile ? (
          <div className="space-y-3">
            {filteredPendientes.map((e) => renderEntregaCard(e, false))}
            {filteredPendientes.length === 0 && (
              <p className="text-center py-4 text-muted-foreground text-sm">No hay entregas pendientes</p>
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código Venta</TableHead>
                    <TableHead 
                      className="cursor-pointer hover:text-primary transition-colors"
                      onClick={toggleSort}
                    >
                      <div className="flex items-center gap-1">
                        <span>Fecha Venta</span>
                        {sortDirection === "desc" ? "↓" : "↑"}
                      </div>
                    </TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Tipo Lente</TableHead>
                    <TableHead>Orgánico</TableHead>
                    <TableHead>Montura</TableHead>
                    <TableHead>Accesorios</TableHead>
                    <TableHead>Registrado por</TableHead>
                    {selectedTienda === "todas" && <TableHead>Tienda</TableHead>}
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPendientes.map((e) => renderEntregaRow(e, false))}
                  {filteredPendientes.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={selectedTienda === "todas" ? 10 : 9} className="text-center py-8 text-muted-foreground">
                        No hay entregas pendientes
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* SECCIÓN ENTREGADAS */}
      {filteredEntregadas.length > 0 && (
        <div className="mt-6">
          <div 
            className="flex items-center justify-between cursor-pointer p-2 hover:bg-muted/50 rounded-lg transition-colors"
            onClick={() => setShowEntregadas(!showEntregadas)}
          >
            <h2 className="text-lg font-semibold text-green-700 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              Entregadas ({filteredEntregadas.length})
            </h2>
            <Button variant="ghost" size="sm">
              {showEntregadas ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>

          {showEntregadas && (
            isMobile ? (
              <div className="space-y-3 mt-3">
                {filteredEntregadas.map((e) => renderEntregaCard(e, true))}
              </div>
            ) : (
              <Card className="mt-3">
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código Venta</TableHead>
                        <TableHead 
                          className="cursor-pointer hover:text-primary transition-colors"
                          onClick={toggleSort}
                        >
                          <div className="flex items-center gap-1">
                            <span>Fecha Venta</span>
                            {sortDirection === "desc" ? "↓" : "↑"}
                          </div>
                        </TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Tipo Lente</TableHead>
                        <TableHead>Orgánico</TableHead>
                        <TableHead>Montura</TableHead>
                        <TableHead>Accesorios</TableHead>
                        <TableHead>Registrado por</TableHead>
                        {selectedTienda === "todas" && <TableHead>Tienda</TableHead>}
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredEntregadas.map((e) => renderEntregaRow(e, true))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )
          )}
        </div>
      )}

      {/* Dialog Medidas */}
      <Dialog open={showMedidas} onOpenChange={setShowMedidas}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Medidas Oftálmicas - {selectedEntrega?.clientName}</DialogTitle>
            <DialogDescription>Medidas registradas del cliente</DialogDescription>
          </DialogHeader>
          {selectedEntrega && selectedEntrega.medidas ? (
            <div className="space-y-4">
              {/* LEJOS */}
              {(selectedEntrega.medidas.lejosDerecho || selectedEntrega.medidas.lejosIzquierdo) && (
                <div className="bg-muted/20 rounded-lg p-3 space-y-2">
                  <p className="text-xs font-semibold text-blue-600">LEJOS</p>
                  <div className="grid grid-cols-4 gap-1 text-xs">
                    <div className="font-medium text-muted-foreground">OJO</div>
                    <div className="font-medium text-muted-foreground">ESFERA</div>
                    <div className="font-medium text-muted-foreground">CIL.</div>
                    <div className="font-medium text-muted-foreground">EJE</div>
                    <div className="font-medium">OD</div>
                    <div>{selectedEntrega.medidas.lejosDerecho?.esfera || "—"}</div>
                    <div>{selectedEntrega.medidas.lejosDerecho?.cilindro || "—"}</div>
                    <div>{selectedEntrega.medidas.lejosDerecho?.eje || "—"}</div>
                    <div className="font-medium">OI</div>
                    <div>{selectedEntrega.medidas.lejosIzquierdo?.esfera || "—"}</div>
                    <div>{selectedEntrega.medidas.lejosIzquierdo?.cilindro || "—"}</div>
                    <div>{selectedEntrega.medidas.lejosIzquierdo?.eje || "—"}</div>
                  </div>
                </div>
              )}

              {/* CERCA */}
              {(selectedEntrega.medidas.cercaDerecho || selectedEntrega.medidas.cercaIzquierdo) && (
                <div className="bg-muted/20 rounded-lg p-3 space-y-2">
                  <p className="text-xs font-semibold text-green-600">CERCA</p>
                  <div className="grid grid-cols-4 gap-1 text-xs">
                    <div className="font-medium text-muted-foreground">OJO</div>
                    <div className="font-medium text-muted-foreground">ESFERA</div>
                    <div className="font-medium text-muted-foreground">CIL.</div>
                    <div className="font-medium text-muted-foreground">EJE</div>
                    <div className="font-medium">OD</div>
                    <div>{selectedEntrega.medidas.cercaDerecho?.esfera || "—"}</div>
                    <div>{selectedEntrega.medidas.cercaDerecho?.cilindro || "—"}</div>
                    <div>{selectedEntrega.medidas.cercaDerecho?.eje || "—"}</div>
                    <div className="font-medium">OI</div>
                    <div>{selectedEntrega.medidas.cercaIzquierdo?.esfera || "—"}</div>
                    <div>{selectedEntrega.medidas.cercaIzquierdo?.cilindro || "—"}</div>
                    <div>{selectedEntrega.medidas.cercaIzquierdo?.eje || "—"}</div>
                  </div>
                </div>
              )}

              {/* DIP y ADD */}
              {(selectedEntrega.medidas.dip || selectedEntrega.medidas.add) && (
                <div className="flex gap-4 text-xs bg-muted/20 rounded-lg p-3">
                  {selectedEntrega.medidas.dip && (
                    <div>
                      <span className="text-muted-foreground">DIP:</span>
                      <span className="ml-1 font-medium">{selectedEntrega.medidas.dip} mm</span>
                    </div>
                  )}
                  {selectedEntrega.medidas.add && (
                    <div>
                      <span className="text-muted-foreground">ADD:</span>
                      <span className="ml-1 font-medium">{selectedEntrega.medidas.add}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Ruler className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
              <p>Este pedido no tiene medidas registradas</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm Entrega */}
      <AlertDialog open={!!confirmEntrega} onOpenChange={(open) => !open && !guardando && setConfirmEntrega(null)}>
        <AlertDialogContent className="max-h-[90vh] overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmar entrega?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmEntrega && (
                <>Vas a marcar el pedido de <span className="font-medium text-foreground">{confirmEntrega.clientName}</span> como entregado. Esta acción no se puede deshacer.</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirmEntrega && (confirmEntrega.lentes?.length ?? 0) > 0 && (
            <AccesoriosAlEntregar
              lentes={confirmEntrega.lentes || []}
              tiendaId={confirmEntrega.tiendaId}
              value={accesorios}
              onChange={setAccesorios}
              onSinRegistrados={setTiendaSinAccesorios}
            />
          )}
          {confirmEntrega && (
            <PagoAlEntregar
              total={confirmEntrega.total}
              pagado={confirmEntrega.montoPagado}
              saldo={saldoEntrega}
              puedeCobrar={puedeCobrar}
              cajaAbierta={cajaAbierta}
              value={pago}
              onChange={setPago}
              error={pagoCalculado.error}
            />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={guardando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={guardando || (cobrar && (!!pagoCalculado.error || !cajaAbierta))}
              onClick={(ev) => { ev.preventDefault(); void confirmarEntrega(); }}
            >
              {guardando ? "Guardando..." : cobrar ? "Entregar y cobrar" : "Sí, entregar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Entregar sin franela ni estuche */}
      <AlertDialog open={avisoSinAccesorios} onOpenChange={setAvisoSinAccesorios}>
        <AlertDialogContent className="sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Entregar sin franela ni estuche?</AlertDialogTitle>
            <AlertDialogDescription>
              No elegiste franela ni estuche para este pedido. Puedes entregarlo así o volver para elegirlos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver y elegir</AlertDialogCancel>
            <AlertDialogAction onClick={(ev) => { ev.preventDefault(); void confirmarEntrega(true); }}>
              Entregar sin accesorios
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}