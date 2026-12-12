// src/components/AppLayout.tsx
import { NavLink, useLocation } from "react-router-dom";
import { useAuth, getUserPermissions, Permission } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import {
  Eye, ShoppingCart, Users, History, Wallet, Package, UserCog, BarChart3, LogOut, Menu, KeyRound, CircleDot, Store, LayoutDashboard, Ruler, Settings, EyeOff, CheckCircle2, XCircle, DollarSign, HelpCircle, AlertTriangle
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { changeUserPassword } from "@/api/UsuariosApi";

const allNavItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard" as Permission },
  { to: "/ventas", label: "Nueva Venta", icon: ShoppingCart, permission: "ventas" as Permission },
  { to: "/entregas", label: "Entregas Pendientes", icon: Package, permission: "entregas" as Permission },
  { to: "/pagos", label: "Pagos Pendientes", icon: DollarSign, permission: "pagos" as Permission },
  { to: "/medidas", label: "Tomar Medidas", icon: Ruler, permission: "medidas" as Permission },
  { to: "/clientes", label: "Clientes", icon: Users, permission: "clientes" as Permission },
  { to: "/historial", label: "Historial Ventas", icon: History, permission: "historial" as Permission },
  { to: "/caja", label: "Caja", icon: Wallet, permission: "caja" as Permission },
  { to: "/materiales", label: "Productos", icon: Package, permission: "materiales" as Permission },
  { to: "/organicos", label: "Orgánicos", icon: CircleDot, permission: "organicos" as Permission },
  { to: "/usuarios", label: "Usuarios", icon: UserCog, permission: "usuarios" as Permission },
  { to: "/reportes", label: "Reportes", icon: BarChart3, permission: "reportes" as Permission },
  { to: "/configuracion", label: "Configuración", icon: Settings, permission: "configuracion" as Permission },
];

const SOPORTE_NUMERO = "+59167461937";
const SOPORTE_MENSAJE = "Hola, necesito ayuda con el sistema de OPTISYSTEM";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, changePassword } = useAuth();
  const { selectedTienda, setSelectedTienda, tiendaNombre, tiendas, tiendaLogo } = useStore();
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);
  const [showPassword, setShowPassword] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", new1: "", new2: "" });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const location = useLocation();
  const { toast } = useToast();
  
  // ============================================
  // ALERTA DE FECHA DE PAGO VENCIDA
  // ============================================
  const [showFechaVencidaDialog, setShowFechaVencidaDialog] = useState(false);
  const [fechaVencidaInfo, setFechaVencidaInfo] = useState<{
    fecha: string;
    tiendaNombre: string;
    precio: number | null;
  } | null>(null);

  useEffect(() => {
    if (user && (user as any).fechaPagoVencida && (user as any).fechaPago) {
      const tiendaPrincipal = user.stores && user.stores.length > 0 ? user.stores[0] : null;
      
      const fechaFormateada = new Date((user as any).fechaPago).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      setFechaVencidaInfo({
        fecha: fechaFormateada,
        tiendaNombre: tiendaPrincipal?.nombre_tienda || "tu tienda",
        precio: tiendaPrincipal?.precio ?? null,
      });

      // Pequeño delay para que no choque con la carga
      setTimeout(() => {
        setShowFechaVencidaDialog(true);
      }, 500);
    }
  }, [user]);

  const isMedidor = user?.role === "Medidor";
  
  const getSelectedStoreName = () => {
    if (selectedTienda === "todas") return "Todas las tiendas";
    const tienda = tiendas.find(t => t.id === selectedTienda);
    return tienda?.nombre || "OPTISYSTEM";
  };

  const getSidebarTitle = () => {
    if (selectedTienda === "todas") return "Todas las tiendas";
    const tienda = tiendas.find(t => t.id === selectedTienda);
    return tienda?.nombre || "OPTISYSTEM";
  };

  const getLogoToShow = () => {
    if (tiendaLogo && selectedTienda !== "todas") {
      return `data:image/png;base64,${tiendaLogo}`;
    }
    return "/images/optilogo.png";
  };
  
  useEffect(() => {
    if (user && !isMedidor && selectedTienda === "todas" && user.tiendaId && tiendas.length === 1) {
      setSelectedTienda(user.tiendaId);
    }
    if (isMedidor && tiendas.length === 1 && !selectedTienda) {
      setSelectedTienda(tiendas[0].id);
    }
  }, [user, isMedidor, selectedTienda, tiendas, setSelectedTienda]);

  const userPermissions = useMemo(() => {
    if (!user) return [];
    return getUserPermissions(user);
  }, [user]);

  const navItems = useMemo(() => {
    return allNavItems.filter(item => {
      if (!user) return false;
      return userPermissions.includes(item.permission);
    });
  }, [user, userPermissions]);

  const [toastState, setToastState] = useState<{
    show: boolean;
    message: string;
    type: "success" | "error" | "cancel";
  }>({
    show: false,
    message: "",
    type: "success",
  });

  useEffect(() => {
    if (isMobile) setSidebarOpen(false);
  }, [location.pathname, isMobile]);

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

  const showToast = (message: string, type: "success" | "error" | "cancel") => {
    setToastState({ show: true, message, type });
    setTimeout(() => setToastState({ show: false, message: "", type: "success" }), 3000);
  };

  const validatePassword = (password: string): boolean => {
    if (password.length < 6) {
      showToast("La contraseña debe tener al menos 6 caracteres", "error");
      return false;
    }
    if (!/[a-zA-Z]/.test(password)) {
      showToast("La contraseña debe contener al menos una letra", "error");
      return false;
    }
    if (!/[0-9]/.test(password)) {
      showToast("La contraseña debe contener al menos un número", "error");
      return false;
    }
    return true;
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwords.current || !passwords.new1 || !passwords.new2) {
      showToast("Todos los campos son obligatorios", "error");
      return;
    }
    if (!validatePassword(passwords.new1)) return;
    if (passwords.new1 !== passwords.new2) {
      showToast("Las contraseñas no coinciden", "error");
      return;
    }
    if (passwords.current === passwords.new1) {
      showToast("La nueva contraseña debe ser diferente a la actual", "error");
      return;
    }
    setIsLoading(true);
    
    try {
      const userId = user?.id;
      if (!userId) {
        showToast("No se pudo identificar al usuario", "error");
        setIsLoading(false);
        return;
      }

      const result = await changeUserPassword(userId, {
        currentPassword: passwords.current,
        newPassword: passwords.new1
      });

      if (result.success) {
        showToast("Contraseña cambiada exitosamente", "success");
        setShowPassword(false);
        setPasswords({ current: "", new1: "", new2: "" });
        setShowCurrentPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);
      } else {
        showToast(result.message || "Error al cambiar contraseña", "error");
      }
    } catch (error) {
      showToast("Error al cambiar contraseña", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setPasswords({ current: "", new1: "", new2: "" });
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    showToast("Cambio de contraseña cancelado", "cancel");
    setShowPassword(false);
  };

  const getPasswordStrength = (password: string) => {
    if (!password) return null;
    let strength = 0;
    if (password.length >= 6) strength++;
    if (/[a-zA-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (strength === 0) return { text: "Muy débil", color: "bg-red-500" };
    if (strength === 1) return { text: "Débil", color: "bg-orange-500" };
    if (strength === 2) return { text: "Media", color: "bg-yellow-500" };
    return { text: "Fuerte", color: "bg-green-500" };
  };

  const strength = getPasswordStrength(passwords.new1);

  const getToastBackground = () => {
    switch (toastState.type) {
      case "success": return "bg-green-500";
      case "error": return "bg-red-500";
      case "cancel": return "bg-[#f5f5f4] text-gray-900";
      default: return "bg-green-500";
    }
  };

  const handleContactSupport = () => {
    const url = `https://wa.me/${SOPORTE_NUMERO.replace('+', '')}?text=${encodeURIComponent(SOPORTE_MENSAJE)}`;
    window.open(url, '_blank');
  };

  // Layout para Medidor
  if (isMedidor) {
    return (
      <div className="min-h-screen flex flex-col w-full bg-background">
        {toastState.show && (
          <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top-2 max-w-[90vw] sm:max-w-md">
            <div
              className={`rounded-lg shadow-lg p-3 sm:p-4 flex items-center gap-2 sm:gap-3 ${getToastBackground()} ${
                toastState.type === "cancel" ? "text-gray-900" : "text-white"
              }`}
            >
              {toastState.type === "success" && <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />}
              {toastState.type === "error" && <XCircle className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />}
              {toastState.type === "cancel" && <XCircle className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />}
              <p className="text-xs sm:text-sm break-words">{toastState.message}</p>
            </div>
          </div>
        )}

        <header className="h-14 border-b border-border flex items-center px-2 sm:px-4 gap-1 sm:gap-3 bg-card/80 sticky top-0 z-30">
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden p-1">
              <img 
                src={getLogoToShow()} 
                alt="ÓpticaVision Logo" 
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-bold text-foreground text-[10px] sm:text-sm whitespace-nowrap">OPTISYSTEM</span>
          </div>
          
          <div className="flex-1 min-w-0" />

          {tiendas.length > 1 && (
            <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0 max-w-[140px] sm:max-w-[180px]">
              <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-muted-foreground flex-shrink-0" />
              <Select
                value={selectedTienda || "todas"}
                onValueChange={(value) => {
                  setSelectedTienda(value);
                }}
              >
                <SelectTrigger className="w-[90px] sm:w-[160px] h-7 sm:h-8 text-[9px] sm:text-xs px-1 sm:px-3">
                  <SelectValue placeholder="Tienda" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">
                    Todas mis tiendas
                  </SelectItem>
                  {tiendas.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {tiendas.length === 1 && tiendas[0] && (
            <span className="hidden sm:flex text-[10px] sm:text-xs text-muted-foreground items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 border-l border-border flex-shrink-0">
              <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
              <span className="truncate max-w-[50px] sm:max-w-[100px]">{tiendas[0].nombre}</span>
            </span>
          )}

          {tiendas.length > 0 && (
            <span className="sm:hidden flex-shrink-0 text-muted-foreground">
              <Store className="w-3.5 h-3.5" />
            </span>
          )}
          
          {user && (
            <div className="hidden sm:flex items-center gap-2 sm:gap-3 flex-shrink-0">
              <div className="flex flex-col items-end min-w-0">
                <span className="text-xs font-medium text-foreground truncate max-w-[60px] sm:max-w-[120px]">{user.name}</span>
                <span className="text-[10px] sm:text-xs text-muted-foreground">{user.role}</span>
              </div>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <span className="text-xs font-medium text-primary">
                  {user.name?.charAt(0).toUpperCase()}
                </span>
              </div>
            </div>
          )}
          
          {user && (
            <div className="sm:hidden flex-shrink-0">
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-xs font-medium text-primary">
                  {user.name?.charAt(0).toUpperCase()}
                </span>
              </div>
            </div>
          )}
          
          <div className="flex items-center gap-0.5 sm:gap-2 flex-shrink-0">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={handleContactSupport}
              className="h-7 w-7 sm:h-8 sm:w-8 text-muted-foreground hover:text-green-500"
              title="Contactar con Soporte"
            >
              <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Button>

            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setShowPassword(true)} 
              className="h-7 w-7 sm:h-8 sm:w-8 text-muted-foreground hover:text-foreground"
            >
              <KeyRound className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Button>
            
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={logout} 
              className="text-muted-foreground hover:text-destructive h-7 sm:h-8 px-1 sm:px-3"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="ml-0.5 sm:ml-1 text-[9px] sm:text-xs hidden xs:inline">Salir</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 min-w-0 overflow-x-clip p-2 sm:p-3 md:p-6">
          {children}
        </main>

        <Dialog open={showPassword} onOpenChange={(open) => {
          if (!open && !isLoading) handleCancel();
          setShowPassword(open);
        }}>
          <DialogContent className="sm:max-w-[425px] max-w-[95vw] mx-auto">
            <DialogHeader>
              <DialogTitle className="text-base sm:text-lg">Cambiar Contraseña</DialogTitle>
              <DialogDescription className="text-xs sm:text-sm">
                Ingresa tu contraseña actual y la nueva contraseña. La nueva
                contraseña debe tener al menos 6 caracteres, incluyendo letras y
                números.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleChangePassword}>
              <div className="grid gap-3 sm:gap-4 py-3 sm:py-4">
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="currentPassword" className="text-xs sm:text-sm">Contraseña Actual</Label>
                  <div className="relative">
                    <Input
                      id="currentPassword"
                      type={showCurrentPassword ? "text" : "password"}
                      value={passwords.current}
                      onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                      disabled={isLoading}
                      className="text-sm h-9 sm:h-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-2 sm:px-3"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    >
                      {showCurrentPassword ? (
                        <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="newPassword" className="text-xs sm:text-sm">Nueva Contraseña</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showNewPassword ? "text" : "password"}
                      value={passwords.new1}
                      onChange={(e) => setPasswords({ ...passwords, new1: e.target.value })}
                      disabled={isLoading}
                      className="text-sm h-9 sm:h-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-2 sm:px-3"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      )}
                    </Button>
                  </div>
                  {passwords.new1 && (
                    <div className="mt-1.5 sm:mt-2 space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-gray-200 overflow-hidden">
                          <div
                            className={`h-full ${strength?.color} transition-all duration-300`}
                            style={{
                              width: `${strength ? (strength.text === "Muy débil" ? 25 : strength.text === "Débil" ? 50 : strength.text === "Media" ? 75 : 100) : 0}%`,
                            }}
                          />
                        </div>
                        <span className="text-[10px] sm:text-xs font-medium">
                          {strength?.text}
                        </span>
                      </div>
                      <ul className="text-[10px] sm:text-xs space-y-0.5 sm:space-y-1 text-muted-foreground">
                        <li className={passwords.new1.length >= 6 ? "text-green-500" : ""}>
                          ✓ Mínimo 6 caracteres
                        </li>
                        <li className={/[a-zA-Z]/.test(passwords.new1) ? "text-green-500" : ""}>
                          ✓ Al menos una letra
                        </li>
                        <li className={/[0-9]/.test(passwords.new1) ? "text-green-500" : ""}>
                          ✓ Al menos un número
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="confirmPassword" className="text-xs sm:text-sm">Confirmar Nueva Contraseña</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={passwords.new2}
                      onChange={(e) => setPasswords({ ...passwords, new2: e.target.value })}
                      disabled={isLoading}
                      className="text-sm h-9 sm:h-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-2 sm:px-3"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      )}
                    </Button>
                  </div>
                  {passwords.new2 && passwords.new1 !== passwords.new2 && (
                    <p className="text-[10px] sm:text-xs text-red-500">
                      Las contraseñas no coinciden
                    </p>
                  )}
                </div>
              </div>
              <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleCancel}
                  disabled={isLoading}
                  className="w-full sm:w-auto text-sm"
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="default" disabled={isLoading} className="bg-green-500 hover:bg-green-600 w-full sm:w-auto text-sm">
                  {isLoading ? "Cambiando..." : "Cambiar Contraseña"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={showFechaVencidaDialog} onOpenChange={setShowFechaVencidaDialog}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-amber-600">
                <AlertTriangle className="w-5 h-5" />
                Fecha de pago vencida
              </DialogTitle>
              <DialogDescription>
                El período de prueba de <strong>{fechaVencidaInfo?.tiendaNombre}</strong> ya venció.
              </DialogDescription>
            </DialogHeader>
            <div className="py-3 space-y-3">
              <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  La fecha de pago era el <strong>{fechaVencidaInfo?.fecha}</strong>.
                </p>
                {fechaVencidaInfo?.precio !== null && fechaVencidaInfo?.precio !== undefined && (
                  <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
                    Monto a pagar: <strong>Bs {fechaVencidaInfo.precio.toFixed(2)}</strong>
                  </p>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Puedes seguir usando el sistema, pero te recomendamos regularizar el pago cuanto antes.
              </p>
            </div>
            <DialogFooter>
              <Button variant="default" onClick={() => setShowFechaVencidaDialog(false)}>
                Entendido
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // Layout normal para Administradores y Vendedores
  return (
    <div className="min-h-screen flex w-full bg-background relative">
      {toastState.show && (
        <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top-2 max-w-[90vw] sm:max-w-md">
          <div
            className={`rounded-lg shadow-lg p-3 sm:p-4 flex items-center gap-2 sm:gap-3 ${getToastBackground()} ${
              toastState.type === "cancel" ? "text-gray-900" : "text-white"
            }`}
          >
            {toastState.type === "success" && <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />}
            {toastState.type === "error" && <XCircle className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />}
            {toastState.type === "cancel" && <XCircle className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />}
            <p className="text-xs sm:text-sm break-words">{toastState.message}</p>
          </div>
        </div>
      )}

      {isMobile && sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {isMobile && (
        <aside
          className={`
            fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw]
            transform transition-transform duration-200 ease-in-out
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            bg-sidebar border-r border-sidebar-border
          `}
        >
          <div className="flex flex-col h-full w-full overflow-hidden">
            <div className="p-3 sm:p-4 flex items-center gap-2 sm:gap-3 border-b border-sidebar-border">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden p-1">
                <img 
                  src={getLogoToShow()} 
                  alt="ÓpticaVision Logo" 
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-bold text-foreground text-sm whitespace-nowrap truncate">
                {getSidebarTitle()}
              </span>
            </div>

            <nav className="flex-1 py-2 sm:py-3 space-y-0.5 px-2 overflow-y-auto">
              {navItems.map(item => {
                const isActive = location.pathname === item.to;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-sidebar-accent text-primary font-medium"
                        : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
                    }`}
                  >
                    <item.icon className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="p-3 border-t border-sidebar-border space-y-1">
              {user && (
                <div className="mb-2 px-3">
                  <p className="text-xs font-medium text-foreground truncate">{user.name}</p>
                  <p className="text-xs text-muted-foreground">{user.role}</p>
                </div>
              )}
              
              <button 
                onClick={handleContactSupport} 
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-green-500/10 hover:text-green-500 w-full transition-colors"
              >
                <HelpCircle className="w-4 h-4 flex-shrink-0" />
                <span>Contactar con Soporte</span>
              </button>
              
              <button 
                onClick={() => setShowPassword(true)} 
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-foreground w-full transition-colors"
              >
                <KeyRound className="w-4 h-4 flex-shrink-0" />
                <span>Cambiar Contraseña</span>
              </button>
              <button 
                onClick={logout} 
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-destructive/10 hover:text-destructive w-full transition-colors"
              >
                <LogOut className="w-4 h-4 flex-shrink-0" />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {!isMobile && (
        <aside
          className={`
            relative transition-all duration-200
            ${sidebarOpen ? 'w-60' : 'w-20'}
            bg-sidebar border-r border-sidebar-border h-screen sticky top-0 flex-shrink-0
          `}
        >
          <div className={`flex flex-col h-full ${sidebarOpen ? 'w-60' : 'w-20'} overflow-hidden`}>
            <div className={`p-4 flex items-center ${sidebarOpen ? 'gap-3' : 'justify-center'} border-b border-sidebar-border`}>
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden p-1">
                <img 
                  src={getLogoToShow()} 
                  alt="ÓpticaVision Logo" 
                  className="w-full h-full object-contain"
                />
              </div>
              {sidebarOpen && (
                <span className="font-bold text-foreground text-sm whitespace-nowrap truncate max-w-[140px]">
                  {getSidebarTitle()}
                </span>
              )}
            </div>

            <nav className="flex-1 py-3 space-y-0.5 px-2 overflow-y-auto">
              {navItems.map(item => {
                const isActive = location.pathname === item.to;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`flex items-center ${sidebarOpen ? 'gap-3 px-3' : 'justify-center px-2'} py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-sidebar-accent text-primary font-medium"
                        : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-foreground"
                    }`}
                    title={!sidebarOpen ? item.label : undefined}
                  >
                    <item.icon className="w-4 h-4 flex-shrink-0" />
                    {sidebarOpen && <span>{item.label}</span>}
                  </NavLink>
                );
              })}
            </nav>
            <div className="p-3 border-t border-sidebar-border space-y-1">
              {user && sidebarOpen && (
                <div className="mb-2 px-3">
                  <p className="text-xs font-medium text-foreground truncate">{user.name}</p>
                  <p className="text-xs text-muted-foreground">{user.role}</p>
                </div>
              )}
              {user && !sidebarOpen && (
                <div className="mb-2 flex justify-center">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-xs font-medium text-primary">
                      {user.name?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                </div>
              )}
              
              <button 
                onClick={handleContactSupport} 
                className={`flex items-center ${sidebarOpen ? 'gap-3 px-3' : 'justify-center px-2'} py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-green-500/10 hover:text-green-500 w-full transition-colors`}
                title={!sidebarOpen ? "Contactar con Soporte" : undefined}
              >
                <HelpCircle className="w-4 h-4 flex-shrink-0" />
                {sidebarOpen && <span>Contactar con Soporte</span>}
              </button>
              
              <button 
                onClick={() => setShowPassword(true)} 
                className={`flex items-center ${sidebarOpen ? 'gap-3 px-3' : 'justify-center px-2'} py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-foreground w-full transition-colors`}
                title={!sidebarOpen ? "Cambiar Contraseña" : undefined}
              >
                <KeyRound className="w-4 h-4 flex-shrink-0" />
                {sidebarOpen && <span>Cambiar Contraseña</span>}
              </button>
              <button 
                onClick={logout} 
                className={`flex items-center ${sidebarOpen ? 'gap-3 px-3' : 'justify-center px-2'} py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-destructive/10 hover:text-destructive w-full transition-colors`}
                title={!sidebarOpen ? "Cerrar Sesión" : undefined}
              >
                <LogOut className="w-4 h-4 flex-shrink-0" />
                {sidebarOpen && <span>Cerrar Sesión</span>}
              </button>
            </div>
          </div>
        </aside>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-border flex items-center px-2 sm:px-4 gap-1 sm:gap-4 bg-card/80 sticky top-0 z-30">
          <Button variant="ghost" size="icon" onClick={toggleSidebar} className="text-muted-foreground h-8 w-8 sm:h-9 sm:w-9">
            <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
          </Button>
          
          <span className="font-bold text-foreground text-xs sm:text-sm whitespace-nowrap">OPTISYSTEM</span>
          
          <div className="flex-1" />
          
          {user?.role === "Administrador" && tiendas.length > 1 && (
            <div className="flex items-center gap-1 sm:gap-2 max-w-[140px] sm:max-w-[220px]">
              <Store className="w-3 h-3 sm:w-4 sm:h-4 text-muted-foreground flex-shrink-0" />
              <Select value={selectedTienda} onValueChange={setSelectedTienda}>
                <SelectTrigger className="w-[100px] sm:w-[200px] h-7 sm:h-9 text-[10px] sm:text-sm px-1 sm:px-3">
                  <SelectValue placeholder="Tienda" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas mis tiendas</SelectItem>
                  {tiendas.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          
          {user?.role === "Administrador" && tiendas.length === 1 && tiendas[0] && (
            <span className="text-[10px] sm:text-xs text-muted-foreground flex items-center gap-1 sm:gap-1.5">
              <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
              <span className="truncate max-w-[60px] sm:max-w-[120px]">{tiendas[0].nombre}</span>
            </span>
          )}
          
          {user?.role === "Administrador" && tiendas.length === 0 && (
            <span className="text-[10px] sm:text-xs text-muted-foreground flex items-center gap-1 sm:gap-1.5">
              <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
              Sin tiendas asignadas
            </span>
          )}
          
          {user?.role !== "Administrador" && user?.role !== "Medidor" && user?.tiendaNombre && (
            <span className="text-[10px] sm:text-xs text-muted-foreground flex items-center gap-1 sm:gap-1.5">
              <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
              <span className="truncate max-w-[60px] sm:max-w-[120px]">{user.tiendaNombre}</span>
            </span>
          )}
          
          {user?.role !== "Administrador" && user?.role !== "Medidor" && !user?.tiendaNombre && (
            <span className="text-[10px] sm:text-xs text-muted-foreground flex items-center gap-1 sm:gap-1.5">
              <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
              Sin tienda
            </span>
          )}
          
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={handleContactSupport}
            className="text-muted-foreground hover:text-green-500 h-8 w-8 sm:h-9 sm:w-9"
            title="Contactar con Soporte"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </Button>
        </header>
        <main className="flex-1 min-w-0 overflow-x-clip p-2 sm:p-3 md:p-6">
          {children}
        </main>
      </div>

      <Dialog open={showPassword} onOpenChange={(open) => {
        if (!open && !isLoading) handleCancel();
        setShowPassword(open);
      }}>
        <DialogContent className="sm:max-w-[425px] max-w-[95vw] mx-auto">
            <DialogHeader>
              <DialogTitle className="text-base sm:text-lg">Cambiar Contraseña</DialogTitle>
              <DialogDescription className="text-xs sm:text-sm">
                Ingresa tu contraseña actual y la nueva contraseña. La nueva
                contraseña debe tener al menos 6 caracteres, incluyendo letras y
                números.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleChangePassword}>
              <div className="grid gap-3 sm:gap-4 py-3 sm:py-4">
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="currentPassword" className="text-xs sm:text-sm">Contraseña Actual</Label>
                  <div className="relative">
                    <Input
                      id="currentPassword"
                      type={showCurrentPassword ? "text" : "password"}
                      value={passwords.current}
                      onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                      disabled={isLoading}
                      className="text-sm h-9 sm:h-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-2 sm:px-3"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    >
                      {showCurrentPassword ? (
                        <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="newPassword" className="text-xs sm:text-sm">Nueva Contraseña</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showNewPassword ? "text" : "password"}
                      value={passwords.new1}
                      onChange={(e) => setPasswords({ ...passwords, new1: e.target.value })}
                      disabled={isLoading}
                      className="text-sm h-9 sm:h-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-2 sm:px-3"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      )}
                    </Button>
                  </div>
                  {passwords.new1 && (
                    <div className="mt-1.5 sm:mt-2 space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-gray-200 overflow-hidden">
                          <div
                            className={`h-full ${strength?.color} transition-all duration-300`}
                            style={{
                              width: `${strength ? (strength.text === "Muy débil" ? 25 : strength.text === "Débil" ? 50 : strength.text === "Media" ? 75 : 100) : 0}%`,
                            }}
                          />
                        </div>
                        <span className="text-[10px] sm:text-xs font-medium">
                          {strength?.text}
                        </span>
                      </div>
                      <ul className="text-[10px] sm:text-xs space-y-0.5 sm:space-y-1 text-muted-foreground">
                        <li className={passwords.new1.length >= 6 ? "text-green-500" : ""}>
                          ✓ Mínimo 6 caracteres
                        </li>
                        <li className={/[a-zA-Z]/.test(passwords.new1) ? "text-green-500" : ""}>
                          ✓ Al menos una letra
                        </li>
                        <li className={/[0-9]/.test(passwords.new1) ? "text-green-500" : ""}>
                          ✓ Al menos un número
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5 sm:space-y-2">
                  <Label htmlFor="confirmPassword" className="text-xs sm:text-sm">Confirmar Nueva Contraseña</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={passwords.new2}
                      onChange={(e) => setPasswords({ ...passwords, new2: e.target.value })}
                      disabled={isLoading}
                      className="text-sm h-9 sm:h-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-2 sm:px-3"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      )}
                    </Button>
                  </div>
                  {passwords.new2 && passwords.new1 !== passwords.new2 && (
                    <p className="text-[10px] sm:text-xs text-red-500">
                      Las contraseñas no coinciden
                    </p>
                  )}
                </div>
              </div>
              <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleCancel}
                  disabled={isLoading}
                  className="w-full sm:w-auto text-sm"
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="default" disabled={isLoading} className="bg-green-500 hover:bg-green-600 w-full sm:w-auto text-sm">
                  {isLoading ? "Cambiando..." : "Cambiar Contraseña"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
      </Dialog>

      <Dialog open={showFechaVencidaDialog} onOpenChange={setShowFechaVencidaDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="w-5 h-5" />
              Fecha de pago vencida
            </DialogTitle>
            <DialogDescription>
              El período de prueba de <strong>{fechaVencidaInfo?.tiendaNombre}</strong> ya venció.
            </DialogDescription>
          </DialogHeader>

          <div className="py-3 space-y-3">
            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
              <p className="text-sm text-amber-800 dark:text-amber-300">
                La fecha de pago era el <strong>{fechaVencidaInfo?.fecha}</strong>.
              </p>
              {fechaVencidaInfo?.precio !== null && fechaVencidaInfo?.precio !== undefined && (
                <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
                  Monto a pagar: <strong>Bs {fechaVencidaInfo.precio.toFixed(2)}</strong>
                </p>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Puedes seguir usando el sistema, pero te recomendamos regularizar el pago cuanto antes.
              Contacta con soporte si necesitas ayuda.
            </p>
          </div>

          <DialogFooter>
            <Button
              variant="default"
              onClick={() => setShowFechaVencidaDialog(false)}
            >
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}