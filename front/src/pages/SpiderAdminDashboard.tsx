// src/pages/SpiderAdminDashboard.tsx
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Store, Users, LogOut, TrendingUp, DollarSign, BarChart3, Plus,
  Check, X, AlertCircle, Clock, Image, MapPin, Phone, Settings, Search,
  Calendar, CreditCard, History, Eye, ChevronDown, ChevronUp,
  Trash2, Edit, Upload, Banknote, Smartphone, AlertTriangle, Menu, Loader2, Building2, Pencil
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, 
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  getDashboardStats,
  getIngresosMensuales,
  getNegocios,
  getAdmins,
  createStore,
  updateUserLimit,
  updateStorePrice,
  registerPayment,
  getPaymentHistory,
  getRequests,
  approveRequest,
  rejectRequest,
  getTiendaLogos,
  saveTiendaLogo,
  NegocioRow,
  TiendaRow,
  StoreRequest,
  PaymentHistory,
  DashboardStats,
  IngresosPorMes,
  CreateStoreData,
  UpdateUserLimitData,
  UpdateStorePriceData,
  RegisterPaymentData,
  ApproveRequestData,
  RejectRequestData,
} from "@/api/SpiderAdminApi";

// Lista de países para teléfonos
const countries = [
  { name: "Bolivia", code: "+591", flag: "🇧🇴" },
  { name: "Argentina", code: "+54", flag: "🇦🇷" },
  { name: "Chile", code: "+56", flag: "🇨🇱" },
  { name: "Colombia", code: "+57", flag: "🇨🇴" },
  { name: "Costa Rica", code: "+506", flag: "🇨🇷" },
  { name: "Ecuador", code: "+593", flag: "🇪🇨" },
  { name: "España", code: "+34", flag: "🇪🇸" },
  { name: "Estados Unidos", code: "+1", flag: "🇺🇸" },
  { name: "México", code: "+52", flag: "🇲🇽" },
  { name: "Perú", code: "+51", flag: "🇵🇪" },
];

export default function SpiderAdminDashboard() {
  const { logout } = useAuth();
  const { toast } = useToast();

  // Estados para datos de API
  const [negocios, setNegocios] = useState<NegocioRow[]>([]);
  const [requests, setRequests] = useState<StoreRequest[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistory[]>([]);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats>({
    totalTiendas: 0,
    totalUsuarios: 0,
    totalIngresos: 0,
    requestsPendientes: 0,
  });
  const [ingresosMensuales, setIngresosMensuales] = useState<IngresosPorMes[]>([]);
  const [tiendaLogos, setTiendaLogos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Estados de UI
  const [targetNegocio, setTargetNegocio] = useState<NegocioRow | null>(null);
  const [targetStore, setTargetStore] = useState<{ adminId: string; storeId: string; currentLimit: number } | null>(null);
  const [targetPriceStore, setTargetPriceStore] = useState<{ storeId: string; currentPrice: number; storeName: string } | null>(null);
  const [targetPayment, setTargetPayment] = useState<{ adminId: string; storeId: string } | null>(null);
  const [viewPaymentHistory, setViewPaymentHistory] = useState<{ adminId: string; storeId: string; storeName: string } | null>(null);
  const [nuevaTienda, setNuevaTienda] = useState({
    nombre: "",
    ubicacion: "",
    telefono: "",
    countryCode: "+591",
    precio: 500
  });
  const [nuevoLimite, setNuevoLimite] = useState<number>(1);
  const [nuevoPrecio, setNuevoPrecio] = useState<number>(500);
  const [nuevoPago, setNuevoPago] = useState({
    monto: 500,
    metodo: "Efectivo" as "Efectivo" | "QR" | "Mixto",
    pagoEfectivo: "",
    pagoQR: "",
  });
  const [activeTab, setActiveTab] = useState("tiendas");
  const [expandedStores, setExpandedStores] = useState<Record<string, boolean>>({});
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState<string | null>(null);

  // Estados para aprobar solicitud con precio
  const [approveRequestData, setApproveRequestData] = useState<{ requestId: string; adminId: string; tiendaNombre: string } | null>(null);
  const [approvePrice, setApprovePrice] = useState<number>(500);

  // ============================================
  // FUNCIÓN DE CARGA (CON Y SIN SPINNER)
  // ============================================
  
  // Carga inicial (muestra el spinner de pantalla completa)
  const loadData = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const [stats, ingresos, negociosData, requestsData, logos] = await Promise.all([
        getDashboardStats(),
        getIngresosMensuales(),
        getNegocios(),
        getRequests(),
        getTiendaLogos(),
      ]);

      setDashboardStats(stats);
      setIngresosMensuales(ingresos);
      setNegocios(negociosData);
      setRequests(requestsData);
      setTiendaLogos(logos);

      const payments = await getPaymentHistory();
      setPaymentHistory(payments);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudieron cargar los datos",
        variant: "destructive",
      });
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [toast]);

  // Recarga silenciosa (sin spinner, para cuando se edita algo)
  const loadDataSilencioso = useCallback(async () => {
    await loadData(false);
  }, [loadData]);

  useEffect(() => {
    loadData(true);
  }, [loadData]);

  const requestsPendientes = requests.filter(r => r.estado === "pendiente").length;

  const canAddStore = nuevaTienda.nombre.trim() && nuevaTienda.ubicacion.trim() && nuevaTienda.telefono.trim();

  const isPaymentOverdue = (proximoPago: string) => {
    const today = new Date();
    const paymentDate = new Date(proximoPago);
    return paymentDate < today;
  };

  // ============================================
  // ACCIONES
  // ============================================

  const handleAddStore = async () => {
    if (!targetNegocio || !canAddStore || submitting) return;
    setSubmitting(true);

    try {
      const adminId = targetNegocio.usuarioId;
      if (!adminId) {
        throw new Error("El negocio no tiene un administrador asociado");
      }

      const data: CreateStoreData = {
        adminId: adminId,
        nombre: nuevaTienda.nombre.trim(),
        ubicacion: nuevaTienda.ubicacion.trim(),
        telefono: nuevaTienda.telefono.trim(),
        countryCode: nuevaTienda.countryCode,
        precio: nuevaTienda.precio || 500,
      };

      await createStore(data);
      await loadDataSilencioso(); // 👈 Cambiado

      toast({
        title: "Tienda añadida",
        description: `${data.nombre} fue añadida al negocio ${targetNegocio.nombreNegocio} con precio de Bs. ${data.precio}.`,
      });

      setTargetNegocio(null);
      setNuevaTienda({ nombre: "", ubicacion: "", telefono: "", countryCode: "+591", precio: 500 });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo añadir la tienda",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUserLimit = async () => {
    if (!targetStore || submitting) return;
    setSubmitting(true);

    try {
      const data: UpdateUserLimitData = {
        adminId: targetStore.adminId,
        storeId: targetStore.storeId,
        newLimit: nuevoLimite,
      };

      await updateUserLimit(data);
      await loadDataSilencioso(); // 👈 Cambiado

      toast({
        title: "Límite actualizado",
        description: `El límite de usuarios para la tienda se ha actualizado a ${nuevoLimite}.`,
      });

      setTargetStore(null);
      setNuevoLimite(1);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo actualizar el límite",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStorePrice = async () => {
    if (!targetPriceStore || submitting) return;
    setSubmitting(true);

    try {
      const data: UpdateStorePriceData = {
        storeId: targetPriceStore.storeId,
        price: nuevoPrecio,
      };

      await updateStorePrice(data);
      await loadDataSilencioso(); // 👈 Cambiado

      toast({
        title: "Precio actualizado",
        description: `El precio de la tienda ${targetPriceStore.storeName} se ha actualizado a Bs. ${nuevoPrecio}.`,
      });

      setTargetPriceStore(null);
      setNuevoPrecio(500);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo actualizar el precio",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterPayment = async () => {
    if (!targetPayment || submitting) return;
    setSubmitting(true);

    try {
      let montoTotal = nuevoPago.monto;
      let pagoEfectivo = undefined;
      let pagoQR = undefined;

      if (nuevoPago.metodo === "Mixto") {
        const efectivoNum = parseFloat(nuevoPago.pagoEfectivo) || 0;
        const qrNum = parseFloat(nuevoPago.pagoQR) || 0;
        montoTotal = efectivoNum + qrNum;
        pagoEfectivo = efectivoNum;
        pagoQR = qrNum;
      }

      if (montoTotal <= 0) {
        toast({
          title: "Error",
          description: "El monto del pago debe ser mayor a 0.",
          variant: "destructive",
        });
        setSubmitting(false);
        return;
      }

      const data: RegisterPaymentData = {
        adminId: targetPayment.adminId,
        storeId: targetPayment.storeId,
        monto: montoTotal,
        metodo: nuevoPago.metodo,
        pagoEfectivo,
        pagoQR,
      };

      await registerPayment(data);
      await loadDataSilencioso(); // 👈 Cambiado

      toast({
        title: "Pago registrado",
        description: `Se registró el pago de Bs. ${montoTotal}. La fecha de próximo pago se actualizó.`,
      });

      setTargetPayment(null);
      setNuevoPago({
        monto: 500,
        metodo: "Efectivo",
        pagoEfectivo: "",
        pagoQR: "",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo registrar el pago",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenApproveRequest = (requestId: string, adminId: string, tiendaNombre: string) => {
    setApproveRequestData({ requestId, adminId, tiendaNombre });
    setApprovePrice(500);
  };

  const handleConfirmApproveRequest = async () => {
    if (!approveRequestData || submitting) return;
    setSubmitting(true);

    try {
      const data: ApproveRequestData = { 
        requestId: approveRequestData.requestId, 
        adminId: approveRequestData.adminId 
      };
      const result = await approveRequest(data);
      await loadDataSilencioso(); // 👈 Cambiado

      if (result.tiendaId && approvePrice !== 500) {
        await updateStorePrice({
          storeId: result.tiendaId,
          price: approvePrice
        });
        await loadDataSilencioso(); // 👈 Cambiado
      }

      toast({
        title: "Solicitud aprobada",
        description: `La tienda "${approveRequestData.tiendaNombre}" ha sido creada con precio de Bs. ${approvePrice}.`,
      });

      setApproveRequestData(null);
      setApprovePrice(500);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo aprobar la solicitud",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRequest = async (requestId: string, adminId?: string) => {
    if (submitting) return;
    setSubmitting(true);

    try {
      const data: ApproveRequestData = {
        requestId,
        adminId: adminId || "",
      };

      await approveRequest(data);
      await loadDataSilencioso(); // 👈 Cambiado

      toast({
        title: "Solicitud aprobada",
        description: "La solicitud ha sido aprobada.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo aprobar la solicitud",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    if (submitting) return;
    setSubmitting(true);

    try {
      const data: RejectRequestData = { requestId };
      await rejectRequest(data);
      await loadDataSilencioso(); // 👈 Cambiado

      toast({
        title: "Solicitud rechazada",
        description: "La solicitud ha sido rechazada.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo rechazar la solicitud",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoUpload = async (tiendaId: string, file: File) => {
    setUploadingLogo(tiendaId);
    try {
      await saveTiendaLogo(tiendaId, file);
      
      const logos = await getTiendaLogos();
      setTiendaLogos(logos);
      
      toast({
        title: "Logo actualizado",
        description: "El logo de la tienda se ha actualizado correctamente.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo subir el logo",
        variant: "destructive",
      });
    } finally {
      setUploadingLogo(null);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  const getStorePaymentHistory = (storeId: string) => {
    return paymentHistory.filter(p => p.tiendaId === storeId).sort((a, b) =>
      new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
    );
  };

  const toggleStoreExpand = (storeId: string) => {
    setExpandedStores(prev => ({
      ...prev,
      [storeId]: !prev[storeId]
    }));
  };

  const pagoEfectivoNum = parseFloat(nuevoPago.pagoEfectivo) || 0;
  const pagoQRNum = parseFloat(nuevoPago.pagoQR) || 0;
  const totalPagadoMixto = pagoEfectivoNum + pagoQRNum;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Cargando panel de administración...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header - Responsive */}
      <header className="h-14 border-b border-border bg-card/80 flex items-center justify-between px-3 sm:px-4 md:px-8 sticky top-0 z-30">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary" />
          </div>
          <span className="font-bold text-foreground text-xs sm:text-sm truncate">
            Spider Admin Panel
          </span>
          {requestsPendientes > 0 && (
            <Badge variant="destructive" className="ml-1 sm:ml-2 px-1.5 py-0 text-[10px] sm:text-xs">
              {requestsPendientes}
            </Badge>
          )}
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          className="text-muted-foreground hover:text-destructive hidden sm:flex"
        >
          <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
          <span className="text-xs sm:text-sm">Cerrar Sesión</span>
        </Button>

        <div className="flex sm:hidden">
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[250px] sm:w-[300px]">
              <div className="flex flex-col h-full">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <BarChart3 className="w-4 h-4 text-primary" />
                  </div>
                  <span className="font-bold text-foreground text-sm">Spider Admin</span>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="text-muted-foreground hover:text-destructive justify-start"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Cerrar Sesión
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-3 sm:p-4 md:p-8 space-y-4 sm:space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-4">
          <Card className="stat-card">
            <CardContent className="p-2 sm:p-3 md:p-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <DollarSign className="w-4 h-4 sm:w-4.5 sm:h-4.5 md:w-5 md:h-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Ingresos</p>
                  <p className="text-sm sm:text-base md:text-xl font-bold text-foreground truncate">{dashboardStats.totalIngresos} Bs</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="stat-card">
            <CardContent className="p-2 sm:p-3 md:p-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-xl bg-accent flex items-center justify-center flex-shrink-0">
                  <Store className="w-4 h-4 sm:w-4.5 sm:h-4.5 md:w-5 md:h-5 text-accent-foreground" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Tiendas</p>
                  <p className="text-sm sm:text-base md:text-xl font-bold text-foreground">{dashboardStats.totalTiendas}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="stat-card">
            <CardContent className="p-2 sm:p-3 md:p-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-xl bg-blue-500/10 flex items-center justify-center flex-shrink-0">
                  <Users className="w-4 h-4 sm:w-4.5 sm:h-4.5 md:w-5 md:h-5 text-blue-500" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Usuarios</p>
                  <p className="text-sm sm:text-base md:text-xl font-bold text-foreground">{dashboardStats.totalUsuarios}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="stat-card cursor-pointer hover:border-primary/50 col-span-2 sm:col-span-2 md:col-span-1"
            onClick={() => setActiveTab("solicitudes")}>
            <CardContent className="p-2 sm:p-3 md:p-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-xl bg-yellow-500/10 flex items-center justify-center flex-shrink-0 relative">
                  <AlertCircle className="w-4 h-4 sm:w-4.5 sm:h-4.5 md:w-5 md:h-5 text-yellow-500" />
                  {dashboardStats.requestsPendientes > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 sm:w-5 sm:h-5 bg-red-500 text-white text-[9px] sm:text-xs rounded-full flex items-center justify-center">
                      {dashboardStats.requestsPendientes}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Solicitudes</p>
                  <p className="text-sm sm:text-base md:text-xl font-bold text-foreground truncate">{dashboardStats.requestsPendientes}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Chart - Ingresos por Mes */}
        <Card className="glass-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-foreground">Ingresos por Mes</CardTitle>
          </CardHeader>
          <CardContent className="px-2 sm:px-4">
            <div className="w-full h-[180px] sm:h-[200px] md:h-[240px]">
              {ingresosMensuales.length > 0 && ingresosMensuales.some(i => i.total > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ingresosMensuales}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(210 15% 87%)" />
                    <XAxis dataKey="mes" fontSize={10} stroke="hsl(215 12% 50%)" />
                    <YAxis fontSize={10} stroke="hsl(215 12% 50%)" />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(0 0% 100%)",
                        border: "1px solid hsl(210 15% 87%)",
                        borderRadius: "8px",
                        fontSize: "11px",
                      }}
                      formatter={(value: number) => [`${value.toLocaleString()} Bs`, "Total"]}
                    />
                    <Bar dataKey="total" fill="hsl(174 60% 40%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full">
                  <p className="text-muted-foreground text-sm">No hay datos disponibles</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="w-full sm:w-auto flex flex-wrap gap-1 sm:gap-2">
            <TabsTrigger value="tiendas" className="flex-1 sm:flex-none text-xs sm:text-sm">
              <Store className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
              <span className="truncate">Tiendas</span>
            </TabsTrigger>
            <TabsTrigger value="solicitudes" className="flex-1 sm:flex-none text-xs sm:text-sm relative">
              <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
              <span className="truncate">Solicitudes</span>
              {requestsPendientes > 0 && (
                <Badge variant="destructive" className="ml-1 sm:ml-2 px-1.5 py-0 text-[9px] sm:text-xs">
                  {requestsPendientes}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tiendas">
            <Card className="glass-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs sm:text-sm font-medium text-foreground flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  Negocios y sus tiendas
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {negocios.map(n => (
                  <div key={n.id} className="border border-border rounded-lg p-3 sm:p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-primary" />
                          <p className="font-medium text-foreground text-sm sm:text-base truncate">{n.nombreNegocio}</p>
                        </div>
                        <p className="text-[10px] sm:text-xs text-muted-foreground truncate">
                          Encargado: {n.responsable} - {n.telefono}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-[10px] sm:text-xs">
                          {n.tiendas.length} {n.tiendas.length === 1 ? "tienda" : "tiendas"}
                        </Badge>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setTargetNegocio(n)}
                          className="text-xs h-7 sm:h-8 px-2 sm:px-3"
                          disabled={submitting || !n.usuarioId}
                        >
                          <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5 mr-1" />
                          <span className="hidden xs:inline">Añadir tienda</span>
                          <span className="xs:hidden">+</span>
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-2 sm:gap-3">
                      {n.tiendas.map(t => {
                        const isExpanded = expandedStores[t.id] || false;
                        const history = getStorePaymentHistory(t.id);
                        const logo = tiendaLogos[t.id] || "";
                        const isOverdue = isPaymentOverdue(t.proximoPago);

                        return (
                          <div key={t.id} className="border border-border rounded-lg bg-card/50 overflow-hidden">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between p-2 sm:p-3 gap-2">
                              <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                                {logo ? (
                                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg overflow-hidden border border-border flex-shrink-0">
                                    <img src={`data:image/png;base64,${logo}`} alt={t.nombre} className="w-full h-full object-cover" />
                                  </div>
                                ) : (
                                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                                    <Store className="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1 sm:gap-2">
                                    <p className="font-medium text-foreground text-xs sm:text-sm truncate">{t.nombre}</p>
                                    {isOverdue && (
                                      <Badge variant="destructive" className="text-[8px] sm:text-[10px] flex items-center gap-0.5 sm:gap-1">
                                        <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                        <span className="hidden xs:inline">Vencido</span>
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-[10px] sm:text-[11px] text-muted-foreground truncate">{t.ubicacion}</p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0 justify-end sm:justify-start">
                                <Badge variant="outline" className="text-[8px] sm:text-[10px]">
                                  <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                  {t.usuarios}/{t.limiteUsuarios}
                                </Badge>
                                <span className="text-[10px] sm:text-xs font-medium text-primary whitespace-nowrap">
                                  {t.montoPago} Bs
                                </span>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 w-6 sm:h-7 sm:w-7 p-0"
                                  onClick={() => toggleStoreExpand(t.id)}
                                >
                                  {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </Button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="border-t border-border p-2 sm:p-3 space-y-2 sm:space-y-3 bg-muted/20">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                                  <div className="space-y-1">
                                    <p className="text-[10px] sm:text-xs font-medium">Información de pago</p>
                                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[10px] sm:text-xs text-muted-foreground">
                                      <span className="flex items-center gap-0.5 sm:gap-1">
                                        <DollarSign className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                        Bs. {t.montoPago}
                                      </span>
                                      <span className={`flex items-center gap-0.5 sm:gap-1 ${isOverdue ? 'text-red-600 font-medium' : ''}`}>
                                        <Calendar className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                        <span className="hidden xs:inline">Próximo:</span>
                                        <span className="truncate max-w-[80px] sm:max-w-none">{formatDate(t.proximoPago)}</span>
                                        {isOverdue && (
                                          <span className="text-red-600 font-bold"> ⚠️ VENCIDO</span>
                                        )}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap gap-1 sm:gap-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-6 sm:h-7 text-[10px] sm:text-xs px-2 sm:px-3"
                                        onClick={() => setTargetPayment({ adminId: n.usuarioId || "", storeId: t.id })}
                                        disabled={submitting || !n.usuarioId}
                                      >
                                        <CreditCard className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                        Registrar pago
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-6 sm:h-7 text-[10px] sm:text-xs px-2 sm:px-3"
                                        onClick={() => {
                                          setTargetPriceStore({ storeId: t.id, currentPrice: t.montoPago, storeName: t.nombre });
                                          setNuevoPrecio(t.montoPago);
                                        }}
                                        disabled={submitting || !n.usuarioId}
                                      >
                                        <Pencil className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                        Editar precio
                                      </Button>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 sm:gap-2">
                                    <span className="text-[10px] sm:text-xs text-muted-foreground">Límite:</span>
                                    <Badge variant="outline" className="text-[10px] sm:text-xs">
                                      {t.limiteUsuarios} usuarios
                                    </Badge>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 w-6 sm:h-7 sm:w-7 p-0"
                                      onClick={() => {
                                        setTargetStore({ adminId: n.usuarioId || "", storeId: t.id, currentLimit: t.limiteUsuarios });
                                        setNuevoLimite(t.limiteUsuarios);
                                      }}
                                      disabled={submitting || !n.usuarioId}
                                    >
                                      <Settings className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                    </Button>
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] sm:text-xs font-medium flex items-center gap-0.5 sm:gap-1">
                                      <History className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                      Historial de pagos
                                    </p>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-5 sm:h-6 px-1.5 sm:px-2 text-[9px] sm:text-xs"
                                      onClick={() => setViewPaymentHistory({ adminId: n.usuarioId || "", storeId: t.id, storeName: t.nombre })}
                                    >
                                      <Eye className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                      Ver todos
                                    </Button>
                                  </div>
                                  {history.length > 0 ? (
                                    <div className="space-y-1">
                                      {history.slice(0, 3).map(p => (
                                        <div key={p.id} className="flex flex-wrap items-center justify-between text-[10px] sm:text-xs bg-muted/30 rounded px-1.5 sm:px-2 py-1 gap-1">
                                          <span className="truncate">{formatDate(p.fecha)}</span>
                                          <span className="font-medium text-primary">Bs. {p.monto}</span>
                                          <span className="text-muted-foreground">{p.metodo}</span>
                                        </div>
                                      ))}
                                      {history.length > 3 && (
                                        <p className="text-[8px] sm:text-[10px] text-muted-foreground text-center">
                                          +{history.length - 3} pagos más
                                        </p>
                                      )}
                                    </div>
                                  ) : (
                                    <p className="text-[10px] sm:text-xs text-muted-foreground">Sin pagos registrados</p>
                                  )}
                                </div>

                                {/* Logo upload */}
                                <div className="flex items-center gap-2 pt-1">
                                  <span className="text-[10px] sm:text-xs text-muted-foreground">Logo:</span>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-6 sm:h-7 px-2 sm:px-3 text-[9px] sm:text-xs"
                                    onClick={() => {
                                      const input = document.createElement('input');
                                      input.type = 'file';
                                      input.accept = 'image/*';
                                      input.onchange = (e) => {
                                        const file = (e.target as HTMLInputElement).files?.[0];
                                        if (file) handleLogoUpload(t.id, file);
                                      };
                                      input.click();
                                    }}
                                    disabled={uploadingLogo === t.id}
                                  >
                                    {uploadingLogo === t.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin mr-0.5 sm:mr-1" />
                                    ) : (
                                      <Image className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                    )}
                                    {logo ? "Cambiar" : "Subir"}
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="solicitudes">
            <Card className="glass-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-xs sm:text-sm font-medium text-foreground flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  Solicitudes
                </CardTitle>
              </CardHeader>
              <CardContent>
                {requests.length === 0 ? (
                  <p className="text-xs sm:text-sm text-muted-foreground">No hay solicitudes.</p>
                ) : (
                  <div className="space-y-3">
                    {requests.map(r => (
                      <div key={r.id} className="border border-border rounded-lg p-3 sm:p-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1 sm:gap-2">
                              <p className="font-medium text-sm sm:text-base truncate">{r.tiendaNombre}</p>
                              <Badge variant={
                                r.estado === "pendiente" ? "outline" :
                                  r.estado === "aprobada" ? "default" : "destructive"
                              } className="text-[9px] sm:text-xs">
                                {r.estado === "pendiente" ? (
                                  <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                ) : r.estado === "aprobada" ? (
                                  <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                ) : (
                                  <X className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                )}
                                {r.estado.charAt(0).toUpperCase() + r.estado.slice(1)}
                              </Badge>
                            </div>

                            {/* Tipo de solicitud */}
                            <div className="flex flex-wrap items-center gap-1 sm:gap-2">
                              <Badge variant="secondary" className="text-[8px] sm:text-[10px]">
                                {r.tipoLabel || (r.tipo === 'mas_usuarios' ? 'Solicitud de más usuarios' : 'Solicitud de nueva tienda')}
                              </Badge>
                              {r.tipo === 'mas_usuarios' && (
                                <>
                                  <Badge variant="outline" className="text-[8px] sm:text-[10px]">
                                    <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                    Solicita: +{r.cantidadSolicitada || r.cantidadUsuarios || 0} usuarios
                                  </Badge>
                                  {r.limiteAnterior !== undefined && (
                                    <Badge variant="outline" className="text-[8px] sm:text-[10px] bg-blue-50">
                                      Límite actual: {r.limiteAnterior} → Nuevo: {(r.limiteAnterior || 0) + (r.cantidadSolicitada || r.cantidadUsuarios || 0)}
                                    </Badge>
                                  )}
                                </>
                              )}
                              {r.tipo !== 'mas_usuarios' && (
                                <Badge variant="outline" className="text-[8px] sm:text-[10px] bg-green-50">
                                  <DollarSign className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" />
                                  Precio por defecto: Bs. 500
                                </Badge>
                              )}
                            </div>

                            <div className="text-[10px] sm:text-xs text-muted-foreground space-y-0.5">
                              {/* Negocio */}
                              <p className="flex items-center gap-1 sm:gap-2 truncate">
                                <Building2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 flex-shrink-0" />
                                <span className="truncate font-medium">
                                  {r.negocioNombre || "Negocio no asignado"}
                                </span>
                                {r.tiendaExistenteNombre && (
                                  <span className="text-muted-foreground">
                                    → Tienda: {r.tiendaExistenteNombre}
                                  </span>
                                )}
                              </p>

                              {/* Ubicación */}
                              <p className="flex items-center gap-1 sm:gap-2 truncate">
                                <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 flex-shrink-0" />
                                <span className="truncate">{r.ubicacion}</span>
                              </p>

                              {/* Teléfono */}
                              <p className="flex items-center gap-1 sm:gap-2 truncate">
                                <Phone className="w-2.5 h-2.5 sm:w-3 sm:h-3 flex-shrink-0" />
                                {r.countryCode || "+591"} {r.telefono}
                              </p>

                              {/* Solicitado por */}
                              <p className="truncate">Solicitado por: {r.adminName}</p>

                              {/* Fechas */}
                              <p className="text-[8px] sm:text-[10px]">
                                Fecha: {new Date(r.fechaSolicitud).toLocaleDateString()}
                                {r.fechaRespuesta && ` • Respondido: ${new Date(r.fechaRespuesta).toLocaleDateString()}`}
                              </p>

                              {/* Mensaje adicional si está aprobada */}
                              {r.estado === "aprobada" && r.mensaje && (
                                <p className="text-[8px] sm:text-[10px] text-green-600">
                                  ✓ {r.mensaje}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Botones de acción - solo para pendientes */}
                          {r.estado === "pendiente" && (
                            <div className="flex gap-1 flex-shrink-0">
                              <Button
                                size="sm"
                                className="h-7 px-2 sm:px-3 text-[10px] sm:text-xs bg-green-500 hover:bg-green-600 flex-1 sm:flex-none"
                                onClick={() => {
                                  if (r.tipo === 'mas_usuarios') {
                                    handleApproveRequest(r.id);
                                  } else {
                                    handleOpenApproveRequest(r.id, r.adminId, r.tiendaNombre);
                                  }
                                }}
                                disabled={submitting}
                              >
                                <Check className="w-3 h-3 mr-0.5 sm:mr-1" />
                                <span className="hidden xs:inline">Aprobar</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-7 px-2 sm:px-3 text-[10px] sm:text-xs flex-1 sm:flex-none"
                                onClick={() => handleRejectRequest(r.id)}
                                disabled={submitting}
                              >
                                <X className="w-3 h-3 mr-0.5 sm:mr-1" />
                                <span className="hidden xs:inline">Rechazar</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialog para añadir tienda */}
      <Dialog open={!!targetNegocio} onOpenChange={(open) => !open && setTargetNegocio(null)}>
        <DialogContent className="max-w-sm sm:max-w-md mx-4 sm:mx-auto">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Añadir tienda</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Registra una nueva tienda para el negocio {targetNegocio?.nombreNegocio}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs sm:text-sm">Nombre de la tienda</Label>
              <Input
                className="mt-1 text-sm"
                placeholder="Ej: Óptica Sur"
                value={nuevaTienda.nombre}
                onChange={e => setNuevaTienda({ ...nuevaTienda, nombre: e.target.value })}
                disabled={submitting}
              />
            </div>
            <div>
              <Label className="text-xs sm:text-sm">Ubicación</Label>
              <Input
                className="mt-1 text-sm"
                placeholder="Ej: Av. Ballivián #234"
                value={nuevaTienda.ubicacion}
                onChange={e => setNuevaTienda({ ...nuevaTienda, ubicacion: e.target.value })}
                disabled={submitting}
              />
            </div>
            <div>
              <Label className="text-xs sm:text-sm">Teléfono</Label>
              <div className="flex flex-col xs:flex-row gap-2 mt-1">
                <Select
                  value={nuevaTienda.countryCode}
                  onValueChange={(value) => setNuevaTienda(prev => ({ ...prev, countryCode: value }))}
                  disabled={submitting}
                >
                  <SelectTrigger className="w-full xs:w-[140px]">
                    <SelectValue placeholder="Código" />
                  </SelectTrigger>
                  <SelectContent>
                    {countries.map((country) => (
                      <SelectItem key={country.code} value={country.code}>
                        <span className="flex items-center gap-1">
                          <span>{country.flag}</span>
                          <span>{country.code}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  className="flex-1 text-sm"
                  placeholder="Ej: 71234567"
                  value={nuevaTienda.telefono}
                  onChange={e => setNuevaTienda({ ...nuevaTienda, telefono: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  disabled={submitting}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs sm:text-sm">Precio mensual (Bs.)</Label>
              <Input
                className="mt-1 text-sm"
                type="number"
                min={1}
                value={nuevaTienda.precio}
                onChange={e => setNuevaTienda({ ...nuevaTienda, precio: parseFloat(e.target.value) || 0 })}
                disabled={submitting}
              />
            </div>
            <div className="p-2 sm:p-3 bg-muted/30 rounded-lg">
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                <AlertCircle className="w-3 h-3 inline mr-1" />
                La nueva tienda tendrá un límite de <strong>3 usuarios</strong> por defecto.
              </p>
            </div>
          </div>
          <DialogFooter className="flex-col xs:flex-row gap-2">
            <Button variant="outline" onClick={() => setTargetNegocio(null)} disabled={submitting} className="w-full xs:w-auto">Cancelar</Button>
            <Button onClick={handleAddStore} disabled={!canAddStore || submitting || !targetNegocio?.usuarioId} className="w-full xs:w-auto">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {submitting ? "Añadiendo..." : "Añadir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para actualizar límite de usuarios */}
      <Dialog open={!!targetStore} onOpenChange={(open) => !open && setTargetStore(null)}>
        <DialogContent className="max-w-sm sm:max-w-md mx-4 sm:mx-auto">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Actualizar límite de usuarios</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Configura el número máximo de usuarios permitidos para esta tienda.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs sm:text-sm">Nuevo límite de usuarios</Label>
              <Input
                className="mt-1 text-sm"
                type="number"
                min={1}
                max={10}
                value={nuevoLimite}
                onChange={e => setNuevoLimite(Math.max(1, parseInt(e.target.value) || 1))}
                disabled={submitting}
              />
            </div>
            <div className="p-2 sm:p-3 bg-muted/30 rounded-lg">
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                <AlertCircle className="w-3 h-3 inline mr-1" />
                Límite actual: <strong>{targetStore?.currentLimit}</strong> usuarios
              </p>
            </div>
          </div>
          <DialogFooter className="flex-col xs:flex-row gap-2">
            <Button variant="outline" onClick={() => setTargetStore(null)} disabled={submitting} className="w-full xs:w-auto">Cancelar</Button>
            <Button onClick={handleUpdateUserLimit} disabled={submitting} className="w-full xs:w-auto">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {submitting ? "Actualizando..." : "Actualizar límite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para actualizar precio */}
      <Dialog open={!!targetPriceStore} onOpenChange={(open) => !open && setTargetPriceStore(null)}>
        <DialogContent className="max-w-sm sm:max-w-md mx-4 sm:mx-auto">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Actualizar precio</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Configura el precio mensual para la tienda {targetPriceStore?.storeName}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs sm:text-sm">Nuevo precio (Bs.)</Label>
              <Input
                className="mt-1 text-sm"
                type="number"
                min={1}
                value={nuevoPrecio}
                onChange={e => setNuevoPrecio(Math.max(1, parseFloat(e.target.value) || 1))}
                disabled={submitting}
              />
            </div>
            <div className="p-2 sm:p-3 bg-muted/30 rounded-lg">
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                <AlertCircle className="w-3 h-3 inline mr-1" />
                Precio actual: <strong>Bs. {targetPriceStore?.currentPrice}</strong>
              </p>
            </div>
          </div>
          <DialogFooter className="flex-col xs:flex-row gap-2">
            <Button variant="outline" onClick={() => setTargetPriceStore(null)} disabled={submitting} className="w-full xs:w-auto">Cancelar</Button>
            <Button onClick={handleUpdateStorePrice} disabled={submitting} className="w-full xs:w-auto">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {submitting ? "Actualizando..." : "Actualizar precio"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para aprobar solicitud de nueva tienda con precio */}
      <Dialog open={!!approveRequestData} onOpenChange={(open) => !open && setApproveRequestData(null)}>
        <DialogContent className="max-w-sm sm:max-w-md mx-4 sm:mx-auto">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Aprobar solicitud</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Configura el precio para la nueva tienda "{approveRequestData?.tiendaNombre}".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs sm:text-sm">Precio mensual (Bs.)</Label>
              <Input
                className="mt-1 text-sm"
                type="number"
                min={1}
                value={approvePrice}
                onChange={e => setApprovePrice(Math.max(1, parseFloat(e.target.value) || 1))}
                disabled={submitting}
              />
            </div>
            <div className="p-2 sm:p-3 bg-muted/30 rounded-lg">
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                <AlertCircle className="w-3 h-3 inline mr-1" />
                La tienda tendrá un límite de <strong>3 usuarios</strong> por defecto.
              </p>
            </div>
          </div>
          <DialogFooter className="flex-col xs:flex-row gap-2">
            <Button variant="outline" onClick={() => setApproveRequestData(null)} disabled={submitting} className="w-full xs:w-auto">Cancelar</Button>
            <Button onClick={handleConfirmApproveRequest} disabled={submitting} className="w-full xs:w-auto">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {submitting ? "Aprobando..." : "Aprobar con este precio"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para registrar pago */}
      <Dialog open={!!targetPayment} onOpenChange={(open) => !open && setTargetPayment(null)}>
        <DialogContent className="max-w-sm sm:max-w-md mx-4 sm:mx-auto">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Registrar pago</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Registra el pago de la tienda.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs sm:text-sm">Monto (Bs.)</Label>
              <Input
                className="mt-1 text-sm"
                type="number"
                min={1}
                value={nuevoPago.monto}
                onChange={e => setNuevoPago({ ...nuevoPago, monto: parseFloat(e.target.value) || 0 })}
                disabled={submitting}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
                <span className="text-[10px] sm:text-xs font-medium text-muted-foreground">MÉTODO DE PAGO</span>
              </div>

              <RadioGroup
                value={nuevoPago.metodo}
                onValueChange={(v) => setNuevoPago(prev => ({ ...prev, metodo: v as "Efectivo" | "QR" | "Mixto" }))}
                className="grid grid-cols-3 gap-1 sm:gap-2"
                disabled={submitting}
              >
                <div className="flex items-center space-x-1 sm:space-x-2">
                  <RadioGroupItem value="Efectivo" id="pago-efectivo" />
                  <Label htmlFor="pago-efectivo" className="flex items-center gap-0.5 sm:gap-1 text-xs sm:text-sm cursor-pointer">
                    <Banknote className="w-3 h-3 sm:w-4 sm:h-4" />
                    <span className="hidden xs:inline">Efectivo</span>
                  </Label>
                </div>
                <div className="flex items-center space-x-1 sm:space-x-2">
                  <RadioGroupItem value="QR" id="pago-qr" />
                  <Label htmlFor="pago-qr" className="flex items-center gap-0.5 sm:gap-1 text-xs sm:text-sm cursor-pointer">
                    <Smartphone className="w-3 h-3 sm:w-4 sm:h-4" />
                    <span className="hidden xs:inline">QR</span>
                  </Label>
                </div>
                <div className="flex items-center space-x-1 sm:space-x-2">
                  <RadioGroupItem value="Mixto" id="pago-mixto" />
                  <Label htmlFor="pago-mixto" className="flex items-center gap-0.5 sm:gap-1 text-xs sm:text-sm cursor-pointer">
                    <CreditCard className="w-3 h-3 sm:w-4 sm:h-4" />
                    <span className="hidden xs:inline">Mixto</span>
                  </Label>
                </div>
              </RadioGroup>

              {nuevoPago.metodo === "Mixto" && (
                <div className="bg-card rounded-lg border border-border p-2 sm:p-3 space-y-2 sm:space-y-3">
                  <div>
                    <Label className="text-[10px] sm:text-xs mb-1 sm:mb-2 block">Efectivo (Bs.)</Label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={nuevoPago.pagoEfectivo}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d+$/.test(val)) {
                          setNuevoPago(prev => ({ ...prev, pagoEfectivo: val }));
                        }
                      }}
                      className="text-right w-full text-sm"
                      placeholder="0"
                      disabled={submitting}
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] sm:text-xs mb-1 sm:mb-2 block">QR (Bs.)</Label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={nuevoPago.pagoQR}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "" || /^\d+$/.test(val)) {
                          setNuevoPago(prev => ({ ...prev, pagoQR: val }));
                        }
                      }}
                      className="text-right w-full text-sm"
                      placeholder="0"
                      disabled={submitting}
                    />
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm">
                    <span>Total pagado:</span>
                    <span className="font-bold text-green-600">
                      Bs. {totalPagadoMixto.toFixed(2)}
                    </span>
                  </div>
                  {totalPagadoMixto > 0 && (
                    <div className="text-[9px] sm:text-xs text-green-600">
                      ✓ Pago válido: Bs. {totalPagadoMixto.toFixed(2)}
                      {totalPagadoMixto < nuevoPago.monto && (
                        <span> (Faltan: Bs. {(nuevoPago.monto - totalPagadoMixto).toFixed(2)})</span>
                      )}
                    </div>
                  )}
                  {totalPagadoMixto > nuevoPago.monto && (
                    <div className="text-[9px] sm:text-xs text-red-600">
                      ⚠️ El total pagado excede el monto a pagar
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-2 sm:p-3 bg-muted/30 rounded-lg">
              <p className="text-[10px] sm:text-xs text-muted-foreground">
                <AlertCircle className="w-3 h-3 inline mr-1" />
                Al registrar el pago, la fecha de próximo pago se actualizará <strong>30 días</strong> a partir de la fecha actual de la tienda.
              </p>
            </div>
          </div>
          <DialogFooter className="flex-col xs:flex-row gap-2">
            <Button variant="outline" onClick={() => setTargetPayment(null)} disabled={submitting} className="w-full xs:w-auto">Cancelar</Button>
            <Button
              onClick={handleRegisterPayment}
              disabled={nuevoPago.monto <= 0 || (nuevoPago.metodo === "Mixto" && totalPagadoMixto !== nuevoPago.monto) || submitting}
              className="w-full xs:w-auto"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {submitting ? "Registrando..." : "Registrar pago"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para ver historial de pagos completo */}
      <Dialog open={!!viewPaymentHistory} onOpenChange={(open) => !open && setViewPaymentHistory(null)}>
        <DialogContent className="max-w-sm sm:max-w-2xl mx-4 sm:mx-auto">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">Historial de pagos</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              {viewPaymentHistory?.storeName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 max-h-[400px] overflow-y-auto py-2">
            {viewPaymentHistory && (
              <>
                {getStorePaymentHistory(viewPaymentHistory.storeId).length > 0 ? (
                  <div className="space-y-2">
                    {getStorePaymentHistory(viewPaymentHistory.storeId).map(p => (
                      <div key={p.id} className="border border-border rounded-lg p-2 sm:p-3">
                        <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-1 xs:gap-2">
                          <div>
                            <p className="text-sm sm:text-base font-medium">Bs. {p.monto}</p>
                            <p className="text-[10px] sm:text-xs text-muted-foreground">{formatDate(p.fecha)}</p>
                          </div>
                          <Badge variant="outline" className="text-[9px] sm:text-[10px] self-start xs:self-auto">
                            {p.metodo}
                          </Badge>
                        </div>
                        {p.metodo === "Mixto" && (
                          <div className="text-[9px] sm:text-xs text-muted-foreground mt-1">
                            Efectivo: Bs. {p.pagoEfectivo?.toFixed(2)} • QR: Bs. {p.pagoQR?.toFixed(2)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-muted-foreground">No hay pagos registrados para esta tienda.</p>
                )}
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewPaymentHistory(null)} className="w-full xs:w-auto">Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}