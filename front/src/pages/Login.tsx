// src/pages/Login.tsx
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { Eye, EyeOff, Lock, User, Plus, Loader2, Sparkles, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import CrearTienda from "./CrearTienda";

const Login = () => {
  const { login, loginError, clearLoginError } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [showCrearTienda, setShowCrearTienda] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // ============================================
  // ESTADO PARA LA ALERTA DE BLOQUEO
  // ============================================
  const [showBloqueoDialog, setShowBloqueoDialog] = useState(false);
  const [bloqueoMessage, setBloqueoMessage] = useState("");

  useEffect(() => {
    if (error) {
      setError("");
      clearLoginError();
    }
  }, [username, password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    clearLoginError();

    if (!username.trim() || !password.trim()) {
      setError("Complete todos los campos");
      return;
    }

    setIsLoading(true);

    try {
      const result = await login(username.trim(), password.trim());
      
      if (!result.success) {
        // Si el mensaje es sobre la cuenta suspendida por más de 2 meses
        if (result.message?.includes("expirado hace más de 2 meses")) {
          setBloqueoMessage(result.message);
          setShowBloqueoDialog(true);
        } else {
          setError(result.message || "Credenciales incorrectas");
        }
      }
    } catch (error: any) {
      setError(error.message || "Error al iniciar sesión");
    } finally {
      setIsLoading(false);
    }
  };

  if (showCrearTienda) {
    return <CrearTienda onBack={() => setShowCrearTienda(false)} />;
  }

  return (
    <>
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="w-full max-w-md animate-fade-in">
          <div className="glass-card p-8 space-y-6 transition-all duration-300 hover:shadow-lg">
            
            {/* Logo y encabezado */}
            <div className="text-center space-y-4">
              <div className="relative mx-auto w-48 h-48 rounded-full bg-primary/10 flex items-center justify-center p-1 shadow-inner">
                <div className="absolute inset-0 rounded-full bg-primary/5 animate-pulse" />
                <div className="relative w-full h-full rounded-full bg-card/50 backdrop-blur-sm flex items-center justify-center overflow-hidden p-4">
                  <img 
                    src="/images/optilogo.png" 
                    alt="OPTILAB Logo" 
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
              
              <div className="space-y-1">
                <h1 className="text-4xl font-bold text-foreground">
                    OPTISYSTEM
                </h1>
                <div className="flex items-center justify-center gap-2">
                  <Sparkles className="w-3 h-3 text-primary" />
                  <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                    Sistema para Ópticas
                  </p>
                  <Sparkles className="w-3 h-3 text-primary" />
                </div>
              </div>

              <div className="pt-2">
                <div className="h-px w-12 mx-auto bg-border" />
                <p className="text-xs text-muted-foreground mt-3">
                  By{" "}
                  <a 
                    href="https://spiderlabsystems.com/" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:text-primary/80 font-semibold transition-all duration-300 hover:scale-105 inline-block relative group"
                  >
                    SPIDERLABS SYSTEMS S.R.L.
                    <span className="absolute -bottom-0.5 left-0 w-full h-0.5 bg-primary scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
                  </a>
                </p>
              </div>
            </div>

            {/* Formulario */}
            <form onSubmit={handleSubmit} className="space-y-5 mt-8">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-sm font-semibold text-foreground">
                  Usuario
                </Label>
                <div className="relative group">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="username"
                    placeholder="Ingrese su usuario"
                    className="pl-10 bg-secondary border-border focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg h-11"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="password" className="text-sm font-semibold text-foreground">
                    Contraseña
                  </Label>
                </div>
                <div className="relative group">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Ingrese su contraseña"
                    className="pl-10 pr-10 bg-secondary border-border focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all duration-200 rounded-lg h-11"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    disabled={isLoading}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 backdrop-blur-sm p-3 rounded-lg border border-destructive/20">
                  <div className="w-1.5 h-1.5 rounded-full bg-destructive animate-pulse" />
                  {error}
                </div>
              )}

              <Button 
                type="submit" 
                className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg shadow-md hover:shadow-lg transition-all duration-300 transform hover:scale-[1.02]"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Iniciando sesión...
                  </>
                ) : (
                  "Iniciar Sesión"
                )}
              </Button>
            </form>

            {/* Separador y botón crear tienda */}
            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-3 bg-card text-muted-foreground">
                    ¿Nuevo aquí?
                  </span>
                </div>
              </div>

              <Button
                variant="outline"
                className="w-full mt-4 h-11 text-foreground hover:text-primary hover:bg-accent/50 rounded-lg border-2 border-dashed border-border hover:border-primary transition-all duration-200 group"
                onClick={() => setShowCrearTienda(true)}
                disabled={isLoading}
              >
                <Plus className="w-4 h-4 mr-2 group-hover:rotate-90 transition-transform duration-300" />
                Crear Nueva Tienda
              </Button>
            </div>

            {/* Footer decorativo */}
            <div className="mt-6 flex justify-center gap-1">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-primary/30 animate-pulse"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground/60 mt-4">
            v2.0.0 • {new Date().getFullYear()}
          </p>
        </div>
      </div>

      {/* ============================================
          DIÁLOGO DE BLOQUEO POR MÁS DE 2 MESES
          ============================================ */}
      <Dialog open={showBloqueoDialog} onOpenChange={setShowBloqueoDialog}>
        <DialogContent className="sm:max-w-md border-red-200">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5" />
              Acceso Bloqueado
            </DialogTitle>
            <DialogDescription>
              Su cuenta ha sido suspendida.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-3">
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-sm text-red-800 dark:text-red-300">
                {bloqueoMessage}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              Para volver a ingresar, por favor comuníquese con el equipo de soporte técnico de SpiderLabs Systems para regularizar su situación.
            </p>
          </div>

          <DialogFooter>
            <Button
              variant="default"
              onClick={() => setShowBloqueoDialog(false)}
              className="w-full bg-red-600 hover:bg-red-700"
            >
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Login;