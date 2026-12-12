// src/pages/ReportesPage.tsx
import { useState, useEffect, useCallback } from "react";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Package,
  Calendar as CalendarIcon,
  ChevronDown,
  Eye,
  Users,
  CreditCard,
  User,
  Store,
  Search,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import { CheckCircle2, XCircle } from "lucide-react";
import { useWebSocket } from "@/hooks/useWebSocket"; // <-- NUEVO
import { useToast } from "@/hooks/use-toast"; // <-- NUEVO
import {
  getReporteCompleto,
  getMovimientosStock,
  getProductosUnicos,
  getUsuariosUnicos,
  getDateFilterOptions,
  ReporteCompleto,
  MovimientoStock,
  FiltrosReportes,
  FiltrosMovimientosStock,
} from "@/api/ReportesApi";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

type FilterType =
  | "today"
  | "yesterday"
  | "week"
  | "month"
  | "specific"
  | "range";

const filterLabels: Record<FilterType, string> = {
  today: "Hoy",
  yesterday: "Ayer",
  week: "Esta semana",
  month: "Este mes",
  specific: "Fecha específica",
  range: "Rango de fechas",
};

// Colores para las categorías
const CATEGORY_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
];

const PAYMENT_COLORS = ["#10b981", "#3b82f6", "#8b5cf6"];

interface ToastState {
  show: boolean;
  message: string;
  type: "success" | "error" | "cancel";
}

export default function ReportesPage() {
  const { user } = useAuth();
  const { selectedTienda } = useStore();
  const isMobile = useIsMobile();
  const { toast } = useToast(); // <-- NUEVO

  // ============================================
  // WEBSOCKET - NUEVO
  // ============================================
  const { isConnected, on } = useWebSocket();

  const isAdminMultiTienda = user?.role === "Administrador" && (user?.tiendaIds?.length || 0) > 1;

  // Filter states
  const [filterType, setFilterType] = useState<FilterType>("month");
  const [specificDate, setSpecificDate] = useState<Date>(new Date());
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: new Date(),
    to: new Date(),
  });

  // Temporary states for filters
  const [tempSpecificDate, setTempSpecificDate] = useState<Date>(new Date());
  const [tempDateRange, setTempDateRange] = useState<{ from: Date; to: Date }>({
    from: new Date(),
    to: new Date(),
  });

  // Popover states
  const [showSpecificPopover, setShowSpecificPopover] = useState(false);
  const [showRangePopover, setShowRangePopover] = useState(false);

  // Data states
  const [isLoading, setIsLoading] = useState(false);
  const [reportData, setReportData] = useState<ReporteCompleto | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Stock movement filters
  const [movementDateFilter, setMovementDateFilter] = useState<FilterType>("month");
  const [movementSpecificDate, setMovementSpecificDate] = useState<Date>(new Date());
  const [movementDateRange, setMovementDateRange] = useState<{ from: Date; to: Date }>({
    from: new Date(),
    to: new Date(),
  });
  const [movementProductFilter, setMovementProductFilter] = useState<string>("todos");
  const [movementUserFilter, setMovementUserFilter] = useState<string>("todos");
  const [movementSearchTerm, setMovementSearchTerm] = useState("");
  const [movementTipo, setMovementTipo] = useState<"" | "ENTRADA" | "SALIDA">("");

  // Stock movements data
  const [stockMovements, setStockMovements] = useState<MovimientoStock[]>([]);
  const [uniqueProducts, setUniqueProducts] = useState<string[]>([]);
  const [uniqueUsers, setUniqueUsers] = useState<string[]>([]);

  // Temp states for movement filters
  const [tempMovementSpecificDate, setTempMovementSpecificDate] = useState<Date>(new Date());
  const [tempMovementDateRange, setTempMovementDateRange] = useState<{ from: Date; to: Date }>({
    from: new Date(),
    to: new Date(),
  });
  const [showMovementSpecificPopover, setShowMovementSpecificPopover] = useState(false);
  const [showMovementRangePopover, setShowMovementRangePopover] = useState(false);

  // Toast state
  const [toastState, setToastState] = useState<ToastState>({
    show: false,
    message: "",
    type: "success",
  });

  const showToast = (message: string, type: "success" | "error" | "cancel") => {
    setToastState({ show: true, message, type });
    setTimeout(
      () => setToastState({ show: false, message: "", type: "success" }),
      3000,
    );
  };

  const getToastBackground = () => {
    switch (toastState.type) {
      case "success":
        return "bg-green-500";
      case "error":
        return "bg-red-500";
      case "cancel":
        return "bg-[#f5f5f4] text-gray-900";
      default:
        return "bg-green-500";
    }
  };

  // ============================================
  // WEBSOCKET - ESCUCHAR EVENTOS EN TIEMPO REAL - NUEVO
  // ============================================
  useEffect(() => {
    // Escuchar nuevas ventas - actualizar reportes
    const unsubscribeNuevaVenta = on('nueva-venta', (data) => {
      console.log('📦 Nueva venta recibida - actualizando reportes:', data);
      toast({
        title: "🔄 Actualizando reportes",
        description: `Nueva venta: ${data.codigoVenta} - Bs. ${data.total?.toFixed(2) || '0.00'}`,
        duration: 2000,
      });
      // Recargar datos de reportes
      loadReportData();
      // Recargar movimientos de stock (si hay stock involucrado)
      loadStockMovements();
    });

    // Escuchar ventas anuladas
    const unsubscribeVentaAnulada = on('venta-anulada', (data) => {
      console.log('🗑️ Venta anulada - actualizando reportes:', data);
      toast({
        title: "🔄 Actualizando reportes",
        description: `Venta anulada: ${data.codigoVenta}`,
        duration: 2000,
      });
      loadReportData();
      loadStockMovements();
    });

    // Escuchar inventario actualizado
    const unsubscribeInventario = on('inventario-actualizado', (data) => {
      console.log('📦 Inventario actualizado - actualizando movimientos de stock:', data);
      loadStockMovements();
    });

    // Escuchar refresh general
    const unsubscribeRefresh = on('refresh', (data) => {
      if (data.module === 'reportes' || data.module === 'nueva-venta' || data.module === 'historial-ventas') {
        console.log('🔄 Refresh recibido - actualizando reportes:', data);
        loadReportData();
        loadStockMovements();
      }
    });

    return () => {
      unsubscribeNuevaVenta();
      unsubscribeVentaAnulada();
      unsubscribeInventario();
      unsubscribeRefresh();
    };
  }, [on, toast]);

  // ============================================
  // MOSTRAR ESTADO DE CONEXIÓN WEBSOCKET - NUEVO
  // ============================================
  useEffect(() => {
    if (!isConnected) {
      console.warn('⚠️ WebSocket no conectado - las actualizaciones en tiempo real no funcionarán');
    }
  }, [isConnected]);

  // Cargar datos del reporte
  const loadReportData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const filtros: FiltrosReportes = {
        filterType: filterType,
      };

      if (filterType === "specific") {
        filtros.specificDate = specificDate.toISOString();
      } else if (filterType === "range") {
        filtros.startDate = dateRange.from.toISOString();
        filtros.endDate = dateRange.to.toISOString();
      }

      if (selectedTienda && selectedTienda !== "todas") {
        filtros.tiendaId = selectedTienda;
      }

      const data = await getReporteCompleto(filtros);
      setReportData(data);
    } catch (error: any) {
      console.error("Error al cargar reportes:", error);
      setError(error.message || "Error al cargar los reportes");
      showToast(error.message || "Error al cargar los reportes", "error");
    } finally {
      setIsLoading(false);
    }
  }, [filterType, specificDate, dateRange, selectedTienda]);

  // Cargar movimientos de stock
  const loadStockMovements = useCallback(async () => {
    try {
      const filtros: FiltrosMovimientosStock = {
        filterType: movementDateFilter,
        producto: movementProductFilter,
        usuario: movementUserFilter,
        searchTerm: movementSearchTerm || undefined,
        tipo: movementTipo || undefined,
      };

      if (movementDateFilter === "specific") {
        filtros.specificDate = movementSpecificDate.toISOString();
      } else if (movementDateFilter === "range") {
        filtros.startDate = movementDateRange.from.toISOString();
        filtros.endDate = movementDateRange.to.toISOString();
      }

      if (selectedTienda && selectedTienda !== "todas") {
        filtros.tiendaId = selectedTienda;
      }

      const movements = await getMovimientosStock(filtros);
      setStockMovements(movements);
    } catch (error: any) {
      console.error("Error al cargar movimientos de stock:", error);
      showToast(error.message || "Error al cargar movimientos de stock", "error");
    }
  }, [movementDateFilter, movementSpecificDate, movementDateRange, movementProductFilter, movementUserFilter, movementSearchTerm, movementTipo, selectedTienda]);

  // Cargar opciones de filtros
  const loadFilterOptions = useCallback(async () => {
    try {
      const [products, users] = await Promise.all([
        getProductosUnicos(),
        getUsuariosUnicos()
      ]);
      setUniqueProducts(products);
      setUniqueUsers(users);
    } catch (error) {
      console.error("Error loading filter options:", error);
    }
  }, []);

  // Cargar datos iniciales
  useEffect(() => {
    loadReportData();
    loadFilterOptions();
  }, []);

  // Recargar cuando cambian los filtros
  useEffect(() => {
    loadReportData();
  }, [loadReportData]);

  useEffect(() => {
    loadStockMovements();
  }, [loadStockMovements]);

  const handleApplySpecificDate = () => {
    setSpecificDate(tempSpecificDate);
    setFilterType("specific");
    setShowSpecificPopover(false);
  };

  const handleApplyDateRange = () => {
    if (tempDateRange.from && tempDateRange.to) {
      setDateRange(tempDateRange);
      setFilterType("range");
      setShowRangePopover(false);
    }
  };

  const handleApplyMovementSpecificDate = () => {
    setMovementSpecificDate(tempMovementSpecificDate);
    setMovementDateFilter("specific");
    setShowMovementSpecificPopover(false);
  };

  const handleApplyMovementDateRange = () => {
    if (tempMovementDateRange.from && tempMovementDateRange.to) {
      setMovementDateRange(tempMovementDateRange);
      setMovementDateFilter("range");
      setShowMovementRangePopover(false);
    }
  };

  const getFilterLabel = () => {
    if (filterType === "specific") {
      return format(specificDate, "dd/MM/yyyy");
    }
    if (filterType === "range") {
      return `${format(dateRange.from, "dd/MM")} - ${format(dateRange.to, "dd/MM")}`;
    }
    return filterLabels[filterType];
  };

  const getMovementFilterLabel = () => {
    if (movementDateFilter === "specific") {
      return format(movementSpecificDate, "dd/MM/yyyy");
    }
    if (movementDateFilter === "range") {
      return `${format(movementDateRange.from, "dd/MM")} - ${format(movementDateRange.to, "dd/MM")}`;
    }
    return filterLabels[movementDateFilter];
  };

  const getFilterText = () => {
    switch (filterType) {
      case "today":
        return "de hoy";
      case "yesterday":
        return "de ayer";
      case "week":
        return "de esta semana";
      case "month":
        return "de este mes";
      case "specific":
        return `del ${format(specificDate, "dd/MM/yyyy")}`;
      case "range":
        return `del ${format(dateRange.from, "dd/MM")} al ${format(dateRange.to, "dd/MM")}`;
      default:
        return "";
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("es-BO", {
      style: "currency",
      currency: "BOB",
      minimumFractionDigits: 2,
    }).format(value);
  };

  const formatDate = (dateString: string) => {
    return format(new Date(dateString), "dd/MM/yyyy HH:mm");
  };

  // Limpiar filtros de movimientos
  const clearMovementFilters = () => {
    setMovementDateFilter("month");
    setMovementSpecificDate(new Date());
    setMovementDateRange({ from: new Date(), to: new Date() });
    setMovementProductFilter("todos");
    setMovementUserFilter("todos");
    setMovementSearchTerm("");
  };

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <p className="text-lg font-medium text-red-500">
            Error al cargar los datos
          </p>
          <p className="text-muted-foreground mt-2">{error}</p>
          <Button variant="outline" className="mt-4" onClick={() => loadReportData()}>
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading && !reportData) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Cargando reportes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ============================================ */}
      {/* INDICADOR DE WEBSOCKET - NUEVO */}
      {/* ============================================ */}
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

      {/* Toast Notification */}
      {toastState.show && (
        <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top-2">
          <div
            className={`rounded-lg shadow-lg p-4 flex items-center gap-3 ${getToastBackground()} ${
              toastState.type === "cancel" ? "text-gray-900" : "text-white"
            }`}
          >
            {toastState.type === "success" && (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            )}
            {toastState.type === "error" && (
              <XCircle className="h-5 w-5 shrink-0" />
            )}
            {toastState.type === "cancel" && (
              <XCircle className="h-5 w-5 shrink-0" />
            )}
            <p className="text-sm md:text-base">{toastState.message}</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reportes</h1>
          <p className="text-muted-foreground">
            Análisis y estadísticas del negocio
          </p>
        </div>
        {user?.role && (
          <Badge variant="outline" className="text-sm">
            {user.role}
          </Badge>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3 md:gap-4">
          {/* Empty div to maintain layout */}
        </div>

        {/* Filters Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="gap-2 min-w-[160px] justify-between"
            >
              <span>{getFilterLabel()}</span>
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[200px]">
            <DropdownMenuItem onClick={() => setFilterType("today")}>
              Hoy
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilterType("yesterday")}>
              Ayer
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilterType("week")}>
              Esta semana
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilterType("month")}>
              Este mes
            </DropdownMenuItem>

            <div onSelect={(e) => e.preventDefault()}>
              <Popover
                open={showSpecificPopover}
                onOpenChange={setShowSpecificPopover}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-start gap-2 px-2 py-1.5 text-sm font-normal h-auto"
                    onClick={() => {
                      setTempSpecificDate(specificDate);
                      setShowSpecificPopover(true);
                    }}
                  >
                    <CalendarIcon className="h-4 w-4" />
                    Fecha específica
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <div className="p-3">
                    <Calendar
                      mode="single"
                      selected={tempSpecificDate}
                      onSelect={(date) => date && setTempSpecificDate(date)}
                      locale={es}
                      initialFocus
                    />
                    <div className="mt-3 flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setShowSpecificPopover(false);
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button size="sm" onClick={handleApplySpecificDate}>
                        Aplicar
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <div onSelect={(e) => e.preventDefault()}>
              <Popover
                open={showRangePopover}
                onOpenChange={setShowRangePopover}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-start gap-2 px-2 py-1.5 text-sm font-normal h-auto"
                    onClick={() => {
                      setTempDateRange(dateRange);
                      setShowRangePopover(true);
                    }}
                  >
                    <CalendarIcon className="h-4 w-4" />
                    Rango de fechas
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <div className="p-3">
                    <Calendar
                      mode="range"
                      selected={tempDateRange}
                      onSelect={(range) => {
                        if (range) {
                          setTempDateRange({
                            from: range.from || tempDateRange.from,
                            to: range.to || tempDateRange.to,
                          });
                        }
                      }}
                      locale={es}
                      initialFocus
                    />
                    <div className="mt-3 flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setShowRangePopover(false);
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleApplyDateRange}
                        disabled={!tempDateRange.from || !tempDateRange.to}
                      >
                        Aplicar
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <BarChart3 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Ventas {getFilterText()}
                </p>
                <p className="text-2xl font-bold">
                  {formatCurrency(reportData?.resumen.total_ventas || 0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {reportData?.resumen.cantidad_ventas || 0} ventas
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Ganancia Neta {getFilterText()}
                </p>
                <p className="text-2xl font-bold">
                  {formatCurrency(reportData?.resumen.ganancia_neta || 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Package className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Productos Vendidos {getFilterText()}
                </p>
                <p className="text-2xl font-bold">
                  {reportData?.resumen.productos_vendidos || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-purple-500/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-purple-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Clientes Atendidos
                </p>
                <p className="text-2xl font-bold">
                  {reportData?.resumen.clientes_atendidos || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Monthly Sales Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Ventas Mensuales (últimos 6 meses)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={reportData?.ventas_por_mes || []}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="mes" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value)}
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                  }}
                />
                <Bar
                  dataKey="ventas"
                  fill="hsl(var(--primary))"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
            {(reportData?.ventas_por_mes || []).length === 0 && (
              <p className="text-center text-muted-foreground py-4">
                No hay datos de ventas para mostrar
              </p>
            )}
          </CardContent>
        </Card>

        {/* Payment Methods Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Métodos de Pago {getFilterText()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={reportData?.ventas_por_metodo_pago || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  nameKey="name"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {(reportData?.ventas_por_metodo_pago || []).map(
                    (entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={PAYMENT_COLORS[index % PAYMENT_COLORS.length]}
                      />
                    ),
                  )}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            {(reportData?.ventas_por_metodo_pago || []).length === 0 && (
              <p className="text-center text-muted-foreground py-4">
                No hay datos de métodos de pago para mostrar
              </p>
            )}
            <div className="flex justify-center gap-6 mt-4">
              {(reportData?.ventas_por_metodo_pago || []).map((item: any, index: number) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: PAYMENT_COLORS[index] }}
                  />
                  <span className="text-sm">
                    {item.name}: {item.value} ventas
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Second Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Category Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              Ventas por Tipo de Lente {getFilterText()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={reportData?.ventas_por_categoria || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="total_venta"
                  nameKey="nombre_categoria"
                >
                  {(reportData?.ventas_por_categoria || []).map(
                    (entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                      />
                    ),
                  )}
                </Pie>
                <Tooltip formatter={(value: number) => formatCurrency(value)} />
              </PieChart>
            </ResponsiveContainer>
            {(reportData?.ventas_por_categoria || []).length > 0 ? (
              <div className="flex flex-wrap justify-center gap-4 mt-4">
                {(reportData?.ventas_por_categoria || []).map((cat: any, index: number) => (
                  <div
                    key={cat.nombre_categoria}
                    className="flex items-center gap-2"
                  >
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{
                        backgroundColor:
                          CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                      }}
                    />
                    <span className="text-sm">
                      {cat.nombre_categoria}: {cat.porcentaje.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-4">
                No hay datos de categorías para mostrar
              </p>
            )}
          </CardContent>
        </Card>

        {/* Frequent Customers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Clientes Frecuentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {(reportData?.clientes_frecuentes || []).map((cliente: any, index: number) => (
                <div
                  key={cliente.nombre}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">
                      {index + 1}
                    </span>
                    <div>
                      <p className="font-medium">{cliente.nombre}</p>
                      <p className="text-sm text-muted-foreground">
                        Última compra: {cliente.ultimaCompra}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary">
                    {cliente.visitas} {cliente.visitas === 1 ? "visita" : "visitas"}
                  </Badge>
                </div>
              ))}
              {(reportData?.clientes_frecuentes || []).length === 0 && (
                <p className="text-center text-muted-foreground py-4">
                  No hay datos de clientes para mostrar
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Products Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Products */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-500">
              <TrendingUp className="h-5 w-5" />
              Lentes Más Vendidos {getFilterText()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {(reportData?.productos_mas_vendidos || []).map(
                (product: any, index: number) => (
                  <div
                    key={product.id_producto}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500/10 text-green-500 font-bold text-sm">
                        {index + 1}
                      </span>
                      <div>
                        <p className="font-medium">{product.nombre}</p>
                        <p className="text-sm text-muted-foreground">
                          {product.cantidad_vendida} unidades
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-green-500">
                      +{formatCurrency(product.ganancia)}
                    </span>
                  </div>
                ),
              )}
              {(reportData?.productos_mas_vendidos || []).length === 0 && (
                <p className="text-center text-muted-foreground py-4">
                  No hay datos de ventas para este período
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Worst Products */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-500">
              <TrendingDown className="h-5 w-5" />
              Lentes Menos Vendidos {getFilterText()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {(reportData?.productos_menos_vendidos || []).map(
                (product: any, index: number) => (
                  <div
                    key={product.id_producto}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/10 text-red-500 font-bold text-sm">
                        {index + 1}
                      </span>
                      <div>
                        <p className="font-medium">{product.nombre}</p>
                        <p className="text-sm text-muted-foreground">
                          {product.cantidad_vendida} unidades
                        </p>
                      </div>
                    </div>
                    <span className="font-medium text-muted-foreground">
                      {formatCurrency(product.total_venta)}
                    </span>
                  </div>
                ),
              )}
              {(reportData?.productos_menos_vendidos || []).length === 0 && (
                <p className="text-center text-muted-foreground py-4">
                  No hay datos de ventas para este período
                </p>
              )}
            </div>
            <div className="mt-6 p-4 rounded-lg bg-muted/50">
              <p className="text-sm text-muted-foreground">
                💡 Considera promocionar estos lentes o revisar su precio
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stock Movements Report - Version Responsive */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Movimientos de Stock
          </CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Historial de entradas y salidas de inventario
          </p>
        </CardHeader>
        <CardContent>
          {/* Stock Movement Filters - Responsive */}
          <div className="space-y-3">
            {/* Fila superior: Fecha + Limpiar */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Date Filter */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size={isMobile ? "sm" : "default"}
                    className={cn(
                      "gap-2 justify-between",
                      isMobile ? "min-w-[120px] text-xs h-8" : "min-w-[160px]"
                    )}
                  >
                    <span className="truncate">{getMovementFilterLabel()}</span>
                    <ChevronDown className="h-3 w-3 md:h-4 md:w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className={isMobile ? "w-[180px]" : "w-[200px]"}>
                  <DropdownMenuItem onClick={() => setMovementDateFilter("today")}>
                    Hoy
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setMovementDateFilter("yesterday")}>
                    Ayer
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setMovementDateFilter("week")}>
                    Esta semana
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setMovementDateFilter("month")}>
                    Este mes
                  </DropdownMenuItem>

                  <div onSelect={(e) => e.preventDefault()}>
                    <Popover
                      open={showMovementSpecificPopover}
                      onOpenChange={setShowMovementSpecificPopover}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          variant="ghost"
                          className="w-full justify-start gap-2 px-2 py-1.5 text-sm font-normal h-auto"
                          onClick={() => {
                            setTempMovementSpecificDate(movementSpecificDate);
                            setShowMovementSpecificPopover(true);
                          }}
                        >
                          <CalendarIcon className="h-4 w-4" />
                          Fecha específica
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <div className="p-3">
                          <Calendar
                            mode="single"
                            selected={tempMovementSpecificDate}
                            onSelect={(date) => date && setTempMovementSpecificDate(date)}
                            locale={es}
                            initialFocus
                          />
                          <div className="mt-3 flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setShowMovementSpecificPopover(false);
                              }}
                            >
                              Cancelar
                            </Button>
                            <Button size="sm" onClick={handleApplyMovementSpecificDate}>
                              Aplicar
                            </Button>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div onSelect={(e) => e.preventDefault()}>
                    <Popover
                      open={showMovementRangePopover}
                      onOpenChange={setShowMovementRangePopover}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          variant="ghost"
                          className="w-full justify-start gap-2 px-2 py-1.5 text-sm font-normal h-auto"
                          onClick={() => {
                            setTempMovementDateRange(movementDateRange);
                            setShowMovementRangePopover(true);
                          }}
                        >
                          <CalendarIcon className="h-4 w-4" />
                          Rango de fechas
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <div className="p-3">
                          <Calendar
                            mode="range"
                            selected={tempMovementDateRange}
                            onSelect={(range) => {
                              if (range) {
                                setTempMovementDateRange({
                                  from: range.from || tempMovementDateRange.from,
                                  to: range.to || tempMovementDateRange.to,
                                });
                              }
                            }}
                            locale={es}
                            initialFocus
                          />
                          <div className="mt-3 flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setShowMovementRangePopover(false);
                              }}
                            >
                              Cancelar
                            </Button>
                            <Button
                              size="sm"
                              onClick={handleApplyMovementDateRange}
                              disabled={!tempMovementDateRange.from || !tempMovementDateRange.to}
                            >
                              Aplicar
                            </Button>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>

            </div>

            {/* Fila inferior: Producto + Usuario + Búsqueda */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Product Filter */}
              <Select
                value={movementProductFilter}
                onValueChange={setMovementProductFilter}
              >
                <SelectTrigger className={cn(
                  isMobile ? "h-8 text-xs min-w-[100px] flex-1" : "w-[180px]"
                )}>
                  <SelectValue placeholder="Producto" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los productos</SelectItem>
                  {uniqueProducts.map((product) => (
                    <SelectItem key={product} value={product}>
                      {product}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* User Filter */}
              <Select
                value={movementUserFilter}
                onValueChange={setMovementUserFilter}
              >
                <SelectTrigger className={cn(
                  isMobile ? "h-8 text-xs min-w-[100px] flex-1" : "w-[160px]"
                )}>
                  <SelectValue placeholder="Usuario" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los usuarios</SelectItem>
                  {uniqueUsers.map((user) => (
                    <SelectItem key={user} value={user}>
                      {user}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Search Input */}
              <div className="relative flex-1 min-w-[120px]">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 md:h-4 md:w-4 text-muted-foreground" />
                <Input
                  placeholder={isMobile ? "Buscar..." : "Buscar por producto, usuario, sucursal..."}
                  className={cn(
                    "pl-8",
                    isMobile ? "h-8 text-xs" : "h-9"
                  )}
                  value={movementSearchTerm}
                  onChange={(e) => setMovementSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Entradas y salidas */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {([["", "Todos"], ["ENTRADA", "Entradas"], ["SALIDA", "Salidas"]] as const).map(([v, t]) => (
              <Button key={v} size="sm" variant={movementTipo === v ? "default" : "outline"} onClick={() => setMovementTipo(v)}>
                {t}
              </Button>
            ))}
            <span className="ml-auto text-sm">
              <span className="text-green-600 font-semibold">+{stockMovements.filter((m) => m.cantidad > 0).reduce((a, m) => a + m.cantidad, 0)}</span>
              <span className="text-muted-foreground"> entradas · </span>
              <span className="text-red-600 font-semibold">{stockMovements.filter((m) => m.cantidad < 0).reduce((a, m) => a + m.cantidad, 0)}</span>
              <span className="text-muted-foreground"> salidas</span>
            </span>
          </div>

          {/* Stock Movements Table - Responsive */}
          <div className="overflow-x-auto mt-4">
            {isMobile ? (
              // Vista móvil: Tarjetas
              <div className="space-y-3">
                {stockMovements.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground text-sm">
                    No hay movimientos de stock para mostrar
                  </p>
                ) : (
                  stockMovements.map((movement) => (
                    <Card key={movement.id} className="overflow-hidden">
                      <CardContent className="p-3 space-y-2">
                        <div className="flex justify-between items-start">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{movement.producto}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(movement.fecha)}
                            </p>
                          </div>
                          <Badge className={movement.cantidad > 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}>
                            {movement.cantidad > 0 ? `+${movement.cantidad}` : movement.cantidad}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-xs">
                          <div>
                            <p className="text-muted-foreground">Stock Ant.</p>
                            <p className="font-medium">{movement.stockAnterior}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Stock Nuevo</p>
                            <p className="font-medium">{movement.stockNuevo}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Usuario</p>
                            <p className="font-medium truncate">{movement.usuario}</p>
                          </div>
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1">
                          <Store className="h-3 w-3" />
                          <span className="truncate">{movement.sucursal} · {movement.motivo || "AJUSTE"}{movement.codigoPedido ? ` · ${movement.codigoPedido}` : ""}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            ) : (
              // Vista desktop: Tabla
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium text-sm">Fecha</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Producto</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Cantidad</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Motivo</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Stock Anterior</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Stock Nuevo</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Usuario</th>
                    <th className="text-left py-3 px-2 font-medium text-sm">Sucursal</th>
                  </tr>
                </thead>
                <tbody>
                  {stockMovements.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-muted-foreground">
                        No hay movimientos de stock para mostrar
                      </td>
                    </tr>
                  ) : (
                    stockMovements.map((movement) => (
                      <tr key={movement.id} className="border-b last:border-0">
                        <td className="py-3 px-2 text-sm">
                          {formatDate(movement.fecha)}
                        </td>
                        <td className="py-3 px-2 font-medium text-sm">
                          {movement.producto}
                        </td>
                        <td className={`py-3 px-2 font-semibold text-sm ${movement.cantidad > 0 ? 'text-green-500' : 'text-red-500'}`}>
                          {movement.cantidad > 0 ? `+${movement.cantidad}` : movement.cantidad}
                        </td>
                        <td className="py-3 px-2 text-sm">
                          {movement.motivo || "AJUSTE"}
                          {movement.codigoPedido && <span className="text-muted-foreground"> · {movement.codigoPedido}</span>}
                        </td>
                        <td className="py-3 px-2 text-sm">{movement.stockAnterior}</td>
                        <td className="py-3 px-2 text-sm font-semibold">
                          {movement.stockNuevo}
                        </td>
                        <td className="py-3 px-2 text-sm">
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3 text-muted-foreground" />
                            {movement.usuario}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-sm">
                          <div className="flex items-center gap-1">
                            <Store className="h-3 w-3 text-muted-foreground" />
                            {movement.sucursal}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}