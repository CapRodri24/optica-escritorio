// src/pages/Dashboard.tsx
import { useAuth, getUserPermissions } from "@/context/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import {
  ShoppingCart, History, Wallet, Package, UserCog, BarChart3,
  Warehouse, CircleDot, Ruler, TrendingUp, TrendingDown, Calendar,
  Clock, Award, Sparkles, Eye, ArrowRight, Glasses, Store
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  getDashboardStats,
  getSalesVariation,
  getDailyGoalProgress,
  getDashboardStatsByStore,
  getSalesVariationByStore,
  getDailyGoalProgressByStore,
  DashboardStats,
  SalesVariation,
  DailyGoalProgress,
  StoreDashboardData
} from "@/api/DashboardApi";
import { useStore } from "@/context/StoreContext";

// Definición de accesos rápidos con permisos
const allShortcuts = [
  { to: "/ventas", label: "Nueva Venta", icon: ShoppingCart, permission: "ventas", color: "from-emerald-500 to-teal-500", bg: "bg-emerald-50", iconColor: "text-emerald-600" },
  { to: "/medidas", label: "Tomar Medidas", icon: Ruler, permission: "medidas", color: "from-blue-500 to-cyan-500", bg: "bg-blue-50", iconColor: "text-blue-600" },
  { to: "/historial", label: "Historial Ventas", icon: History, permission: "historial", color: "from-sky-500 to-indigo-500", bg: "bg-sky-50", iconColor: "text-sky-600" },
  { to: "/caja", label: "Caja", icon: Wallet, permission: "caja", color: "from-amber-500 to-orange-500", bg: "bg-amber-50", iconColor: "text-amber-600" },
  { to: "/materiales", label: "Materiales", icon: Package, permission: "materiales", color: "from-teal-500 to-green-500", bg: "bg-teal-50", iconColor: "text-teal-600" },
  { to: "/bodega", label: "Bodega", icon: Warehouse, permission: "bodega", color: "from-orange-500 to-red-500", bg: "bg-orange-50", iconColor: "text-orange-600" },
  { to: "/organicos", label: "Orgánicos", icon: CircleDot, permission: "organicos", color: "from-lime-500 to-green-500", bg: "bg-lime-50", iconColor: "text-lime-600" },
  { to: "/usuarios", label: "Usuarios", icon: UserCog, permission: "usuarios", color: "from-rose-500 to-pink-500", bg: "bg-rose-50", iconColor: "text-rose-600" },
  { to: "/reportes", label: "Reportes", icon: BarChart3, permission: "reportes", color: "from-indigo-500 to-purple-500", bg: "bg-indigo-50", iconColor: "text-indigo-600" },
];

const Dashboard = () => {
  const { user } = useAuth();
  const { selectedTienda, tiendas, tiendaNombre } = useStore();
  const navigate = useNavigate();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [greeting, setGreeting] = useState("");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [salesVariation, setSalesVariation] = useState<SalesVariation>({
    hoy: 0,
    ayer: 0,
    porcentaje: 0,
    esPositivo: true
  });
  const [dailyGoal, setDailyGoal] = useState<DailyGoalProgress>({
    actual: 0,
    meta: 10,
    porcentaje: 0
  });

  // Estado para datos por tienda (cuando está seleccionado "todas")
  const [storesData, setStoresData] = useState<StoreDashboardData[]>([]);
  const [isAllStoresMode, setIsAllStoresMode] = useState(false);

  // Obtener permisos del usuario
  const userPermissions = useMemo(() => {
    if (!user) return [];
    return getUserPermissions(user);
  }, [user]);

  // Cargar datos del dashboard
  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Verificar si estamos en modo "todas las tiendas"
        const isAllStores = selectedTienda === "todas" && user?.role === "Administrador" && tiendas.length > 1;
        setIsAllStoresMode(isAllStores);

        if (isAllStores) {
          // Cargar datos por tienda
          const [storesStatsData, storesVariationData, storesGoalData] = await Promise.all([
            getDashboardStatsByStore(),
            getSalesVariationByStore(),
            getDailyGoalProgressByStore()
          ]);

          // Combinar datos por tienda
          const combinedData: StoreDashboardData[] = tiendas.map(tienda => {
            const storeId = tienda.id;
            const stats = storesStatsData.find(s => s.id_tienda === parseInt(storeId));
            const variation = storesVariationData.find(v => v.id_tienda === parseInt(storeId));
            const goal = storesGoalData.find(g => g.id_tienda === parseInt(storeId));

            return {
              id_tienda: parseInt(storeId),
              nombre_tienda: tienda.nombre,
              ventasHoy: stats?.ventasHoy || 0,
              ventasAyer: stats?.ventasAyer || 0,
              productosBajoStock: stats?.productosBajoStock || 0,
              cajaAbierta: stats?.cajaAbierta || false,
              ultimaVenta: stats?.ultimaVenta || "Sin ventas",
              variacion: {
                hoy: variation?.hoy || 0,
                ayer: variation?.ayer || 0,
                porcentaje: variation?.porcentaje || 0,
                esPositivo: variation?.esPositivo !== undefined ? variation.esPositivo : true
              },
              lentesVendidos: goal?.actual || 0,
              metaLentes: goal?.meta || 10,
              porcentajeLentes: goal?.porcentaje || 0
            };
          });

          setStoresData(combinedData);
          setStats(null); // No usar stats consolidados
        } else {
          // Cargar datos consolidados (una tienda específica o vendedor)
          const [statsData, variationData, goalData] = await Promise.all([
            getDashboardStats(),
            getSalesVariation(),
            getDailyGoalProgress()
          ]);

          setStats(statsData);
          setSalesVariation(variationData);
          setDailyGoal(goalData);
          setStoresData([]);
        }

      } catch (err) {
        console.error("Error loading dashboard data:", err);
        setError("No se pudieron cargar los datos del dashboard");
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();

    // Actualizar datos cada 30 segundos
    const updateInterval = setInterval(() => {
      const isAllStores = selectedTienda === "todas" && user?.role === "Administrador" && tiendas.length > 1;

      if (isAllStores) {
        Promise.all([
          getDashboardStatsByStore(),
          getSalesVariationByStore(),
          getDailyGoalProgressByStore()
        ])
        .then(([storesStatsData, storesVariationData, storesGoalData]) => {
          const combinedData: StoreDashboardData[] = tiendas.map(tienda => {
            const storeId = tienda.id;
            const stats = storesStatsData.find(s => s.id_tienda === parseInt(storeId));
            const variation = storesVariationData.find(v => v.id_tienda === parseInt(storeId));
            const goal = storesGoalData.find(g => g.id_tienda === parseInt(storeId));

            return {
              id_tienda: parseInt(storeId),
              nombre_tienda: tienda.nombre,
              ventasHoy: stats?.ventasHoy || 0,
              ventasAyer: stats?.ventasAyer || 0,
              productosBajoStock: stats?.productosBajoStock || 0,
              cajaAbierta: stats?.cajaAbierta || false,
              ultimaVenta: stats?.ultimaVenta || "Sin ventas",
              variacion: {
                hoy: variation?.hoy || 0,
                ayer: variation?.ayer || 0,
                porcentaje: variation?.porcentaje || 0,
                esPositivo: variation?.esPositivo !== undefined ? variation.esPositivo : true
              },
              lentesVendidos: goal?.actual || 0,
              metaLentes: goal?.meta || 10,
              porcentajeLentes: goal?.porcentaje || 0
            };
          });
          setStoresData(combinedData);
        })
        .catch(err => {
          console.error("Error updating dashboard data:", err);
          // No actualizar el estado en caso de error, mantener los datos anteriores
        });
      } else {
        Promise.all([
          getDashboardStats(),
          getSalesVariation(),
          getDailyGoalProgress()
        ])
        .then(([statsData, variationData, goalData]) => {
          setStats(statsData);
          setSalesVariation(variationData);
          setDailyGoal(goalData);
        })
        .catch(err => {
          console.error("Error updating dashboard data:", err);
          // No actualizar el estado en caso de error, mantener los datos anteriores
        });
      }
    }, 30000);

    return () => clearInterval(updateInterval);
  }, [selectedTienda, tiendas.length, user?.id, user?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  // Actualizar hora y saludo según Bolivia, independientemente del dispositivo.
  useEffect(() => {
    const actualizarHora = () => {
      const ahora = new Date();
      setCurrentTime(ahora);
      const horaBolivia = Number(new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/La_Paz',
        hour: '2-digit',
        hourCycle: 'h23'
      }).format(ahora));
      if (horaBolivia < 12) setGreeting("Buenos días");
      else if (horaBolivia < 18) setGreeting("Buenas tardes");
      else setGreeting("Buenas noches");
    };

    actualizarHora();
    const timer = setInterval(actualizarHora, 1000);
    return () => clearInterval(timer);
  }, []);

  // Filtrar accesos rápidos según permisos
  const shortcuts = allShortcuts.filter(s => {
    if (!user) return false;
    return userPermissions.includes(s.permission as any);
  });

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('es-BO', { timeZone: 'America/La_Paz', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: 'BOB',
      minimumFractionDigits: 2,
    }).format(value);
  };

  // Mostrar loading mientras se cargan los datos
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"></div>
          <p className="mt-4 text-muted-foreground">Cargando dashboard...</p>
        </div>
      </div>
    );
  }

  // Mostrar error si falla la carga
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center text-red-600">
          <p className="text-lg font-semibold">Error</p>
          <p>{error}</p>
          <Button
            className="mt-4"
            onClick={() => window.location.reload()}
          >
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header con saludo y hora */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              {greeting}, {user?.name?.split(" ")[0] || "Usuario"}!
            </h1>
            <Sparkles className="w-5 h-5 text-yellow-500 animate-pulse" />
          </div>
          <p className="text-muted-foreground flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            {currentTime.toLocaleDateString('es-BO', {
              timeZone: 'America/La_Paz',
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
            <Clock className="w-4 h-4 ml-2" />
            {formatTime(currentTime)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {user?.role && (
            <Badge variant="outline" className="px-3 py-1 text-sm border-primary/20 bg-primary/5">
              <Eye className="w-4 h-4 mr-1 text-primary" />
              {user.role}
            </Badge>
          )}
          {isAllStoresMode && (
            <Badge variant="outline" className="px-3 py-1 text-sm border-blue-500/20 bg-blue-500/5 text-blue-600">
              <Store className="w-4 h-4 mr-1" />
              {tiendaNombre}
            </Badge>
          )}
          {!isAllStoresMode && tiendas.length === 1 && (
            <Badge variant="outline" className="px-3 py-1 text-sm border-primary/20 bg-primary/5">
              <Store className="w-4 h-4 mr-1 text-primary" />
              {tiendas[0]?.nombre}
            </Badge>
          )}
        </div>
      </div>

      {/* Modo: Todas las tiendas - Mostrar datos por tienda */}
      {isAllStoresMode && storesData.length > 0 ? (
        <>
          {/* Tarjetas de estadísticas por tienda */}
          {storesData.map((store, index) => (
            <div key={store.id_tienda} className="space-y-3">
              <div className="flex items-center gap-2">
                <Store className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold">{store.nombre_tienda}</h2>
              </div>

              {/* 3 tarjetas por tienda */}
              <div className="grid gap-4 md:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                {/* Tarjeta 1: Ventas Hoy */}
                <Card className="relative overflow-hidden group hover:shadow-lg transition-all">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Ventas Hoy</p>
                        <h3 className="text-2xl font-bold mt-1">{formatCurrency(store.ventasHoy)}</h3>
                        <div className="flex items-center gap-1 mt-2">
                          {store.variacion.esPositivo ? (
                            <TrendingUp className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <TrendingDown className="w-4 h-4 text-red-500" />
                          )}
                          <span className={`text-xs font-medium ${store.variacion.esPositivo ? 'text-emerald-600' : 'text-red-600'}`}>
                            {store.variacion.esPositivo ? '+' : ''}{store.variacion.porcentaje.toFixed(1)}% vs ayer
                          </span>
                        </div>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                        <TrendingUp className="w-6 h-6 text-emerald-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Tarjeta 2: Estado de Caja */}
                <Card className="relative overflow-hidden group hover:shadow-lg transition-all">
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-orange-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Estado de Caja</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className={`w-2 h-2 rounded-full ${store.cajaAbierta ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                          <h3 className="text-lg font-bold">{store.cajaAbierta ? 'Abierta' : 'Cerrada'}</h3>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          Última venta: {store.ultimaVenta}
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center">
                        <Wallet className="w-6 h-6 text-amber-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Tarjeta 3: Stock Bajo */}
                <Card className="relative overflow-hidden group hover:shadow-lg transition-all">
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Stock Bajo</p>
                        <h3 className="text-2xl font-bold mt-1">{store.productosBajoStock}</h3>
                        <p className="text-xs text-amber-600 mt-2">
                          Revisar inventario
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                        <Package className="w-6 h-6 text-purple-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Lentes vendidos hoy por tienda */}
              <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                        <Glasses className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold">Lentes Vendidos Hoy</h3>
                        <p className="text-sm text-muted-foreground">
                          {store.lentesVendidos} de {store.metaLentes} lentes
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
                      {store.porcentajeLentes.toFixed(1)}% completado
                    </Badge>
                  </div>
                  <Progress value={store.porcentajeLentes} className="h-2 bg-primary/20" />
                </CardContent>
              </Card>
            </div>
          ))}
        </>
      ) : (
        <>
          {/* Modo: Una tienda específica o vendedor - Mostrar datos consolidados */}
          {stats && (
            <>
              {/* Tarjetas de estadísticas - 3 tarjetas */}
              <div className="grid gap-4 md:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                {/* Tarjeta 1: Ventas Hoy */}
                <Card className="relative overflow-hidden group hover:shadow-lg transition-all">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Ventas Hoy</p>
                        <h3 className="text-2xl font-bold mt-1">{formatCurrency(stats.ventasHoy)}</h3>
                        <div className="flex items-center gap-1 mt-2">
                          {salesVariation.esPositivo ? (
                            <TrendingUp className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <TrendingDown className="w-4 h-4 text-red-500" />
                          )}
                          <span className={`text-xs font-medium ${salesVariation.esPositivo ? 'text-emerald-600' : 'text-red-600'}`}>
                            {salesVariation.esPositivo ? '+' : ''}{salesVariation.porcentaje.toFixed(1)}% vs ayer
                          </span>
                        </div>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                        <TrendingUp className="w-6 h-6 text-emerald-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Tarjeta 2: Estado de Caja */}
                <Card className="relative overflow-hidden group hover:shadow-lg transition-all">
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-orange-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Estado de Caja</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className={`w-2 h-2 rounded-full ${stats.cajaAbierta ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                          <h3 className="text-lg font-bold">{stats.cajaAbierta ? 'Abierta' : 'Cerrada'}</h3>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          Última venta: {stats.ultimaVenta}
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center">
                        <Wallet className="w-6 h-6 text-amber-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Tarjeta 3: Stock Bajo */}
                <Card className="relative overflow-hidden group hover:shadow-lg transition-all">
                  <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Stock Bajo</p>
                        <h3 className="text-2xl font-bold mt-1">{stats.productosBajoStock}</h3>
                        <p className="text-xs text-amber-600 mt-2">
                          Revisar inventario
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center">
                        <Package className="w-6 h-6 text-purple-600" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Lentes vendidos hoy */}
              <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                        <Glasses className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold">Lentes Vendidos Hoy</h3>
                        <p className="text-sm text-muted-foreground">
                          {dailyGoal.actual} de {dailyGoal.meta} lentes
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
                      {dailyGoal.porcentaje.toFixed(1)}% completado
                    </Badge>
                  </div>
                  <Progress value={dailyGoal.porcentaje} className="h-2 bg-primary/20" />
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}

      {/* Accesos rápidos */}
      {shortcuts.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4">Accesos rápidos</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {shortcuts.map((item) => (
              <Card
                key={item.to}
                className="group cursor-pointer hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border-0 bg-gradient-to-br from-white to-gray-50/50 dark:from-gray-900 dark:to-gray-800/50"
                onClick={() => navigate(item.to)}
              >
                <CardContent className="p-6 flex flex-col items-center text-center gap-4">
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${item.bg} group-hover:scale-110 transition-transform duration-300`}>
                    <item.icon className={`w-8 h-8 ${item.iconColor}`} />
                  </div>
                  <div>
                    <span className="text-sm font-medium block">{item.label}</span>
                    <span className="text-xs text-muted-foreground group-hover:text-primary transition-colors flex items-center justify-center gap-1 mt-1">
                      Ir al módulo
                      <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-all group-hover:translate-x-1" />
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Footer con frase motivacional */}
      <div className="text-center pt-6">
        <p className="text-sm text-muted-foreground italic">
          "El éxito es la suma de pequeños esfuerzos repetidos día tras día"
        </p>
      </div>
    </div>
  );
};

export default Dashboard;