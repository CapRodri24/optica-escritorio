import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, QrCode, Banknote, RefreshCw, ArrowUpDown, Calendar, Store, Users, TrendingUp, DollarSign, Package, Search, Printer, ChevronLeft, ChevronRight, XCircle, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useStore } from '@/context/StoreContext';
import { useAuth } from '@/context/AuthContext';
import { useEntregas } from '@/data/entregasStore';
import { cn } from '@/lib/utils';
import { descargar, hojasVenta, logoComoDataUrl, pdfVenta, type Ticket, prepararLogo } from '@/lib/tickets';
import { useImpresionPorHojas } from '@/components/ImpresionPorHojas';
import { useToast } from '@/hooks/use-toast';
import { useWebSocket } from '@/hooks/useWebSocket';
import {
  getVentas,
  getVentaById,
  getResumenVentas,
  getResumenClientes,
  getTiendas,
  anularVenta,
  Venta,
  SaleDetail,
  SaleDetailItem,
  ClienteResumen,
  ResumenVentas,
  Tienda,
  FiltrosVentas
} from '@/api/HistorialVentasApi';
import { getLogo } from '@/api/ConfiguracionApi';
import { getEntregaByVentaId } from '@/api/EntregasPendientesApi';

const ITEMS_PER_PAGE = 20;

type DateFilterType = "all" | "today" | "yesterday" | "thisWeek" | "lastWeek" | "thisMonth" | "lastMonth" | "specific" | "range";

let TIENDAS_DISPONIBLES: Tienda[] = [];

export default function SalesHistory() {
  const { selectedTienda, tiendaNombre } = useStore();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ventaFocus = searchParams.get("venta");
  const entregas = useEntregas();

  // ============================================
  // WEBSOCKET
  // ============================================
  const { isConnected, on } = useWebSocket();

  const getEntregaDeVenta = (codigoVenta: string) => entregas.find((e) => e.ventaId === codigoVenta);
  
  const [sales, setSales] = useState<Venta[]>([]);
  const { imprimirHojas, dialogo: dialogoHojas } = useImpresionPorHojas();
  const [saleDetail, setSaleDetail] = useState<SaleDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDetalle, setLoadingDetalle] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [dateFilterType, setDateFilterType] = useState<DateFilterType>("today");
  const [specificDate, setSpecificDate] = useState<Date>();
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [selectedMetodoPago, setSelectedMetodoPago] = useState<string>("all");
  const [sortConfig, setSortConfig] = useState<{direction: 'asc' | 'desc';}>({direction: 'desc'});
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [resumen, setResumen] = useState<ResumenVentas>({
    totalVentas: 0,
    totalEfectivo: 0,
    totalQR: 0,
    totalMixto: 0,
    cantidadVentas: 0
  });
  const [isResumenModalOpen, setIsResumenModalOpen] = useState(false);
  const [resumenFiltro, setResumenFiltro] = useState<"todos" | "efectivo" | "qr" | "mixto">("todos");
  const [resumenClientes, setResumenClientes] = useState<ClienteResumen[]>([]);
  const [tiendas, setTiendas] = useState<Tienda[]>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [debounceTimer, setDebounceTimer] = useState<NodeJS.Timeout | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isAnularModalOpen, setIsAnularModalOpen] = useState(false);
  const [ventaToAnular, setVentaToAnular] = useState<Venta | null>(null);
  const [transaccionesResumen, setTransaccionesResumen] = useState<any[]>([]);

  const adminStoreIds = user?.tiendaIds ?? (user?.tiendaId ? [user.tiendaId] : []);
  const showStoreSelector = user?.role === "Administrador" && adminStoreIds.length > 1;
  const isAdmin = user?.role === "Administrador" || user?.role === "Spider Admin";

  // ============================================
  // MOSTRAR ESTADO DE CONEXIÓN WEBSOCKET
  // ============================================
  useEffect(() => {
    if (!isConnected) {
      console.warn('⚠️ WebSocket no conectado - las actualizaciones en tiempo real no funcionarán');
    }
  }, [isConnected]);

  // Función para convertir una Venta a SaleDetail
  const convertVentaToSaleDetail = (venta: Venta): SaleDetail => {
    const items: SaleDetailItem[] = [];
    
    if (venta.lentes && venta.lentes.length > 0) {
      venta.lentes.forEach((lente, index) => {
        items.push({
          nombre: `Lente (${lente.tipo})`,
          cantidad: 1,
          precioUnitario: 0,
          subtotal: 0,
          esLente: true,
          grupo: `Lente ${index + 1}`,
          esTituloLente: true
        });
        
        if (lente.organico) {
          items.push({
            nombre: `Orgánico: ${lente.organico}`,
            cantidad: 1,
            precioUnitario: 0,
            subtotal: 0,
            esLente: true,
            grupo: `Lente ${index + 1}`
          });
        }
        
        if (lente.frame) {
          items.push({
            nombre: `Montura: ${lente.frame}`,
            cantidad: 1,
            precioUnitario: 0,
            subtotal: 0,
            esLente: true,
            grupo: `Lente ${index + 1}`
          });
        }
        
        if (lente.estuche) {
          items.push({
            nombre: `Estuche: ${lente.estuche}`,
            cantidad: 1,
            precioUnitario: 0,
            subtotal: 0,
            esLente: true,
            grupo: `Lente ${index + 1}`
          });
        }
        
        if (lente.franela) {
          items.push({
            nombre: `Franela: ${lente.franela}`,
            cantidad: 1,
            precioUnitario: 0,
            subtotal: 0,
            esLente: true,
            grupo: `Lente ${index + 1}`
          });
        }
        
        items.push({
          nombre: `Total Lente`,
          cantidad: 1,
          precioUnitario: lente.total || 0,
          subtotal: lente.total || 0,
          esLente: true,
          grupo: `Lente ${index + 1}`,
          esTotal: true
        });
      });
    }
    
    if (venta.productosAdicionales && venta.productosAdicionales.length > 0) {
      venta.productosAdicionales.forEach((producto) => {
        items.push({
          nombre: producto.nombre,
          cantidad: producto.cantidad || 1,
          precioUnitario: (producto.total || 0) / (producto.cantidad || 1),
          subtotal: producto.total || 0,
          esLente: false,
          grupo: 'Productos Adicionales'
        });
      });
    }
    
    return {
      id: venta.id,
      codigoVenta: venta.codigoVenta,
      fecha: venta.fecha,
      usuario: venta.usuario,
      subtotal: venta.subtotal || 0,
      descuento: venta.descuento || 0,
      motivoDescuento: venta.motivoDescuento || '',
      total: venta.total || 0,
      metodoPago: venta.metodoPago || 'efectivo',
      items: items,
      descripcionDescuento: '',
      clientName: venta.clientName || 'Venta Sin Cliente',
      clienteCelular: venta.clienteCelular || '',
      tiendaCelular: venta.tiendaCelular || '',
      tiendaId: venta.tiendaId || '',
      pagoEfectivo: venta.pagoEfectivo || 0,
      pagoQR: venta.pagoQR || 0
    };
  };

  useEffect(() => {
    const loadTiendas = async () => {
      try {
        const tiendasData = await getTiendas();
        TIENDAS_DISPONIBLES = tiendasData;
        setTiendas(tiendasData);
      } catch (error) {
        console.error("Error loading tiendas:", error);
      }
    };
    loadTiendas();
  }, []);

  const getTiendaNombre = (tiendaId: string) => {
    const tienda = TIENDAS_DISPONIBLES.find(t => t.id === tiendaId);
    return tienda ? tienda.nombre : "Sin tienda";
  };

  const getResumenProductos = (venta: Venta): string => {
    const partes = [];
    
    if (venta.lentes && venta.lentes.length > 0) {
      const tipos = venta.lentes.map((l: any) => `Lente ${l.tipo}`);
      partes.push(tipos.join(', '));
    }
    
    if (venta.productosAdicionales && venta.productosAdicionales.length > 0) {
      const adicionales = venta.productosAdicionales.map((p: any) => p.nombre);
      partes.push(adicionales.join(', '));
    }
    
    return partes.length > 0 ? partes.join(' + ') : "Sin productos";
  };

  // ============================================
  // GET VENTA DATA FOR PRINT (con medidas del API)
  // ============================================

  const getVentaDataForPrint = (
    venta: Venta,
    entregaOverride?: any | null
  ) => {
    const entregaLocal = getEntregaDeVenta(venta.codigoVenta);
    const entrega = entregaOverride || entregaLocal;
    
    let medidas = undefined;
    let accesorios = undefined;
    let sistemaLente = venta.lentes?.[0]?.tipo || 'No especificado';
    let materialName = venta.lentes?.[0]?.organico || 'No especificado';
    let frameName = venta.lentes?.[0]?.frame || 'No especificada';
    
    if (entrega) {
      medidas = entrega.medidas;
      accesorios = entrega.accesorios;
      if (entrega.sistemaLente) sistemaLente = entrega.sistemaLente;
      if (entrega.materialName) materialName = entrega.materialName;
      if (entrega.frameName) frameName = entrega.frameName;
    } else {
      accesorios = {
        franela: venta.lentes?.[0]?.franela || '',
        estuche: venta.lentes?.[0]?.estuche || ''
      };
    }

    const lentes = venta.lentes?.map((l: any) => ({
      tipo: l.tipo || 'No especificado',
      materialNombre: l.organico || 'Sin material',
      frameNombre: l.frame || '',
      frameCodigo: l.frame?.split(' - ')?.[0] || '',
      franela: l.franela || '',
      estuche: l.estuche || '',
      precioTotal: l.total || 0,
    })) || [];

    const productos = venta.productosAdicionales?.map((p: any) => ({
      nombre: p.nombre,
      precio: 0,
      cantidad: p.cantidad || 1,
    })) || [];
    
    return {
      codigoVenta: venta.codigoVenta,
      clientName: venta.clientName,
      clientPhone: venta.clienteCelular || entrega?.clientPhone || entrega?.clienteCelular || entrega?.clientCelular || '',
      tiendaCelular: venta.tiendaCelular || TIENDAS_DISPONIBLES.find(t => t.id === venta.tiendaId)?.celular || '',
      fechaVenta: venta.fecha,
      sistemaLente: sistemaLente,
      materialName: materialName,
      frameName: frameName,
      accesorios: accesorios,
      total: entrega ? entrega.total : venta.total,
      montoPagado: entrega ? entrega.montoPagado : (venta.pagoEfectivo || 0) + (venta.pagoQR || 0),
      subtotal: venta.subtotal,
      descuento: venta.descuento,
      tiendaNombre: getTiendaNombre(venta.tiendaId),
      registradoPor: venta.usuario,
      medidas: medidas,
      lentes: lentes,
      productos: productos,
      tiendaLogo: null,
    };
  };

  // ============================================
  // HANDLE PRINT - USANDO API EXISTENTE
  // ============================================

  const handlePrint = async (venta: Venta) => {
    try {
      // Obtener logo de la tienda
      let tiendaLogo = null;
      if (venta.tiendaId) {
        tiendaLogo = await getLogo(venta.tiendaId);
      }

      // Intentar obtener la entrega del store local primero
      let entrega = getEntregaDeVenta(venta.codigoVenta);

      // Si no está en el store, consultar el API por el ventaId
      // Solo ventas antiguas (sin medidas guardadas) necesitan pedir la entrega.
      if (!entrega && !venta.medidas && venta.lentes.length > 0 && venta.codigoVenta) {
        try {
          const entregaApi = await getEntregaByVentaId(venta.codigoVenta);
          if (entregaApi) {
            entrega = entregaApi as any;
          }
        } catch (err) {
          console.warn("No se pudo obtener entrega desde API:", err);
        }
      }
      
      // Medidas guardadas en la venta; en ventas antiguas, las de la entrega.
      const medidas = venta.medidas || (entrega as { medidas?: Ticket["medidas"] } | null)?.medidas || null;
      const ticket: Ticket = {
        codigo: venta.codigoVenta,
        fecha: venta.fecha,
        cliente: venta.clientName,
        clienteTelefono: venta.clienteCelular || '',
        tiendaNombre: venta.tiendaNombre || getTiendaNombre(venta.tiendaId),
        tiendaCelular: venta.tiendaCelular || '',
        tiendaFijo: venta.tiendaTelefonoFijo || '',
        tiendaLogo: logoComoDataUrl(tiendaLogo),
        medidas: venta.lentes.length > 0 ? medidas : null,
        intermedio: !!venta.intermedio,
        lentes: venta.lentes.map((l) => ({ tipo: l.tipo, organico: l.organico, montura: l.frame })),
        productos: venta.productosAdicionales.map((p) => ({ nombre: p.nombre, cantidad: p.cantidad, total: p.total })),
        subtotal: venta.subtotal,
        descuento: venta.descuento,
        total: venta.total,
        pagado: venta.pagadoPedido ?? venta.pagoEfectivo + venta.pagoQR,
        observacion: venta.observacion,
        usuario: venta.usuario,
      };
      await prepararLogo(ticket.tiendaLogo);
      if (window.innerWidth < 768) descargar(pdfVenta(ticket), ticket.codigo);
      else imprimirHojas(hojasVenta(ticket));   // cada hoja como trabajo aparte
    } catch (error) {
      console.error("Error al generar documento:", error);
      toast({
        title: "Error",
        description: "No se pudo generar el documento",
        variant: "destructive",
      });
    }
  };

  const handleAnularVenta = async (sale: Venta) => {
    setVentaToAnular(sale);
    setIsAnularModalOpen(true);
  };

  const confirmarAnularVenta = async () => {
    if (!ventaToAnular) return;

    try {
      setLoading(true);
      const result = await anularVenta(ventaToAnular.id);
      
      toast({
        title: "✅ Venta anulada",
        description: result.message || `La venta ${ventaToAnular.codigoVenta} fue anulada correctamente`,
      });
      
      setIsAnularModalOpen(false);
      setVentaToAnular(null);
      await filtrarVentas();
      
    } catch (error: any) {
      console.error("Error al anular venta:", error);
      toast({
        title: "❌ Error",
        description: error.message || "No se pudo anular la venta",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filtrarVentas = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const isSearching = searchTerm && searchTerm.trim() !== '';

      const filtros: FiltrosVentas = {
        searchTerm: searchTerm || undefined,
        selectedMetodoPago: selectedMetodoPago !== "all" ? selectedMetodoPago : undefined,
        sortDirection: sortConfig.direction,
      };

      if (!isSearching) {
        if (dateFilterType !== "all") {
          filtros.dateFilterType = dateFilterType;
        }

        if (specificDate && dateFilterType === "specific") {
          filtros.specificDate = format(specificDate, "yyyy-MM-dd");
        }

        if (startDate && endDate && dateFilterType === "range") {
          filtros.startDate = format(startDate, "yyyy-MM-dd");
          filtros.endDate = format(endDate, "yyyy-MM-dd");
        }
      }

      if (showStoreSelector && selectedTienda !== "todas") {
        filtros.tiendaId = selectedTienda;
      }

      const [ventasData, resumenData] = await Promise.all([
        getVentas(filtros),
        getResumenVentas(filtros)
      ]);

      setSales(ventasData);
      setResumen(resumenData);
      setCurrentPage(1);
    } catch (err) {
      setError('Error al filtrar las ventas');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, dateFilterType, selectedMetodoPago, sortConfig.direction, selectedTienda, specificDate, startDate, endDate, showStoreSelector]);

  // ============================================
  // WEBSOCKET - ESCUCHAR EVENTOS EN TIEMPO REAL
  // ============================================
  useEffect(() => {
    const unsubscribeNuevaVenta = on('nueva-venta', (data) => {
      console.log('📦 Nueva venta recibida via WebSocket:', data);
      toast({
        title: "🔄 Nueva venta registrada",
        description: `Código: ${data.codigoVenta} - Total: Bs. ${data.total?.toFixed(2) || '0.00'}`,
        duration: 3000,
      });
      filtrarVentas();
    });

    const unsubscribeVentaAnulada = on('venta-anulada', (data) => {
      console.log('🗑️ Venta anulada via WebSocket:', data);
      toast({
        title: "🗑️ Venta anulada",
        description: `Código: ${data.codigoVenta} - Motivo: ${data.motivo || 'Anulación'}`,
        variant: "destructive",
        duration: 3000,
      });
      filtrarVentas();
    });

    const unsubscribeRefresh = on('refresh', (data) => {
      if (data.module === 'historial-ventas' || data.module === 'nueva-venta') {
        console.log('🔄 Refresh recibido via WebSocket:', data);
        filtrarVentas();
      }
    });

    return () => {
      unsubscribeNuevaVenta();
      unsubscribeVentaAnulada();
      unsubscribeRefresh();
    };
  }, [on, filtrarVentas, toast]);

  const totalResumenClientes = useMemo(() => {
    let total = 0;
    transaccionesResumen.forEach((item) => {
      if (resumenFiltro === "todos") {
        total += (item.pagoEfectivo || 0) + (item.pagoQR || 0);
      } else if (resumenFiltro === "efectivo") {
        total += item.pagoEfectivo || 0;
      } else if (resumenFiltro === "qr") {
        total += item.pagoQR || 0;
      } else if (resumenFiltro === "mixto") {
        total += (item.pagoEfectivo || 0) + (item.pagoQR || 0);
      }
    });
    return total;
  }, [transaccionesResumen, resumenFiltro]);

  const paginatedSales = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return sales.slice(startIndex, endIndex);
  }, [sales, currentPage]);

  const totalPages = Math.ceil(sales.length / ITEMS_PER_PAGE);

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      goToPage(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      goToPage(currentPage + 1);
    }
  };

  const handleViewDetails = async (saleId: string) => {
    try {
      setLoadingDetalle(true);
      setIsDetailModalOpen(true);
      
      const ventaExistente = sales.find(s => s.id === saleId);
      
      if (ventaExistente) {
        const saleDetailData = convertVentaToSaleDetail(ventaExistente);
        setSaleDetail(saleDetailData);
        setLoadingDetalle(false);
        return;
      }
      
      const venta = await getVentaById(saleId);
      
      if (venta) {
        setSaleDetail(venta);
      } else {
        setError('No se encontró la venta');
      }
    } catch (err) {
      console.error('Error al cargar detalles:', err);
      setError('Error al cargar los detalles de la venta');
    } finally {
      setLoadingDetalle(false);
    }
  };

  const recargarTodo = () => {
    limpiarFiltros();
    navigate('/historial', { replace: true });
    setTimeout(() => {
      filtrarVentas();
    }, 100);
  };

  const limpiarFiltros = () => {
    setSearchTerm("");
    setDateFilterType("today");
    setSpecificDate(undefined);
    setStartDate(undefined);
    setEndDate(undefined);
    setSelectedMetodoPago("all");
  };

  const getDateFilterDescription = () => {
    if (searchTerm && searchTerm.trim() !== '') {
      return "🔍 Búsqueda activa";
    }
    
    switch (dateFilterType) {
      case "today":
        return "Hoy";
      case "yesterday":
        return "Ayer";
      case "thisWeek":
        return "Esta semana";
      case "lastWeek":
        return "Semana pasada";
      case "thisMonth":
        return "Este mes";
      case "lastMonth":
        return "Mes pasado";
      case "specific":
        return specificDate
          ? `Fecha: ${format(specificDate, "dd/MM/yyyy")}`
          : "Seleccionar fecha específica";
      case "range":
        return startDate && endDate
          ? `Rango: ${format(startDate, "dd/MM")} - ${format(endDate, "dd/MM/yyyy")}`
          : "Seleccionar rango de fechas";
      case "all":
        return "Todos los registros";
      default:
        return "Seleccionar filtro";
    }
  };

  const getMetodoPagoLabel = (metodo: string) => {
    switch (metodo?.toLowerCase()) {
      case 'efectivo':
        return 'Efectivo';
      case 'qr':
        return 'QR';
      case 'mixto':
        return 'Mixto';
      default:
        return metodo || 'Efectivo';
    }
  };

  const getMetodoPagoColor = (metodo: string) => {
    switch (metodo?.toLowerCase()) {
      case 'efectivo':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'qr':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'mixto':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      default:
        return '';
    }
  };

  const getMetodoPagoDisplayFromDetail = (sale: SaleDetail) => {
    if (sale.metodoPago?.toLowerCase() === 'mixto') {
      return 'Mixto';
    }
    return getMetodoPagoLabel(sale.metodoPago);
  };

  const renderMetodoPagoBadgeFromDetail = (sale: SaleDetail) => {
    const metodoLower = sale.metodoPago?.toLowerCase();
    if (metodoLower === 'mixto') {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <Badge className={cn(getMetodoPagoColor(sale.metodoPago))}>
            Mixto
          </Badge>
          <div className="text-xs text-muted-foreground flex gap-2">
            <span className="text-green-600">E: Bs. {Number(sale.pagoEfectivo || 0).toFixed(2)}</span>
            <span className="text-blue-600">QR: Bs. {Number(sale.pagoQR || 0).toFixed(2)}</span>
          </div>
        </div>
      );
    }
    
    return (
      <Badge className={cn(getMetodoPagoColor(sale.metodoPago))}>
        {getMetodoPagoDisplayFromDetail(sale)}
      </Badge>
    );
  };

  const handleSort = () => {
    const newDirection = sortConfig.direction === 'asc' ? 'desc' : 'asc';
    setSortConfig({ direction: newDirection });
  };

  const navigateToPagos = (codigoVenta: string) => {
    navigate(`/pagos?venta=${codigoVenta}`);
  };

  const navigateToEntregas = (codigoVenta: string) => {
    navigate(`/entregas?venta=${codigoVenta}`);
  };

  useEffect(() => {
    if (ventaFocus && ventaFocus.trim() !== '') {
      setSearchTerm(ventaFocus);
      setDateFilterType("all");
      setIsInitialLoad(false);
      
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        setDebounceTimer(null);
      }
      
      setTimeout(() => {
        filtrarVentas();
      }, 100);
    }
  }, [ventaFocus]);

  useEffect(() => {
    if (!ventaFocus && isInitialLoad) {
      setIsInitialLoad(false);
      setTimeout(() => {
        filtrarVentas();
      }, 100);
    }
  }, []);

  useEffect(() => {
    if (isInitialLoad) {
      return;
    }
    
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      setDebounceTimer(null);
    }
    
    const timer = setTimeout(() => {
      filtrarVentas();
    }, 500);
    
    setDebounceTimer(timer);
    
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [searchTerm]);

  useEffect(() => {
    if (isInitialLoad) {
      return;
    }

    if (searchTerm && searchTerm.trim() !== '') {
      return;
    }

    filtrarVentas();
  }, [
    dateFilterType, 
    specificDate, 
    startDate, 
    endDate, 
    selectedMetodoPago, 
    sortConfig.direction,
    selectedTienda,
  ]);

  useEffect(() => {
    const cargarTransaccionesResumen = async () => {
      try {
        const isSearching = searchTerm && searchTerm.trim() !== '';
        
        const filtros: FiltrosVentas = {
          searchTerm: searchTerm || undefined,
          selectedMetodoPago: selectedMetodoPago !== "all" ? selectedMetodoPago : undefined,
        };

        if (!isSearching && dateFilterType !== "all") {
          filtros.dateFilterType = dateFilterType;
        }

        if (showStoreSelector && selectedTienda !== "todas") {
          filtros.tiendaId = selectedTienda;
        }

        const ventasData = await getVentas(filtros);
        
        const transacciones = ventasData.map((venta: Venta) => ({
          id: venta.id,
          codigoVenta: venta.codigoVenta,
          clientName: venta.clientName || "Venta Sin Cliente",
          fecha: venta.fecha,
          pagoEfectivo: venta.pagoEfectivo || 0,
          pagoQR: venta.pagoQR || 0,
          total: venta.total,
          metodoPago: venta.metodoPago,
          usuario: venta.usuario,
          tiendaId: venta.tiendaId
        }));
        
        setTransaccionesResumen(transacciones);
      } catch (error) {
        console.error("Error loading transacciones resumen:", error);
      }
    };

    if (isResumenModalOpen) {
      cargarTransaccionesResumen();
    }
  }, [isResumenModalOpen, searchTerm, dateFilterType, selectedTienda, showStoreSelector, selectedMetodoPago]);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (isDetailModalOpen) {
        event.preventDefault();
        setIsDetailModalOpen(false);
        window.history.pushState(null, '', window.location.pathname);
      }
      if (isResumenModalOpen) {
        event.preventDefault();
        setIsResumenModalOpen(false);
        window.history.pushState(null, '', window.location.pathname);
      }
      if (isAnularModalOpen) {
        event.preventDefault();
        setIsAnularModalOpen(false);
        setVentaToAnular(null);
        window.history.pushState(null, '', window.location.pathname);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.history.pushState(null, '', window.location.pathname);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isDetailModalOpen, isResumenModalOpen, isAnularModalOpen]);

  const openResumenModal = () => {
    let filtro: "todos" | "efectivo" | "qr" | "mixto" = "todos";
    if (selectedMetodoPago === "efectivo") filtro = "efectivo";
    else if (selectedMetodoPago === "qr") filtro = "qr";
    else if (selectedMetodoPago === "mixto") filtro = "mixto";
    
    setResumenFiltro(filtro);
    window.history.pushState({ dialog: true }, '');
    setIsResumenModalOpen(true);
  };

  const openResumenModalConFiltro = (filtro: "todos" | "efectivo" | "qr" | "mixto") => {
    setResumenFiltro(filtro);
    window.history.pushState({ dialog: true }, '');
    setIsResumenModalOpen(true);
  };

  const getMetodoPagoDisplay = (sale: Venta) => {
    if (sale.metodoPago?.toLowerCase() === 'mixto') {
      return 'Mixto';
    }
    return getMetodoPagoLabel(sale.metodoPago);
  };

  const renderMetodoPagoBadge = (sale: Venta) => {
    if (sale.metodoPago?.toLowerCase() === 'mixto') {
      return (
        <div className="flex flex-col items-start gap-0.5">
          <Badge className={cn(getMetodoPagoColor(sale.metodoPago))}>
            Mixto
          </Badge>
          <div className="text-xs text-muted-foreground flex gap-2">
            <span className="text-green-600">E: Bs. {Number(sale.pagoEfectivo || 0).toFixed(2)}</span>
            <span className="text-blue-600">QR: Bs. {Number(sale.pagoQR || 0).toFixed(2)}</span>
          </div>
        </div>
      );
    }
    
    return (
      <Badge className={cn(getMetodoPagoColor(sale.metodoPago))}>
        {getMetodoPagoDisplay(sale)}
      </Badge>
    );
  };

  // ============================================
  // FUNCIÓN RENDERIZAR DETALLE DE PRODUCTOS
  // ============================================
  const renderProductDetails = (saleDetail: SaleDetail) => {
    if (!saleDetail.items || saleDetail.items.length === 0) {
      return (
        <tr key="no-products">
          <td colSpan={2} className="p-3 text-center text-muted-foreground">
            No hay productos en esta venta
          </td>
        </tr>
      );
    }

    const itemsWithoutTotals = saleDetail.items.filter(item => !item.esTotal);
    
    if (itemsWithoutTotals.length === 0) {
      return (
        <tr key="no-products">
          <td colSpan={2} className="p-3 text-center text-muted-foreground">
            No hay productos en esta venta
          </td>
        </tr>
      );
    }

    const groupedItems: { [key: string]: SaleDetailItem[] } = {};
    
    itemsWithoutTotals.forEach((item) => {
      const group = item.grupo || 'Otros';
      if (!groupedItems[group]) {
        groupedItems[group] = [];
      }
      groupedItems[group].push(item);
    });

    const groupTotals: { [key: string]: number } = {};
    saleDetail.items.forEach((item) => {
      if (item.esTotal && item.grupo) {
        groupTotals[item.grupo] = item.subtotal || 0;
      }
    });

    const groupEntries = Object.keys(groupedItems).sort((a, b) => {
      if (a === 'Productos Adicionales') return 1;
      if (b === 'Productos Adicionales') return -1;
      const numA = parseInt(a.match(/\d+/)?.[0] || '0');
      const numB = parseInt(b.match(/\d+/)?.[0] || '0');
      return numA - numB;
    });

    let groupCounter = 0;

    return groupEntries.map((group) => {
      groupCounter++;
      const groupKey = `group-${group}-${groupCounter}`;
      
      const items = groupedItems[group];
      const isProductosAdicionales = group === 'Productos Adicionales';
      
      let totalCantidad = 0;
      if (isProductosAdicionales) {
        items.forEach(item => {
          totalCantidad += (item.cantidad || 1);
        });
      }

      const tituloItem = items.find(item => (item as any).esTituloLente);
      
      const caracteristicas = items.filter(item => !(item as any).esTituloLente);

      return (
        <React.Fragment key={groupKey}>
          <tr key={`${groupKey}-header`}>
            <td colSpan={2} className="p-2 bg-primary/5">
              {isProductosAdicionales ? (
                <span className="font-medium text-sm">
                  Productos Adicionales
                  <span className="ml-2 text-muted-foreground font-normal">
                    Cantidad: {totalCantidad}
                  </span>
                </span>
              ) : (
                <span className="font-medium text-sm">
                  {tituloItem ? tituloItem.nombre : group}
                </span>
              )}
            </td>
          </tr>
          
          {isProductosAdicionales ? (
            caracteristicas.map((item, itemIndex) => {
              const itemKey = `${groupKey}-item-${itemIndex}`;
              return (
                <tr key={itemKey} className="border-t">
                  <td className="p-3 pl-6" colSpan={2}>
                    <p className="text-sm">
                      {item.nombre}
                      {item.cantidad > 1 && (
                        <span className="ml-2 text-muted-foreground text-xs">
                          (x{item.cantidad})
                        </span>
                      )}
                    </p>
                  </td>
                </tr>
              );
            })
          ) : (
            caracteristicas.map((item, itemIndex) => {
              const itemKey = `${groupKey}-item-${itemIndex}`;
              return (
                <tr key={itemKey} className="border-t">
                  <td className="p-3 pl-6" colSpan={2}>
                    <p className="text-sm">{item.nombre}</p>
                  </td>
                </tr>
              );
            })
          )}
          
          {(groupTotals[group] || 0) > 0 && (
            <tr key={`${groupKey}-total`} className="border-t border-primary/20 bg-primary/5">
              <td colSpan={1} className="p-2 text-right font-medium">
                {isProductosAdicionales ? 'Total Productos Adicionales:' : `Total ${tituloItem ? tituloItem.nombre : group}:`}
              </td>
              <td className="p-2 text-right font-bold text-primary">
                Bs. {(groupTotals[group] || 0).toFixed(2)}
              </td>
            </tr>
          )}
        </React.Fragment>
      );
    });
  };

  const getDetalleTransaccion = (item: any) => {
    const efectivo = item.pagoEfectivo || 0;
    const qr = item.pagoQR || 0;
    const esMixto = efectivo > 0 && qr > 0;
    
    if (esMixto) {
      return `Mixto (E: ${efectivo.toFixed(2)} | QR: ${qr.toFixed(2)})`;
    } else if (efectivo > 0) {
      return 'Efectivo';
    } else if (qr > 0) {
      return 'QR';
    }
    return 'Sin pago';
  };

  const getMontoMostrar = (item: any, filtro: string) => {
    if (filtro === "todos") {
      return (item.pagoEfectivo || 0) + (item.pagoQR || 0);
    } else if (filtro === "efectivo") {
      return item.pagoEfectivo || 0;
    } else if (filtro === "qr") {
      return item.pagoQR || 0;
    } else if (filtro === "mixto") {
      return (item.pagoEfectivo || 0) + (item.pagoQR || 0);
    }
    return 0;
  };

  const getNombreFiltro = () => {
    if (resumenFiltro === "todos") return "Todos los métodos de pago";
    if (resumenFiltro === "efectivo") return "Solo Efectivo";
    if (resumenFiltro === "qr") return "Solo QR";
    if (resumenFiltro === "mixto") return "Solo Mixtos";
    return "";
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* INDICADOR DE WEBSOCKET */}
      <div className="flex items-center justify-end">
        <div className={cn(
          "flex items-center gap-2 text-xs px-3 py-1 rounded-full",
          isConnected ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
        )}>
          <span className={cn(
            "w-2 h-2 rounded-full",
            isConnected ? "bg-green-500 animate-pulse" : "bg-red-500"
          )} />
          {isConnected ? "Tiempo real activo" : "Sin conexión en tiempo real"}
        </div>
      </div>

      {/* Modal de confirmación para anular venta */}
      <Dialog open={isAnularModalOpen} onOpenChange={(open) => {
        setIsAnularModalOpen(open);
        if (!open) setVentaToAnular(null);
      }}>
        <DialogContent className="w-[95vw] max-w-[450px]">
          <DialogHeader>
            <div className="flex items-center gap-3 text-red-600">
              <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <DialogTitle className="text-xl">⚠️ Anular Venta</DialogTitle>
            </div>
          </DialogHeader>
          
          <DialogDescription className="sr-only">
            Confirmación de anulación de venta
          </DialogDescription>

          {ventaToAnular && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                ¿Estás seguro de que deseas <span className="font-bold text-red-600">ANULAR</span> la venta?
              </p>
              
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-500">Código:</span>
                  <span className="text-sm font-bold text-gray-900">{ventaToAnular.codigoVenta}</span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-sm font-medium text-gray-500">Cliente:</span>
                  <span className="text-sm text-gray-700">{ventaToAnular.clientName}</span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-sm font-medium text-gray-500">Total:</span>
                  <span className="text-sm font-bold text-red-600">Bs. {Number(ventaToAnular.total).toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-sm font-medium text-gray-500">Método:</span>
                  <span className="text-sm">{getMetodoPagoDisplay(ventaToAnular)}</span>
                </div>
                {ventaToAnular.metodoPago?.toLowerCase() === 'mixto' && (
                  <div className="mt-2 text-xs text-gray-500 border-t border-gray-200 pt-2">
                    <span className="text-green-600">Efectivo: Bs. {Number(ventaToAnular.pagoEfectivo).toFixed(2)}</span>
                    {' | '}
                    <span className="text-blue-600">QR: Bs. {Number(ventaToAnular.pagoQR).toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-sm text-red-700 font-medium">Esta acción realizará:</p>
                <div className="text-xs text-red-600 mt-2 space-y-1">
                  <div className="flex items-start gap-2">
                    <span className="text-red-500">•</span>
                    <span>Reingresará el stock de los materiales</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-red-500">•</span>
                    <span>Eliminará la venta y sus detalles</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-red-500">•</span>
                    <span>Eliminará el pedido completo</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-red-500">•</span>
                    <span>Revertirá los movimientos de caja</span>
                  </div>
                </div>
                <p className="text-xs font-bold text-red-700 mt-2">⚠️ Esta acción NO SE PUEDE DESHACER</p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 mt-4">
            <Button 
              variant="outline" 
              onClick={() => {
                setIsAnularModalOpen(false);
                setVentaToAnular(null);
              }}
            >
              Cancelar
            </Button>
            <Button 
              variant="destructive" 
              onClick={confirmarAnularVenta}
              disabled={loading}
              className="gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Anulando...
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" />
                  Sí, Anular Venta
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de detalles de venta */}
      <Dialog open={isDetailModalOpen} onOpenChange={(open) => setIsDetailModalOpen(open)}>
        <DialogContent className="w-[95vw] max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalles de la venta</DialogTitle>
            <DialogDescription>
              Información detallada de la transacción
            </DialogDescription>
          </DialogHeader>

          {loadingDetalle ? (
            <div className="flex flex-col items-center justify-center py-12">
              <RefreshCw className="h-8 w-8 animate-spin text-primary mb-4" />
              <p className="text-muted-foreground">Cargando detalles de la venta...</p>
            </div>
          ) : saleDetail && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="font-semibold mb-2">Información General</h3>
                  <div className="space-y-1 text-sm">
                    <p>
                      <span className="font-medium">Código Venta:</span>{" "}
                      {saleDetail.codigoVenta}
                    </p>
                    <p>
                      <span className="font-medium">Fecha:</span>{" "}
                      {new Date(saleDetail.fecha).toLocaleString('es-BO', {
                        dateStyle: 'medium',
                        timeStyle: 'short'
                      })}
                    </p>
                    <p>
                      <span className="font-medium">Cliente:</span>{" "}
                      {saleDetail.clientName || "Venta Sin Cliente"}
                    </p>
                    <p>
                      <span className="font-medium">Usuario:</span>{" "}
                      {saleDetail.usuario}
                    </p>
                    <p>
                      <span className="font-medium">Tienda:</span>{" "}
                      {getTiendaNombre(saleDetail.tiendaId)}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Información de Pago</h3>
                  <div className="space-y-1 text-sm">
                    <p>
                      <span className="font-medium">Subtotal:</span> Bs.{" "}
                      {Number(saleDetail.subtotal).toFixed(2)}
                    </p>
                    <p>
                      <span className="font-medium">Descuento:</span> Bs.{" "}
                      {saleDetail.descuento ? Number(saleDetail.descuento).toFixed(2) : "0.00"}
                    </p>
                    <p className="text-lg font-semibold text-primary">
                      <span className="font-medium">Total:</span> Bs.{" "}
                      {Number(saleDetail.total).toFixed(2)}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">Método de pago:</span>
                      {renderMetodoPagoBadgeFromDetail(saleDetail)}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Productos Vendidos</h3>
                <div className="border rounded-md overflow-hidden">
                  <table className="w-full">
                    <tbody>
                      {renderProductDetails(saleDetail)}
                    </tbody>
                    <tfoot className="border-t-2 border-primary">
                      <tr>
                        <td className="p-3 text-right font-bold text-lg">
                          Total Productos:
                        </td>
                        <td className="p-3 text-right font-bold text-lg text-primary">
                          Bs. {saleDetail.items?.filter(item => !item.esTotal && !(item as any).esTituloLente).reduce((sum, item) => sum + (item.subtotal || 0), 0).toFixed(2) || "0.00"}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

                {saleDetail.descuento > 0 && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                    <h3 className="font-semibold mb-2 text-yellow-800">
                      Información de Descuento
                    </h3>
                    <div className="space-y-2">
                      <p className="text-sm text-yellow-700">
                        <span className="font-medium">Monto del descuento:</span>{" "}
                        Bs. {Number(saleDetail.descuento).toFixed(2)}
                      </p>
                      {saleDetail.motivoDescuento ? (
                        <p className="text-sm text-yellow-700">
                          <span className="font-medium">Motivo:</span>{" "}
                          {saleDetail.motivoDescuento}
                        </p>
                      ) : (
                        <p className="text-sm text-yellow-700 italic">
                          No hay motivo registrado para este descuento.
                        </p>
                      )}
                    </div>
                  </div>
                )}

              <div className="border-t pt-4">
                <div className="flex justify-end">
                  <div className="w-64 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal:</span>
                      <span>Bs. {Number(saleDetail.subtotal).toFixed(2)}</span>
                    </div>
                    {saleDetail.descuento > 0 && (
                      <div className="flex justify-between text-sm text-yellow-700">
                        <span>Descuento:</span>
                        <span>- Bs. {Number(saleDetail.descuento).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-lg font-bold border-t pt-2">
                      <span>Total:</span>
                      <span>Bs. {Number(saleDetail.total).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end mt-4">
            <Button variant="outline" onClick={() => setIsDetailModalOpen(false)}>
              Cerrar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Resumen */}
      <Dialog open={isResumenModalOpen} onOpenChange={(open) => {
        setIsResumenModalOpen(open);
        if (!open) {
          setTransaccionesResumen([]);
        }
      }}>
        <DialogContent className="w-[95vw] max-w-[650px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Resumen de Transacciones</DialogTitle>
            <DialogDescription>
              {getNombreFiltro()}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {transaccionesResumen.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No hay transacciones para mostrar
              </div>
            ) : (
              <>
                <div className="border rounded-md overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-3 text-sm font-medium">#</th>
                        <th className="text-left p-3 text-sm font-medium">Cliente</th>
                        <th className="text-right p-3 text-sm font-medium">Monto Pagado</th>
                        <th className="text-left p-3 text-sm font-medium">Detalle</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const transaccionesFiltradas = transaccionesResumen.filter(item => {
                          if (resumenFiltro === "todos") return true;
                          if (resumenFiltro === "efectivo") return (item.pagoEfectivo || 0) > 0;
                          if (resumenFiltro === "qr") return (item.pagoQR || 0) > 0;
                          if (resumenFiltro === "mixto") return (item.pagoEfectivo || 0) > 0 && (item.pagoQR || 0) > 0;
                          return false;
                        });

                        return transaccionesFiltradas.map((item, index) => {
                          const montoMostrar = getMontoMostrar(item, resumenFiltro);
                          if (montoMostrar === 0) return null;

                          const detalle = getDetalleTransaccion(item);
                          const esMixto = (item.pagoEfectivo || 0) > 0 && (item.pagoQR || 0) > 0;

                          return (
                            <tr key={`trans-${index}-${item.id}`} className="border-t hover:bg-muted/50">
                              <td className="p-3 text-sm text-muted-foreground">{index + 1}</td>
                              <td className="p-3 font-medium">{item.clientName}</td>
                              <td className="p-3 text-right font-bold text-primary">
                                Bs. {montoMostrar.toFixed(2)}
                              </td>
                              <td className="p-3 text-sm">
                                {esMixto ? (
                                  <span className="text-purple-600">
                                    Mixto (E: {(item.pagoEfectivo || 0).toFixed(2)} | QR: {(item.pagoQR || 0).toFixed(2)})
                                  </span>
                                ) : (item.pagoEfectivo || 0) > 0 ? (
                                  <span className="text-green-600">Efectivo</span>
                                ) : (item.pagoQR || 0) > 0 ? (
                                  <span className="text-blue-600">QR</span>
                                ) : (
                                  <span className="text-muted-foreground">Sin pago</span>
                                )}
                              </td>
                            </tr>
                          );
                        }).filter(Boolean);
                      })()}
                    </tbody>
                    <tfoot className="border-t-2 border-primary">
                      <tr>
                        <td colSpan={2} className="p-3 font-bold text-lg text-right">
                          Total General:
                        </td>
                        <td className="p-3 text-right font-bold text-lg text-primary">
                          Bs. {totalResumenClientes.toFixed(2)}
                        </td>
                        <td className="p-3"></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="text-sm text-muted-foreground">
                  {transaccionesResumen.filter(item => {
                    if (resumenFiltro === "todos") return true;
                    if (resumenFiltro === "efectivo") return (item.pagoEfectivo || 0) > 0;
                    if (resumenFiltro === "qr") return (item.pagoQR || 0) > 0;
                    if (resumenFiltro === "mixto") return (item.pagoEfectivo || 0) > 0 && (item.pagoQR || 0) > 0;
                    return false;
                  }).length} transacciones
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end mt-4">
            <Button variant="outline" onClick={() => setIsResumenModalOpen(false)}>
              Cerrar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Historial de Ventas</h1>
          <p className="text-muted-foreground text-sm md:text-base">
            Todas las ventas registradas
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-3 md:gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3">
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <QrCode className="h-5 w-5 md:h-6 md:w-6 text-primary" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Total QR</p>
                <p className="text-lg md:text-2xl font-bold">{resumen.totalQR.toFixed(2)} Bs</p>
                <Button 
                  variant="link" 
                  className="text-xs p-0 h-auto text-primary"
                  onClick={() => openResumenModalConFiltro("qr")}
                >
                  Ver transacciones
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
                <Banknote className="h-5 w-5 md:h-6 md:w-6 text-green-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Total Efectivo</p>
                <p className="text-lg md:text-2xl font-bold">{resumen.totalEfectivo.toFixed(2)} Bs</p>
                <Button 
                  variant="link" 
                  className="text-xs p-0 h-auto text-primary"
                  onClick={() => openResumenModalConFiltro("efectivo")}
                >
                  Ver transacciones
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                <span className="text-blue-500 font-bold text-sm md:text-base">Bs</span>
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Total General</p>
                <p className="text-lg md:text-2xl font-bold">{resumen.totalVentas.toFixed(2)} Bs</p>
                <Button 
                  variant="link" 
                  className="text-xs p-0 h-auto text-primary"
                  onClick={() => openResumenModalConFiltro("todos")}
                >
                  Ver transacciones
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros y búsqueda */}
      <Card>
        <CardContent className="pt-4 md:pt-6">
          <div className="flex flex-col gap-3 md:gap-4">
            <div className="flex flex-row items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input 
                  placeholder="Buscar..." 
                  value={searchTerm} 
                  onChange={(e) => {
                    const texto = e.target.value;
                    setSearchTerm(texto);
                    if (ventaFocus && texto === '') {
                      navigate('/historial', { replace: true });
                    }
                  }}
                  className={cn(
                    "pl-9 h-9 text-sm",
                    searchTerm && searchTerm.trim() !== '' && "border-blue-400 focus-visible:ring-blue-400 bg-blue-50/50"
                  )}
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Popover open={showDateFilter} onOpenChange={setShowDateFilter}>
                  <PopoverTrigger asChild>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className={cn(
                        "h-9 px-2.5",
                        searchTerm && searchTerm.trim() !== '' && "border-blue-400 bg-blue-50/50 text-blue-600"
                      )}
                    >
                      <Calendar className="h-4 w-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[280px] p-3" align="start">
                    <div className="space-y-3">
                      {searchTerm && searchTerm.trim() !== '' && (
                        <div className="bg-blue-50 border border-blue-200 rounded-md p-2 text-xs text-blue-700">
                          <p className="font-medium">🔍 Búsqueda activa</p>
                          <p className="text-xs text-blue-600">Los filtros de fecha están desactivados</p>
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label className="text-xs">Tipo de filtro</Label>
                        <Select 
                          value={dateFilterType} 
                          onValueChange={(v) => setDateFilterType(v as DateFilterType)}
                          disabled={!!(searchTerm && searchTerm.trim() !== '')}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Todos</SelectItem>
                            <SelectItem value="today">Hoy</SelectItem>
                            <SelectItem value="yesterday">Ayer</SelectItem>
                            <SelectItem value="thisWeek">Esta semana</SelectItem>
                            <SelectItem value="lastWeek">Semana pasada</SelectItem>
                            <SelectItem value="thisMonth">Este mes</SelectItem>
                            <SelectItem value="lastMonth">Mes pasado</SelectItem>
                            <SelectItem value="specific">Fecha específica</SelectItem>
                            <SelectItem value="range">Rango</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {dateFilterType === "specific" && (
                        <div className="space-y-2">
                          <Label className="text-xs">Fecha</Label>
                          <CalendarComponent
                            mode="single"
                            selected={specificDate}
                            onSelect={setSpecificDate}
                            className="rounded-md border"
                          />
                        </div>
                      )}

                      {dateFilterType === "range" && (
                        <div className="space-y-2">
                          <Label className="text-xs">Toca el primer y el último día</Label>
                          <CalendarComponent
                            mode="range"
                            selected={{ from: startDate, to: endDate }}
                            onSelect={(r) => { setStartDate(r?.from); setEndDate(r?.to); }}
                            className="rounded-md border"
                          />
                        </div>
                      )}

                      <Button 
                        className="w-full h-8 text-sm" 
                        onClick={() => setShowDateFilter(false)}
                      >
                        Aplicar
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>

                <Select
                  value={selectedMetodoPago}
                  onValueChange={setSelectedMetodoPago}
                >
                  <SelectTrigger className="w-[110px] h-9 text-xs">
                    <SelectValue placeholder="Método" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="efectivo">Efectivo</SelectItem>
                    <SelectItem value="qr">QR</SelectItem>
                    <SelectItem value="mixto">Mixtos</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={recargarTodo}
                  title="Recargar datos"
                  disabled={loading}
                  className="h-9 w-9 p-0"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </Button>

                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={openResumenModal}
                  className="h-9 px-2.5 hidden sm:flex"
                >
                  <Users className="h-4 w-4 mr-1.5" />
                  Resumen
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={openResumenModal}
                  className="h-9 w-9 p-0 sm:hidden"
                >
                  <Users className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="md:hidden flex items-center gap-2 text-xs text-muted-foreground overflow-x-auto">
              {selectedMetodoPago !== "all" && (
                <Badge variant="outline" className="text-xs whitespace-nowrap">
                  {getMetodoPagoLabel(selectedMetodoPago)}
                </Badge>
              )}
              {searchTerm && searchTerm.trim() !== '' && (
                <Badge variant="outline" className="text-xs whitespace-nowrap bg-blue-50 text-blue-600">
                  🔍 {searchTerm}
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Estado de carga */}
      {loading && (
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="flex justify-center items-center gap-2">
              <RefreshCw className="h-5 w-5 animate-spin" />
              <span>Cargando ventas...</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error */}
      {error && !loading && (
        <Card>
          <CardContent className="pt-6 text-center text-red-500">
            {error}
          </CardContent>
        </Card>
      )}

      {/* Mobile Cards */}
      {!loading && !error && (
        <div className="grid gap-3 md:hidden">
          {paginatedSales.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-muted-foreground">
                No hay ventas para mostrar
              </CardContent>
            </Card>
          ) : (
            paginatedSales.map((sale) => {
              const entrega = getEntregaDeVenta(sale.codigoVenta);
              const pagado = entrega ? entrega.montoPagado : (sale.pagoEfectivo || 0) + (sale.pagoQR || 0);
              const saldo = (entrega ? entrega.total : sale.total) - pagado;
              const numPagos = entrega ? entrega.pagos.length : 0;
              const estadoEntrega = entrega ? entrega.estadoEntrega : "Pendiente";
              const montoTransaccion = (sale.pagoEfectivo || 0) + (sale.pagoQR || 0);
              
              return (
                <Card key={`card-${sale.id}`} className="transition-colors">
                  <CardContent className="pt-4">
                    <div className="flex justify-between items-start mb-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-xs text-muted-foreground">{sale.codigoVenta}</p>
                        <p className="font-medium">{getResumenProductos(sale)}</p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(sale.fecha), 'dd MMM yyyy, HH:mm', { locale: es })}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Cliente: {sale.clientName}
                        </p>
                        {showStoreSelector && selectedTienda === "todas" && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Store className="w-3 h-3" />
                            {getTiendaNombre(sale.tiendaId)}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 ml-2">
                        {renderMetodoPagoBadge(sale)}
                      </div>
                    </div>
                    <div className="flex justify-between items-center mt-3">
                      <div className="text-sm text-muted-foreground truncate">
                        @{sale.usuario}
                      </div>
                      <p className="font-bold shrink-0 ml-2">{Number(sale.total).toFixed(2)} Bs</p>
                    </div>
                    <div className="grid grid-cols-3 gap-1 mt-2 text-xs">
                      <div className="bg-primary/5 rounded p-1 text-center">
                        <p className="text-muted-foreground">Monto</p>
                        <p className="font-bold text-primary">{montoTransaccion.toFixed(2)} Bs</p>
                      </div>
                      <div className="bg-green-50 rounded p-1 text-center">
                        <p className="text-muted-foreground">Pagado</p>
                        <p className="font-bold text-green-600">{pagado.toFixed(2)} Bs</p>
                      </div>
                      <div className={cn("rounded p-1 text-center", saldo > 0 ? "bg-red-50" : "bg-muted")}>
                        <p className="text-muted-foreground">Saldo</p>
                        <p className={cn("font-bold", saldo > 0 ? "text-red-600" : "text-muted-foreground")}>
                          {saldo > 0 ? `${saldo.toFixed(2)} Bs` : "Sin saldo"}
                        </p>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 text-center">
                      {numPagos} pago(s) · Entrega: {estadoEntrega}
                    </div>
                    <div className="flex justify-center gap-2 mt-3 flex-wrap">
                      <Button size="sm" variant="outline" className="w-10 h-10 p-0" onClick={() => handleViewDetails(sale.id)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" className="w-10 h-10 p-0" onClick={() => navigateToPagos(sale.codigoVenta)}>
                        <DollarSign className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" className="w-10 h-10 p-0" onClick={() => navigateToEntregas(sale.codigoVenta)}>
                        <Package className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" className="w-10 h-10 p-0" onClick={() => handlePrint(sale)}>
                        <Printer className="h-4 w-4" />
                      </Button>
                      {isAdmin && (
                        <Button 
                          size="sm" 
                          variant="destructive" 
                          className="w-10 h-10 p-0" 
                          onClick={() => handleAnularVenta(sale)}
                          title="Anular venta"
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Desktop Table */}
      {!loading && !error && (
        <Card className="hidden md:block">
          <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
            <CardTitle>Registro de Ventas</CardTitle>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">
                Mostrando {paginatedSales.length > 0 ? ((currentPage - 1) * ITEMS_PER_PAGE) + 1 : 0} - {Math.min(currentPage * ITEMS_PER_PAGE, sales.length)} de {sales.length}
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-0">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium text-sm">Código</th>
                    <th 
                      className="text-left py-3 px-2 font-medium text-sm cursor-pointer hover:text-primary"
                      onClick={handleSort}>
                        <div className="flex items-center gap-1">
                          Fecha
                          <ArrowUpDown className="h-4 w-4" />
                        </div>
                    </th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Cliente</th>
                    {showStoreSelector && selectedTienda === "todas" && (
                      <th className="text-left py-3 px-2 font-medium text-sm">Tienda</th>
                    )}
                    <th className="text-left py-3 px-2 font-medium text-sm">Items</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Usuario</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Método de Pago</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Subtotal</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Descuento</th>
                    <th className="text-right py-3 px-2 font-medium text-sm">Total</th>
                    <th className="text-right py-3 px-2 font-medium text-sm font-bold text-primary border-x border-primary/20 bg-primary/5">Monto Pagado</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedSales.length === 0 ? (
                    <tr>
                      <td colSpan={showStoreSelector && selectedTienda === "todas" ? 12 : 11} className="py-8 text-center text-muted-foreground">
                        No hay ventas para mostrar
                      </td>
                    </tr>
                  ) : (
                    paginatedSales.map((sale) => {
                      const entrega = getEntregaDeVenta(sale.codigoVenta);
                      const pagado = entrega ? entrega.montoPagado : (sale.pagoEfectivo || 0) + (sale.pagoQR || 0);
                      const saldo = (entrega ? entrega.total : sale.total) - pagado;
                      const numPagos = entrega ? entrega.pagos.length : 0;
                      const estadoEntrega = entrega ? entrega.estadoEntrega : "Pendiente";
                      const montoTransaccion = (sale.pagoEfectivo || 0) + (sale.pagoQR || 0);
                      
                      return (
                        <tr key={`row-${sale.id}`} className="border-b last:border-0">
                          <td className="py-3 px-2 text-sm font-mono">{sale.codigoVenta}</td>
                          <td className="py-3 px-2 text-sm">
                            {format(new Date(sale.fecha), 'dd MMM yyyy, HH:mm', { locale: es })}
                          </td>
                          <td className="py-3 px-2 text-sm">{sale.clientName}</td>
                          {showStoreSelector && selectedTienda === "todas" && (
                            <td className="py-3 px-2 text-sm">
                              <Badge variant="outline" className="text-xs">
                                {getTiendaNombre(sale.tiendaId)}
                              </Badge>
                            </td>
                          )}
                          <td className="py-3 px-2 text-sm">{getResumenProductos(sale)}</td>
                          <td className="py-3 px-2 text-sm">@{sale.usuario}</td>
                          <td className="py-3 px-2">
                            {renderMetodoPagoBadge(sale)}
                          </td>
                          <td className="py-3 px-2 text-sm">{Number(sale.subtotal).toFixed(2)} Bs</td>
                          <td className="py-3 px-2 text-sm">
                            {sale.descuento ? (
                              <span className="bg-red-50 text-red-600 px-2 py-1 rounded">
                                {Number(sale.descuento).toFixed(2)} Bs
                              </span>
                            ) : (
                              <span className="text-muted-foreground">N/A</span>
                            )}
                          </td>
                          <td className="py-3 px-2 text-right font-medium">
                            {Number(sale.total).toFixed(2)} Bs
                          </td>
                          <td className="py-3 px-2 text-right font-bold text-primary border-x border-primary/20 bg-primary/5">
                            {montoTransaccion.toFixed(2)} Bs
                          </td>
                          <td className="py-3 px-2 text-right">
                            <div className="flex justify-end gap-1 flex-wrap">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => handleViewDetails(sale.id)}
                                disabled={loading}
                                title="Ver detalle de la venta"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => navigateToPagos(sale.codigoVenta)}
                                title="Ir a Pagos de esta venta"
                              >
                                <DollarSign className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => navigateToEntregas(sale.codigoVenta)}
                                title="Ir a Entregas de esta venta"
                              >
                                <Package className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handlePrint(sale)}
                                title="Imprimir venta"
                              >
                                <Printer className="h-4 w-4" />
                              </Button>
                              {isAdmin && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleAnularVenta(sale)}
                                  title="Anular venta"
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                >
                                  <XCircle className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Paginación */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between flex-wrap gap-4 pt-4 border-t mt-4">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToPreviousPage}
                    disabled={currentPage === 1}
                    className="h-8"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Anterior
                  </Button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNumber;
                      if (totalPages <= 5) {
                        pageNumber = i + 1;
                      } else if (currentPage <= 3) {
                        pageNumber = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNumber = totalPages - 4 + i;
                      } else {
                        pageNumber = currentPage - 2 + i;
                      }
                      
                      const uniqueKey = `page-btn-${pageNumber}-${i}`;
                      
                      return (
                        <Button
                          key={uniqueKey}
                          variant={currentPage === pageNumber ? "default" : "outline"}
                          size="sm"
                          onClick={() => goToPage(pageNumber)}
                          className={cn(
                            "h-8 w-8",
                            currentPage === pageNumber && "pointer-events-none"
                          )}
                        >
                          {pageNumber}
                        </Button>
                      );
                    })}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToNextPage}
                    disabled={currentPage === totalPages}
                    className="h-8"
                  >
                    Siguiente
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>

                <span className="text-xs text-muted-foreground">
                  Página {currentPage} de {totalPages}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      {dialogoHojas}
    </div>
  );
}