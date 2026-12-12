import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Wallet,
  ArrowUpCircle,
  ArrowDownCircle,
  Clock,
  CheckCircle,
  Calendar as CalendarIcon,
  ChevronDown,
  CheckCircle2,
  XCircle,
  ArrowUpDown,
  Store,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/context/AuthContext";
import { ArqueoDialog, FormularioCierreDelDia, imprimirArqueo } from "@/components/ArqueoCaja";
import { useStore, TIENDAS } from "@/context/StoreContext";
import { useNavigate } from "react-router-dom";
import {
  getCashBox,
  getMovimientos,
  getTodayTotals,
  getCashStats,
  registerMovement,
  openCash,
  closeCash,
  Movement,
  CashBox,
  TodayTotals,
  FiltrosMovimientos,
  RegisterMovementData,
  OpenCashData,
  CloseCashData,
} from "@/api/CajaApi";
import { cn } from "@/lib/utils";

const ITEMS_PER_PAGE = 20;

type MovementType = "open" | "close" | "sale" | "expense";
type FilterType =
  | "today"
  | "yesterday"
  | "week"
  | "month"
  | "specific"
  | "range";
type SortOrder = "asc" | "desc";

interface FieldError {
  field: string;
  message: string;
}

interface ToastState {
  show: boolean;
  message: string;
  type: "success" | "error" | "cancel";
}

const filterLabels: Record<FilterType, string> = {
  today: "Hoy",
  yesterday: "Ayer",
  week: "Esta semana",
  month: "Este mes",
  specific: "Fecha específica",
  range: "Rango de fechas",
};

const getMovementTypeFromBackend = (tipo: string): MovementType => {
  switch (tipo) {
    case 'ingreso':
      return 'sale';
    case 'egreso':
      return 'expense';
    case 'apertura':
      return 'open';
    case 'cierre':
      return 'close';
    default:
      return 'sale';
  }
};

// 🔥 FUNCIÓN CORREGIDA - Muestra descripción original + código con ojito
const formatDescriptionWithVenta = (descripcion: string, codigo_pedido?: string | null): { displayText: string; codigoPedido: string | null } => {
  // Si tenemos código de pedido, mostramos: "descripción original (VTA-codigo)"
  if (codigo_pedido) {
    return { 
      displayText: `${descripcion} (${codigo_pedido})`, 
      codigoPedido: String(codigo_pedido) 
    };
  }
  
  // Si no tiene código, mostrar la descripción original
  return { displayText: descripcion, codigoPedido: null };
};

export default function CashRegister() {
  const { user } = useAuth();
  const { selectedTienda, setSelectedTienda } = useStore();
  const navigate = useNavigate();

  const adminStoreIds = user?.tiendaIds ?? (user?.tiendaId ? [user.tiendaId] : []);
  const isAdminMultiTienda = user?.role === "Administrador" && adminStoreIds.length > 1;
  
  const availableStores = useMemo(() => {
    if (isAdminMultiTienda) {
      return TIENDAS.filter(t => adminStoreIds.includes(t.id));
    }
    return [];
  }, [isAdminMultiTienda, adminStoreIds]);

  const isStoreSelected = !isAdminMultiTienda || (selectedTienda && selectedTienda !== "todas" && selectedTienda !== "");

  const [movements, setMovements] = useState<Movement[]>([]);
  const [cashBox, setCashBox] = useState<CashBox | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [todayTotals, setTodayTotals] = useState<TodayTotals>({
    ingresos: 0,
    egresos: 0,
    total_movimientos: 0
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPopStateHandling, setIsPopStateHandling] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  const [toastState, setToastState] = useState<ToastState>({
    show: false,
    message: "",
    type: "success",
  });

  const [filterType, setFilterType] = useState<FilterType>("today");
  const [specificDate, setSpecificDate] = useState<Date>(new Date());
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: new Date(),
    to: new Date(),
  });

  const [tempSpecificDate, setTempSpecificDate] = useState<Date>(new Date());
  const [tempDateRange, setTempDateRange] = useState<{ from: Date; to: Date }>({
    from: new Date(),
    to: new Date(),
  });

  const [showSpecificPopover, setShowSpecificPopover] = useState(false);
  const [showRangePopover, setShowRangePopover] = useState(false);

  const [showRegisterDialog, setShowRegisterDialog] = useState(false);
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [showOpenDialog, setShowOpenDialog] = useState(false);

  const [registerType, setRegisterType] = useState<"income" | "expense">(
    "income",
  );
  const [registerAmount, setRegisterAmount] = useState("");
  const [registerDescription, setRegisterDescription] = useState("");
  const [closeAmount, setCloseAmount] = useState("");
  // Cierre del día: arqueo con el efectivo contado.
  const [cierreDelDia, setCierreDelDia] = useState(true);
  const [efectivoEntregado, setEfectivoEntregado] = useState("");
  const [motivoDiferencia, setMotivoDiferencia] = useState("");
  const [faltaArqueo, setFaltaArqueo] = useState<string | null>(null);
  const [showArqueo, setShowArqueo] = useState(false);
  const esAdmin = user?.role === "Administrador";
  const onListoArqueo = useCallback((e: string | null) => setFaltaArqueo(e), []);
  const [openAmount, setOpenAmount] = useState("");

  useEffect(() => {
    const loadData = async () => {
      if (!isStoreSelected) return;

      try {
        setIsLoading(true);
        setError(null);
        
        const tiendaId = selectedTienda;
        
        const [cashBoxData, movementsData, totalsData] = await Promise.all([
          getCashBox(tiendaId),
          getMovimientos({ filterType: 'today', tiendaId, sortOrder }),
          getTodayTotals(tiendaId)
        ]);
        
        setCashBox(cashBoxData);
        setIsOpen(cashBoxData.estado === 'abierta');
        setMovements(movementsData);
        setTodayTotals(totalsData);
        setCurrentPage(1);
      } catch (err: any) {
        console.error("Error loading cash data:", err);
        setError(err.message || "No se pudieron cargar los datos de la caja");
        showToast(err.message || "Error al cargar los datos", "error");
      } finally {
        setIsLoading(false);
      }
    };
    
    loadData();
  }, [selectedTienda, isStoreSelected]);

  useEffect(() => {
    const loadMovements = async () => {
      if (!isStoreSelected) return;

      try {
        setIsLoading(true);
        
        const filtros: FiltrosMovimientos = {
          filterType,
          sortOrder,
          tiendaId: selectedTienda,
        };
        
        if (filterType === "specific") {
          filtros.specificDate = format(specificDate, "yyyy-MM-dd");
        }
        
        if (filterType === "range") {
          filtros.startDate = format(dateRange.from, "yyyy-MM-dd");
          filtros.endDate = format(dateRange.to, "yyyy-MM-dd");
        }
        
        const movementsData = await getMovimientos(filtros);
        setMovements(movementsData);
        setCurrentPage(1);
        
        const ingresos = movementsData
          .filter(m => m.tipo === 'ingreso')
          .reduce((sum, m) => sum + m.monto, 0);
        const egresos = movementsData
          .filter(m => m.tipo === 'egreso')
          .reduce((sum, m) => sum + m.monto, 0);
        
        setTodayTotals({
          ingresos,
          egresos,
          total_movimientos: movementsData.length
        });
      } catch (err: any) {
        console.error("Error loading movements:", err);
        showToast(err.message || "Error al cargar los movimientos", "error");
      } finally {
        setIsLoading(false);
      }
    };
    
    loadMovements();
  }, [filterType, specificDate, dateRange, sortOrder, selectedTienda, isStoreSelected]);

  useEffect(() => {
    if (showCloseDialog && cashBox) {
      setCloseAmount(cashBox.total.toString());
      setFieldErrors(prev => prev.filter(error => error.field !== "closeAmount"));
    }
  }, [showCloseDialog, cashBox]);

  useEffect(() => {
    if (showOpenDialog && cashBox) {
      setOpenAmount(cashBox.total.toString());
      setFieldErrors(prev => prev.filter(error => error.field !== "openAmount"));
    }
  }, [showOpenDialog, cashBox]);

  useEffect(() => {
    const handlePopState = () => {
      setIsPopStateHandling(true);
      
      if (showRegisterDialog) {
        setShowRegisterDialog(false);
        setRegisterAmount("");
        setRegisterDescription("");
        setRegisterType("income");
        setFieldErrors([]);
        showToast("Registro de movimiento cancelado", "cancel");
      }
      
      if (showCloseDialog) {
        setShowCloseDialog(false);
        setCloseAmount("");
        setFieldErrors([]);
        showToast("Cierre de caja cancelado", "cancel");
      }

      if (showOpenDialog) {
        setShowOpenDialog(false);
        setOpenAmount("");
        setFieldErrors([]);
        showToast("Apertura de caja cancelada", "cancel");
      }

      setTimeout(() => setIsPopStateHandling(false), 100);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [showRegisterDialog, showCloseDialog, showOpenDialog]);

  const showToast = (message: string, type: "success" | "error" | "cancel") => {
    setToastState({ show: true, message, type });
    setTimeout(
      () => setToastState({ show: false, message: "", type: "success" }),
      3000,
    );
  };

  const validateRegisterFields = (): FieldError[] => {
    const errors: FieldError[] = [];

    if (!registerAmount || parseFloat(registerAmount) <= 0) {
      errors.push({ field: "amount", message: "El monto debe ser mayor a 0" });
    }

    if (!registerDescription.trim()) {
      errors.push({ field: "description", message: "La descripción es requerida" });
    }

    return errors;
  };

  const validateCloseFields = (): FieldError[] => {
    const errors: FieldError[] = [];

    if (closeAmount === "" || closeAmount === null || closeAmount === undefined) {
      errors.push({ field: "closeAmount", message: "El monto de cierre es requerido" });
    } else if (isNaN(parseFloat(closeAmount))) {
      errors.push({ field: "closeAmount", message: "El monto debe ser un número válido" });
    } else if (parseFloat(closeAmount) < 0) {
      errors.push({ field: "closeAmount", message: "El monto no puede ser negativo" });
    }

    return errors;
  };

  const validateOpenFields = (): FieldError[] => {
    const errors: FieldError[] = [];

    if (openAmount === "" || openAmount === null || openAmount === undefined) {
      errors.push({ field: "openAmount", message: "El monto de apertura es requerido" });
    } else if (isNaN(parseFloat(openAmount))) {
      errors.push({ field: "openAmount", message: "El monto debe ser un número válido" });
    } else if (parseFloat(openAmount) < 0) {
      errors.push({ field: "openAmount", message: "El monto no puede ser negativo" });
    }

    return errors;
  };

  const getFieldClassName = (fieldName: string) => {
    return fieldErrors.some(error => error.field === fieldName)
      ? "border-red-500 focus-visible:ring-red-500"
      : "";
  };

  const handleRegister = async () => {
    if (!isStoreSelected) {
      showToast("Debes seleccionar una tienda antes de registrar movimientos", "error");
      return;
    }

    if (!isOpen) {
      showToast("No se pueden registrar movimientos con la caja cerrada", "error");
      return;
    }

    const errors = validateRegisterFields();
    if (errors.length > 0) {
      setFieldErrors(errors);
      showToast(errors[0].message, "error");
      return;
    }

    const amount = parseFloat(registerAmount);
    
    if (registerType === "expense" && cashBox && (cashBox.total - amount < 0)) {
      showToast(`No se puede realizar un egreso porque la caja quedaría con valor negativo. Saldo actual: ${cashBox.total.toFixed(2)} Bs`, "error");
      return;
    }

    setIsSubmitting(true);
    setFieldErrors([]);

    try {
      const data: RegisterMovementData = {
        tipo: registerType === "income" ? 'ingreso' : 'egreso',
        monto: amount,
        descripcion: registerDescription.trim(),
        tiendaId: selectedTienda,
      };

      const newMovement = await registerMovement(data);
      
      setMovements(prev => [newMovement, ...prev]);
      
      const newTotal = registerType === "income" 
        ? (cashBox?.total || 0) + amount 
        : (cashBox?.total || 0) - amount;
      
      setCashBox(prev => prev ? { ...prev, total: newTotal } : null);

      setTodayTotals(prev => ({
        ingresos: prev.ingresos + (registerType === "income" ? amount : 0),
        egresos: prev.egresos + (registerType === "expense" ? amount : 0),
        total_movimientos: prev.total_movimientos + 1
      }));

      setRegisterAmount("");
      setRegisterDescription("");
      setRegisterType("income");
      setShowRegisterDialog(false);

      showToast(`Movimiento registrado en ${TIENDAS.find(t => t.id === selectedTienda)?.nombre || "la tienda"}`, "success");

      if (window.history.state?.dialog === 'register') {
        window.history.back();
      }
    } catch (err: any) {
      const errorMessage = err.message || "Error al registrar el movimiento";
      showToast(errorMessage, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseCash = async () => {
    if (!isStoreSelected) {
      showToast("Debes seleccionar una tienda antes de cerrar la caja", "error");
      return;
    }

    if (cierreDelDia && faltaArqueo) {
      showToast(faltaArqueo, "error");
      return;
    }

    const errors = cierreDelDia ? [] : validateCloseFields();
    if (errors.length > 0) {
      setFieldErrors(errors);
      showToast(errors[0].message, "error");
      return;
    }

    const amount = parseFloat(closeAmount);

    setIsSubmitting(true);
    setFieldErrors([]);

    try {
      const data: CloseCashData = {
        monto: Number.isFinite(amount) ? amount : 0,
        tiendaId: selectedTienda,
        cierreDelDia,
        efectivoEntregado: cierreDelDia ? parseFloat(efectivoEntregado) : undefined,
        motivoDiferencia: cierreDelDia ? motivoDiferencia.trim() : undefined,
      };

      const result = await closeCash(data);
      if (result.arqueo) void imprimirArqueo(result.arqueo, selectedTienda);
      setEfectivoEntregado("");
      setMotivoDiferencia("");
      
      setCashBox(result.caja);
      setIsOpen(false);
      setCloseAmount("");
      setShowCloseDialog(false);

      showToast(`Caja cerrada en ${TIENDAS.find(t => t.id === selectedTienda)?.nombre || "la tienda"}`, "success");

      if (window.history.state?.dialog === 'close') {
        window.history.back();
      }
    } catch (err: any) {
      const errorMessage = err.message || "Error al cerrar la caja";
      showToast(errorMessage, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenCash = async () => {
    if (!isStoreSelected) {
      showToast("Debes seleccionar una tienda antes de abrir la caja", "error");
      return;
    }

    if (isOpen) {
      showToast("La caja ya está abierta", "error");
      return;
    }

    const errors = validateOpenFields();
    if (errors.length > 0) {
      setFieldErrors(errors);
      showToast(errors[0].message, "error");
      return;
    }

    const amount = parseFloat(openAmount);

    setIsSubmitting(true);
    setFieldErrors([]);

    try {
      const data: OpenCashData = {
        monto: amount,
        tiendaId: selectedTienda,
      };

      const result = await openCash(data);
      
      setCashBox(result.caja);
      setIsOpen(true);
      setOpenAmount("");
      setShowOpenDialog(false);

      showToast(`Caja abierta en ${TIENDAS.find(t => t.id === selectedTienda)?.nombre || "la tienda"}`, "success");

      if (window.history.state?.dialog === 'open') {
        window.history.back();
      }
    } catch (err: any) {
      const errorMessage = err.message || "Error al abrir la caja";
      showToast(errorMessage, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelRegister = () => {
    setShowRegisterDialog(false);
    setRegisterAmount("");
    setRegisterDescription("");
    setRegisterType("income");
    setFieldErrors([]);
    
    if (!isPopStateHandling) {
      showToast("Registro de movimiento cancelado", "cancel");
    }

    if (window.history.state?.dialog === 'register') {
      window.history.back();
    }
  };

  const handleCancelClose = () => {
    setShowCloseDialog(false);
    setCloseAmount("");
    setFieldErrors([]);
    
    if (!isPopStateHandling) {
      showToast("Cierre de caja cancelado", "cancel");
    }

    if (window.history.state?.dialog === 'close') {
      window.history.back();
    }
  };

  const handleCancelOpen = () => {
    setShowOpenDialog(false);
    setOpenAmount("");
    setFieldErrors([]);
    
    if (!isPopStateHandling) {
      showToast("Apertura de caja cancelada", "cancel");
    }

    if (window.history.state?.dialog === 'open') {
      window.history.back();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    e.currentTarget.blur();
  };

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

  const handleRegisterOpen = (open: boolean) => {
    if (!open && showRegisterDialog) {
      handleCancelRegister();
    } else if (open) {
      if (!isStoreSelected) {
        showToast("Debes seleccionar una tienda primero", "error");
        return;
      }
      window.history.pushState({ dialog: 'register' }, '');
      setShowRegisterDialog(true);
    }
  };

  const handleCloseOpen = (open: boolean) => {
    if (!open && showCloseDialog) {
      handleCancelClose();
    } else if (open) {
      if (!isStoreSelected) {
        showToast("Debes seleccionar una tienda primero", "error");
        return;
      }
      window.history.pushState({ dialog: 'close' }, '');
      setShowCloseDialog(true);
    }
  };

  const handleOpenOpen = (open: boolean) => {
    if (!open && showOpenDialog) {
      handleCancelOpen();
    } else if (open) {
      if (!isStoreSelected) {
        showToast("Debes seleccionar una tienda primero", "error");
        return;
      }
      window.history.pushState({ dialog: 'open' }, '');
      setShowOpenDialog(true);
    }
  };

  const getFilterDisplayText = () => {
    if (filterType === "specific") {
      return `Fecha: ${format(specificDate, "dd/MM/yyyy")}`;
    }
    if (filterType === "range") {
      return `Rango: ${format(dateRange.from, "dd/MM/yyyy")} - ${format(dateRange.to, "dd/MM/yyyy")}`;
    }
    return filterLabels[filterType];
  };

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === "desc" ? "asc" : "desc");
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

  const sortedMovements = [...movements].sort((a, b) => {
    const dateA = new Date(a.fecha).getTime();
    const dateB = new Date(b.fecha).getTime();
    return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
  });

  const paginatedMovements = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return sortedMovements.slice(startIndex, endIndex);
  }, [sortedMovements, currentPage]);

  const totalPages = Math.ceil(sortedMovements.length / ITEMS_PER_PAGE);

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

  const formatAmount = (amount: any): string => {
    const num = Number(amount);
    return isNaN(num) ? "0.00" : num.toFixed(2);
  };

  // 🔥 Navega al historial con el código de venta (igual que EntregasPendientes)
const navigateToVenta = (codigoPedido: string) => {
  navigate(`/historial?venta=${codigoPedido}`);
};

  if (isAdminMultiTienda && !isStoreSelected) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 rounded-full bg-yellow-500/10 flex items-center justify-center mx-auto mb-4">
              <Store className="w-8 h-8 text-yellow-500" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Selecciona una Tienda</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Para gestionar la caja, primero debes seleccionar la tienda en la que estás trabajando.
              Usa el selector de tienda en la barra superior.
            </p>
            <div className="bg-muted/30 rounded-lg p-4">
              <p className="text-sm font-medium mb-2">Tus tiendas disponibles:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {availableStores.map(store => (
                  <Badge key={store.id} variant="outline" className="px-3 py-1">
                    <Store className="w-3 h-3 mr-1" />
                    {store.nombre}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" className="max-w-4xl mx-auto mt-8">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (isLoading && !cashBox) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="mt-4 text-muted-foreground">Cargando datos de caja...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 max-w-7xl mx-auto px-4">
      {toastState.show && (
        <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top-2">
          <div
            className={`rounded-lg shadow-lg p-4 flex items-center gap-3 ${getToastBackground()} ${
              toastState.type === "cancel" ? "text-gray-900" : "text-white"
            }`}
          >
            {toastState.type === "success" && <CheckCircle2 className="h-5 w-5" />}
            {toastState.type === "error" && <XCircle className="h-5 w-5" />}
            {toastState.type === "cancel" && <XCircle className="h-5 w-5" />}
            <p>{toastState.message}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Módulo de Caja
          </h1>
          <p className="text-muted-foreground text-sm md:text-base">
            Control diario de ingresos y egresos
            {isAdminMultiTienda && selectedTienda && (
              <span className="ml-2 inline-flex items-center gap-1 text-primary">
                <Store className="w-3 h-3" />
                {TIENDAS.find(t => t.id === selectedTienda)?.nombre}
              </span>
            )}
          </p>
        </div>
        <Badge
          variant={isOpen ? "default" : "destructive"}
          className={`text-sm px-4 py-1 w-fit ${
            isOpen ? "bg-green-500 hover:bg-green-600" : ""
          }`}
        >
          {isOpen ? "Caja Abierta" : "Caja Cerrada"}
        </Badge>
      </div>

      <div className="grid gap-3 md:gap-4 grid-cols-1 md:grid-cols-3">
        <Card className="border-0 shadow-sm">
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Wallet className="h-5 w-5 md:h-6 md:w-6 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs md:text-sm text-muted-foreground truncate">
                  Total en Caja
                </p>
                <p className="text-lg md:text-2xl font-bold">
                  {formatAmount(cashBox?.total)} Bs
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
                <ArrowUpCircle className="h-5 w-5 md:h-6 md:w-6 text-green-500" />
              </div>
              <div className="min-w-0">
                <p className="text-xs md:text-sm text-muted-foreground truncate">
                  Ingresos (hoy)
                </p>
                <p className="text-lg md:text-2xl font-bold">
                  {formatAmount(todayTotals.ingresos)} Bs
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0">
                <ArrowDownCircle className="h-5 w-5 md:h-6 md:w-6 text-red-500" />
              </div>
              <div className="min-w-0">
                <p className="text-xs md:text-sm text-muted-foreground truncate">
                  Egresos (hoy)
                </p>
                <p className="text-lg md:text-2xl font-bold">
                  {formatAmount(todayTotals.egresos)} Bs
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {(filterType === "specific" || filterType === "range") && (
        <Card className="bg-muted/50">
          <CardContent className="py-3">
            <div className="flex items-center gap-2 text-sm">
              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Filtro activo:</span>
              <span>{getFilterDisplayText()}</span>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3 md:gap-4">
          {isOpen ? (
            <>
              <Button
                variant="outline"
                onClick={() => handleRegisterOpen(true)}
                disabled={isSubmitting || !isStoreSelected}
              >
                <ArrowDownCircle className="h-4 w-4 mr-2" />
                Registrar
              </Button>
              <Button
                variant="destructive"
                onClick={() => handleCloseOpen(true)}
                disabled={isSubmitting || !isStoreSelected}
              >
                <Clock className="h-4 w-4 mr-2" />
                Cerrar Caja
              </Button>
            </>
          ) : (
            <Button 
              variant="default" 
              onClick={() => handleOpenOpen(true)}
              disabled={isSubmitting || !isStoreSelected}
              className="bg-green-500 hover:bg-green-600"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Abrir Caja
            </Button>
          )}
          <Button variant="outline" onClick={() => setShowArqueo(true)} disabled={!isStoreSelected}>
            Arqueo
          </Button>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="gap-2 min-w-[160px] justify-between"
              disabled={isSubmitting}
            >
              <span>{getFilterDisplayText()}</span>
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
                      initialFocus
                    />
                    <div className="mt-3 flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setShowSpecificPopover(false);
                          showToast("Filtro de fecha cancelado", "cancel");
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
                      initialFocus
                    />
                    <div className="mt-3 flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setShowRangePopover(false);
                          showToast("Filtro de rango cancelado", "cancel");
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

      {/* Mobile Cards */}
      <div className="grid gap-3 md:hidden">
        {paginatedMovements.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              No hay movimientos para mostrar
            </CardContent>
          </Card>
        ) : (
          paginatedMovements.map((mov) => {
            const movementType = getMovementTypeFromBackend(mov.tipo);
            const { displayText, codigoPedido } = formatDescriptionWithVenta(mov.descripcion, mov.codigo_pedido);
            const isVenta = movementType === "sale" && codigoPedido !== null;
            
            return (
              <Card key={mov.idmovimiento_caja}>
                <CardContent className="pt-4">
                  <div className="flex justify-between items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">
                          {displayText}
                        </p>
                        {isVenta && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            onClick={() => navigateToVenta(codigoPedido)}
                            title={`Ver venta ${codigoPedido}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(mov.fecha), "dd/MM/yyyy HH:mm", { locale: es })} • @
                        {mov.usuario_username}
                      </p>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      {(movementType === "sale" || movementType === "expense") ? (
                        <p
                          className={`font-bold ${mov.monto < 0 ? "text-red-500" : "text-green-500"}`}
                        >
                          {mov.monto > 0 ? "+" : ""}
                          {formatAmount(Math.abs(mov.monto))} Bs
                        </p>
                      ) : (
                        <p className="font-bold text-muted-foreground">-</p>
                      )}
                      <Badge
                        className={
                          movementType === "sale"
                            ? "bg-green-500 hover:bg-green-600"
                            : movementType === "expense"
                              ? "bg-red-500 hover:bg-red-600"
                              : ""
                        }
                        variant={
                          movementType === "open"
                            ? "secondary"
                            : movementType === "close"
                              ? "outline"
                              : "default"
                        }
                      >
                        {movementType === "open"
                          ? "Apertura"
                          : movementType === "close"
                            ? "Cierre"
                            : movementType === "sale"
                              ? "Ingreso"
                              : "Egreso"}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block">
        <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
          <CardTitle>Movimientos</CardTitle>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              Mostrando {paginatedMovements.length > 0 ? ((currentPage - 1) * ITEMS_PER_PAGE) + 1 : 0} - {Math.min(currentPage * ITEMS_PER_PAGE, sortedMovements.length)} de {sortedMovements.length}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-0">
              <thead>
                <tr className="border-b">
                  <th
                    className="text-left py-3 px-2 font-medium text-sm cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={toggleSortOrder}
                  >
                    <div className="flex items-center gap-1">
                      Fecha
                      <ArrowUpDown className="h-3 w-3" />
                      <span className="text-xs text-muted-foreground ml-1">
                        {sortOrder === "desc"
                          ? "(más reciente)"
                          : "(más antiguo)"}
                      </span>
                    </div>
                  </th>
                  <th className="text-left py-3 px-2 font-medium text-sm">
                    Tipo
                  </th>
                  <th className="text-left py-3 px-2 font-medium text-sm">
                    Descripción
                  </th>
                  <th className="text-left py-3 px-2 font-medium text-sm">
                    Usuario
                  </th>
                  <th className="text-right py-3 px-2 font-medium text-sm">
                    Monto
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedMovements.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-muted-foreground"
                    >
                      No hay movimientos para mostrar
                    </td>
                  </tr>
                ) : (
                  paginatedMovements.map((mov) => {
                    const movementType = getMovementTypeFromBackend(mov.tipo);
                    const { displayText, codigoPedido } = formatDescriptionWithVenta(mov.descripcion, mov.codigo_pedido);
                    const isVenta = movementType === "sale" && codigoPedido !== null;
                    
                    return (
                      <tr key={mov.idmovimiento_caja} className="border-b last:border-0">
                        <td className="py-3 px-2 text-sm">
                          {format(new Date(mov.fecha), "dd/MM/yyyy HH:mm", { locale: es })}
                        </td>
                        <td className="py-3 px-2">
                          <Badge
                            className={
                              movementType === "sale"
                                ? "bg-green-500 hover:bg-green-600"
                                : movementType === "expense"
                                  ? "bg-red-500 hover:bg-red-600"
                                  : ""
                            }
                            variant={
                              movementType === "open"
                                ? "secondary"
                                : movementType === "close"
                                  ? "outline"
                                  : "default"
                            }
                          >
                            {movementType === "open"
                              ? "Apertura"
                              : movementType === "close"
                                ? "Cierre"
                                : movementType === "sale"
                                  ? "Ingreso"
                                  : "Egreso"}
                          </Badge>
                        </td>
                        <td className="py-3 px-2 text-sm">
                          <div className="flex items-center gap-2">
                            <span>{displayText}</span>
                            {isVenta && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 shrink-0"
                                onClick={() => navigateToVenta(codigoPedido)}
                                title={`Ver venta ${codigoPedido}`}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-sm">@{mov.usuario_username}</td>
                        <td
                          className={`py-3 px-2 text-right font-medium ${
                            movementType === "sale" || movementType === "expense"
                              ? mov.monto < 0
                                ? "text-red-500"
                                : "text-green-500"
                              : "text-muted-foreground"
                          }`}
                        >
                          {movementType === "sale" || movementType === "expense" ? (
                            <>
                              {mov.monto > 0 ? "+" : ""}
                              {formatAmount(Math.abs(mov.monto))} Bs
                            </>
                          ) : (
                            "-"
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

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
                    
                    return (
                      <Button
                        key={pageNumber}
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

      {/* Register Dialog */}
      <Dialog
        open={showRegisterDialog}
        onOpenChange={handleRegisterOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar Movimiento</DialogTitle>
            <DialogDescription>
              Selecciona el tipo de movimiento, ingresa el monto y la
              descripción.
              {isAdminMultiTienda && selectedTienda && (
                <span className="block text-xs mt-1 text-muted-foreground">
                  Tienda: {TIENDAS.find(t => t.id === selectedTienda)?.nombre}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select
                value={registerType}
                onValueChange={(value: "income" | "expense") =>
                  setRegisterType(value)
                }
                disabled={isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="income">Ingreso</SelectItem>
                  <SelectItem
                    value="expense"
                    className="hover:bg-red-500 hover:text-white focus:bg-red-500 focus:text-white"
                  >
                    Egreso
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Monto (Bs)</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={registerAmount}
                onChange={(e) => {
                  setRegisterAmount(e.target.value);
                  setFieldErrors(prev => prev.filter(error => error.field !== "amount"));
                }}
                onWheel={handleWheel}
                placeholder="0.00"
                disabled={isSubmitting}
                className={`[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${getFieldClassName("amount")}`}
              />
              {fieldErrors.some(e => e.field === "amount") && (
                <p className="text-xs text-red-500">
                  {fieldErrors.find(e => e.field === "amount")?.message}
                </p>
              )}
              {registerType === "expense" && cashBox && (
                <p className="text-xs text-muted-foreground">
                  Saldo actual: {formatAmount(cashBox.total)} Bs
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Descripción</Label>
              <Input
                value={registerDescription}
                onChange={(e) => {
                  setRegisterDescription(e.target.value);
                  setFieldErrors(prev => prev.filter(error => error.field !== "description"));
                }}
                placeholder="Escribe o elige un atajo"
                disabled={isSubmitting}
                className={getFieldClassName("description")}
              />
              {fieldErrors.some(e => e.field === "description") && (
                <p className="text-xs text-red-500">
                  {fieldErrors.find(e => e.field === "description")?.message}
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {(registerType === "expense"
                  ? ["REFRIGERIO", "PAGO PROVEEDORES", "PAGO SERVICIOS", "SUELDOS Y ANTICIPOS", "VARIOS"]
                  : ["REMESA PARA CAMBIOS"]
                ).map((atajo) => (
                  <button
                    key={atajo}
                    type="button"
                    className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-muted"
                    onClick={() => {
                      setRegisterDescription(atajo);
                      setFieldErrors(prev => prev.filter(error => error.field !== "description"));
                    }}
                  >
                    {atajo}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="destructive"
              onClick={handleCancelRegister}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button onClick={handleRegister} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Registrando...
                </>
              ) : (
                "Registrar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Cash Dialog */}
      <Dialog
        open={showCloseDialog}
        onOpenChange={handleCloseOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar Caja</DialogTitle>
            <DialogDescription>
              Confirma el monto actual de la caja para registrar el cierre.
              {isAdminMultiTienda && selectedTienda && (
                <span className="block text-xs mt-1 text-muted-foreground">
                  Tienda: {TIENDAS.find(t => t.id === selectedTienda)?.nombre}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={cierreDelDia ? "default" : "outline"} onClick={() => setCierreDelDia(true)}>
                Cierre del día
              </Button>
              <Button type="button" variant={!cierreDelDia ? "default" : "outline"} onClick={() => setCierreDelDia(false)}>
                Solo cerrar
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {cierreDelDia
                ? "Al terminar la jornada: se cuenta el efectivo, se guarda y se imprime el arqueo."
                : "Cierre momentáneo: no hace el arqueo; podrás hacerlo al cerrar al final del día."}
            </p>
            {cierreDelDia && selectedTienda && (
              <FormularioCierreDelDia
                tiendaId={selectedTienda}
                efectivo={efectivoEntregado}
                setEfectivo={setEfectivoEntregado}
                motivo={motivoDiferencia}
                setMotivo={setMotivoDiferencia}
                onListo={onListoArqueo}
              />
            )}
            {!cierreDelDia && (
            <div className="space-y-2">
              <Label>Monto de cierre (Bs)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={closeAmount}
                readOnly
                disabled={true}
                className="bg-muted cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <p className="text-sm text-muted-foreground">
                El monto se establece automáticamente según el saldo actual de la caja.
              </p>
            </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="destructive"
              onClick={handleCancelClose}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button 
              variant="outline" 
              onClick={handleCloseCash}
              disabled={isSubmitting || (cierreDelDia && !!faltaArqueo)}
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Cerrando...
                </>
              ) : (
                "Cerrar Caja"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selectedTienda && (
        <ArqueoDialog open={showArqueo} onOpenChange={setShowArqueo} tiendaId={selectedTienda} esAdmin={esAdmin} />
      )}

      {/* Open Cash Dialog */}
      <Dialog
        open={showOpenDialog}
        onOpenChange={handleOpenOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abrir Caja</DialogTitle>
            <DialogDescription>
              Confirma el monto inicial para abrir la caja.
              {isAdminMultiTienda && selectedTienda && (
                <span className="block text-xs mt-1 text-muted-foreground">
                  Tienda: {TIENDAS.find(t => t.id === selectedTienda)?.nombre}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Monto de apertura (Bs)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={openAmount}
                readOnly
                disabled={true}
                className="bg-muted cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <p className="text-sm text-muted-foreground">
                El monto se establece automáticamente según el saldo actual de la caja.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="destructive"
              onClick={handleCancelOpen}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button 
              variant="default"
              onClick={handleOpenCash}
              disabled={isSubmitting}
              className="bg-green-500 hover:bg-green-600"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Abriendo...
                </>
              ) : (
                "Abrir Caja"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}