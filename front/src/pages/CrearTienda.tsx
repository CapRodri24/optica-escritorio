// src/pages/CrearTienda.tsx
import { useState, useCallback } from "react";
import { Eye, EyeOff, ArrowLeft, ArrowRight, Check, User, Store, Phone, MapPin, AlertCircle, Users, Calendar, LogIn, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import {
  buscarUsuarioPorCarnet,
  validarUsuario,
  crearTienda,
  countries,
  UsuarioExistente,
  CrearTiendaData,
} from "@/api/CrearTiendaApi";

const COUNTRIES = countries;

interface CrearTiendaProps {
  onBack: () => void;
  onStoreCreated?: (data: any) => void;
}

export default function CrearTienda({ onBack, onStoreCreated }: CrearTiendaProps) {
  const { toast } = useToast();
  const { login } = useAuth();
  const [step, setStep] = useState(1);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showCarnetExistenteDialog, setShowCarnetExistenteDialog] = useState(false);
  const [usuarioExistenteData, setUsuarioExistenteData] = useState<UsuarioExistente | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Step 1: Datos de la Tienda
  const [tienda, setTienda] = useState({
    nombre: "",
    ubicacion: "",
    countryCode: "+591",
    telefono: ""
  });

  // Step 2: Datos del Responsable
  const [responsable, setResponsable] = useState({
    carnet: "",
    nombres: "",
    apellidos: "",
    countryCode: "+591",
    telefono: "",
    usuario: "",
    contraseña: ""
  });
  const [confirmarClave, setConfirmarClave] = useState("");
  const [verClave, setVerClave] = useState(false);

  // Estado para errores
  const [errors, setErrors] = useState({
    nombre: "",
    ubicacion: "",
    telefono: "",
    carnet: "",
    nombres: "",
    apellidos: "",
    telefonoResponsable: "",
    usuario: "",
    contraseña: ""
  });

  // Estado para usuario existente
  const [usuarioExistente, setUsuarioExistente] = useState<UsuarioExistente | null>(null);
  const [validatingCarnet, setValidatingCarnet] = useState(false);

  // Validación Step 1
  // El teléfono de la tienda es opcional (si se escribe, debe estar completo).
  const telefonoTiendaOk = !tienda.telefono.trim() ||
    tienda.telefono.trim().length === (COUNTRIES.find(c => c.code === tienda.countryCode) || COUNTRIES[0]).maxDigits;
  const canNext1 = tienda.nombre.trim() && tienda.ubicacion.trim() && telefonoTiendaOk;

  // Contraseña segura: 8 o más caracteres, con letras y números, escrita dos veces igual.
  const reglasClave = [
    { ok: responsable.contraseña.length >= 8, t: "8 caracteres o más" },
    { ok: /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(responsable.contraseña), t: "Letras" },
    { ok: /\d/.test(responsable.contraseña), t: "Números" },
  ];
  const claveSegura = reglasClave.every(r => r.ok);
  const clavesIguales = confirmarClave.length > 0 && confirmarClave === responsable.contraseña;

  // Validación Step 2
  const canFinish = responsable.carnet.trim() &&
    responsable.nombres.trim() &&
    responsable.apellidos.trim() &&
    responsable.telefono.trim() &&
    responsable.usuario.trim() &&
    claveSegura &&
    clavesIguales &&
    !usuarioExistente;

  // ============================================
  // CAMBIO: 1 MES de prueba (30 días)
  // ============================================
  const getFechaPago = () => {
    const date = new Date();
    date.setMonth(date.getMonth() + 1); // +1 mes
    return date.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  // Validar carnet al perder el foco (onBlur)
  const validateCarnet = useCallback(async () => {
    const carnet = responsable.carnet;
    if (!carnet.trim()) {
      setErrors(prev => ({ ...prev, carnet: "El carnet es requerido" }));
      setUsuarioExistente(null);
      return;
    }

    if (carnet.length < 6) {
      setErrors(prev => ({ ...prev, carnet: "El carnet debe tener al menos 6 caracteres" }));
      setUsuarioExistente(null);
      return;
    }

    setValidatingCarnet(true);
    try {
      const user = await buscarUsuarioPorCarnet(carnet);
      if (user) {
        setUsuarioExistente(user);
        setUsuarioExistenteData(user);
        // Mostrar diálogo en lugar de mensaje en el campo
        setShowCarnetExistenteDialog(true);
        setErrors(prev => ({ ...prev, carnet: "" }));
      } else {
        setUsuarioExistente(null);
        setUsuarioExistenteData(null);
        setErrors(prev => ({ ...prev, carnet: "" }));
      }
    } catch (error: any) {
      setErrors(prev => ({ ...prev, carnet: error.message || "Error al validar el carnet" }));
    } finally {
      setValidatingCarnet(false);
    }
  }, [responsable.carnet]);

  // Manejar cambio de carnet
  const handleCarnetChange = (value: string) => {
    const sanitized = sanitizeCIInput(value);
    setResponsable(prev => ({ ...prev, carnet: sanitized }));
    setErrors(prev => ({ ...prev, carnet: "" }));
    setUsuarioExistente(null);
    setUsuarioExistenteData(null);
  };

  // Validar usuario en tiempo real
  const validateUsername = useCallback(async (username: string) => {
    if (!username.trim() || username.length < 3) {
      setErrors(prev => ({ ...prev, usuario: username.trim() ? "Mínimo 3 caracteres" : "" }));
      return;
    }

    try {
      const result = await validarUsuario(username);
      if (!result.disponible) {
        setErrors(prev => ({ ...prev, usuario: result.mensaje || "Usuario no disponible" }));
      } else {
        setErrors(prev => ({ ...prev, usuario: "" }));
      }
    } catch (error: any) {
      setErrors(prev => ({ ...prev, usuario: error.message || "Error al validar usuario" }));
    }
  }, []);

  const sanitizeCIInput = (value: string): string => {
    let sanitized = value.replace(/\s/g, '').toUpperCase();
    sanitized = sanitized.replace(/[^\d\-A-Z]/g, '');
    if (sanitized.startsWith('0')) sanitized = sanitized.substring(1);
    return sanitized.slice(0, 11);
  };

  const sanitizePhoneInput = (value: string, maxDigits: number) => {
    const numbers = value.replace(/\D/g, '');
    return numbers.slice(0, maxDigits);
  };

  const sanitizeTextInput = (value: string) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '').slice(0, 25);
  };

  const selectedCountry = COUNTRIES.find(c => c.code === tienda.countryCode) || COUNTRIES[0];
  const selectedCountryResponsable = COUNTRIES.find(c => c.code === responsable.countryCode) || COUNTRIES[0];

  // Mostrar diálogo de confirmación
  const handleShowConfirm = async () => {
    // Validar carnet antes de mostrar confirmación
    await validateCarnet();
    if (usuarioExistente) {
      // El diálogo ya se mostró en validateCarnet
      return;
    }

    // Validar usuario
    if (responsable.usuario.trim()) {
      try {
        const result = await validarUsuario(responsable.usuario);
        if (!result.disponible) {
          toast({
            title: "Error",
            description: result.mensaje || "El nombre de usuario no está disponible",
            variant: "destructive",
          });
          return;
        }
      } catch (error: any) {
        toast({
          title: "Error",
          description: error.message || "Error al validar el usuario",
          variant: "destructive",
        });
        return;
      }
    }

    setShowConfirmDialog(true);
  };

  // Crear tienda y hacer login
  const handleConfirmCreate = async () => {
    setIsCreating(true);

    try {
      const data: CrearTiendaData = {
        tienda: {
          nombre: tienda.nombre.trim(),
          ubicacion: tienda.ubicacion.trim(),
          telefono: tienda.telefono.trim(),
          countryCode: tienda.countryCode,
        },
        responsable: {
          carnet: responsable.carnet.trim(),
          nombres: responsable.nombres.trim(),
          apellidos: responsable.apellidos.trim(),
          telefono: responsable.telefono.trim(),
          countryCode: responsable.countryCode,
          usuario: responsable.usuario.trim().toLowerCase(),
          contraseña: responsable.contraseña,
        },
      };

      const result = await crearTienda(data);

      setShowConfirmDialog(false);

      toast({
        title: "¡Tienda creada exitosamente!",
        description: `${tienda.nombre} fue registrada. Tienes 1 mes de prueba gratis, el primer pago será el ${getFechaPago()}.`,
      });

      if (onStoreCreated) {
        onStoreCreated(result);
      }

      // Hacer login automático
      const loginSuccess = await login(responsable.usuario.trim().toLowerCase(), responsable.contraseña);
      if (loginSuccess) {
        toast({
          title: "Bienvenido",
          description: `Has iniciado sesión como ${responsable.nombres} ${responsable.apellidos}`,
        });
      } else {
        toast({
          title: "Error",
          description: "No se pudo iniciar sesión automáticamente.",
          variant: "destructive",
        });
        onBack();
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo crear la tienda",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleWhatsAppClick = () => {
    const phoneNumber = "+59167461937";
    window.open(`https://wa.me/${phoneNumber.replace(/\+/g, '')}`, '_blank');
  };

  // Manejar cierre del diálogo de carnet existente
  const handleCarnetExistenteClose = () => {
    setShowCarnetExistenteDialog(false);
    // Limpiar el campo de carnet
    setResponsable(prev => ({ ...prev, carnet: "" }));
    setUsuarioExistente(null);
    setUsuarioExistenteData(null);
    // Opcional: volver al login
    onBack();
  };

  return (
    <>
      <div className="min-h-screen flex items-center justify-center bg-background px-4 py-8">
        <div className="w-full max-w-lg animate-fade-in">
          <div className="glass-card p-6 md:p-8 space-y-6">
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-3">
                <Store className="w-7 h-7 text-primary" />
              </div>
              <h1 className="text-xl font-bold text-foreground">Crear Nueva Tienda</h1>
              <div className="flex items-center justify-center gap-2 pt-2">
                {[1, 2].map(s => (
                  <div key={s} className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${step === s
                        ? "bg-primary text-primary-foreground"
                        : step > s
                          ? "bg-green-500 text-white"
                          : "bg-muted text-muted-foreground"
                      }`}>
                      {step > s ? <Check className="w-4 h-4" /> : s}
                    </div>
                    {s < 2 && <div className={`w-8 h-0.5 ${step > s ? "bg-green-500" : "bg-border"}`} />}
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {step === 1 ? "Datos de la Tienda" : "Datos del Responsable"}
              </p>
            </div>

            {/* Step 1: Datos de la Tienda */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
                  <Store className="w-4 h-4 text-primary" />
                  Datos de la Tienda
                </div>
                <div>
                  <Label className="text-xs">
                    Nombre de la tienda <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    className="mt-1 bg-secondary border-border"
                    placeholder="Ej: Óptica Central"
                    value={tienda.nombre}
                    onChange={e => {
                      setTienda({ ...tienda, nombre: e.target.value });
                      setErrors(prev => ({ ...prev, nombre: "" }));
                    }}
                  />
                  {errors.nombre && <p className="text-xs text-red-500 mt-1">{errors.nombre}</p>}
                </div>
                <div>
                  <Label className="text-xs">
                    Ubicación <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    className="mt-1 bg-secondary border-border"
                    placeholder="Ej: Av. Camacho #123, La Paz"
                    value={tienda.ubicacion}
                    onChange={e => {
                      setTienda({ ...tienda, ubicacion: e.target.value });
                      setErrors(prev => ({ ...prev, ubicacion: "" }));
                    }}
                  />
                  {errors.ubicacion && <p className="text-xs text-red-500 mt-1">{errors.ubicacion}</p>}
                </div>
                <div>
                  <Label className="text-xs">
                    Teléfono de la tienda <span className="text-muted-foreground">(opcional)</span>
                  </Label>
                  <div className="flex gap-2 mt-1">
                    <Select
                      value={tienda.countryCode}
                      onValueChange={(value) => {
                        setTienda(prev => ({ ...prev, countryCode: value, telefono: "" }));
                        setErrors(prev => ({ ...prev, telefono: "" }));
                      }}
                    >
                      <SelectTrigger className="w-[140px] bg-secondary border-border">
                        <SelectValue placeholder="Código" />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTRIES.map((country) => (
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
                      className="flex-1 bg-secondary border-border"
                      placeholder={`Ej: ${'0'.repeat(selectedCountry.maxDigits)}`}
                      value={tienda.telefono}
                      onChange={e => {
                        const sanitized = sanitizePhoneInput(e.target.value, selectedCountry.maxDigits);
                        setTienda({ ...tienda, telefono: sanitized });
                        setErrors(prev => ({ ...prev, telefono: "" }));
                      }}
                      maxLength={selectedCountry.maxDigits}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Sale en los tickets. Puedes agregarlo después en Configuración.
                    {tienda.telefono && !telefonoTiendaOk && ` Debe tener ${selectedCountry.maxDigits} dígitos.`}
                  </p>
                  {errors.telefono && <p className="text-xs text-red-500 mt-1">{errors.telefono}</p>}
                </div>
                <div className="p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
                  <div className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                        Período de prueba gratuito
                      </p>
                      <p className="text-xs text-blue-600 dark:text-blue-400">
                        Tu tienda tendrá <strong>1 mes de prueba gratis</strong>. El primer pago será de <strong>Bs 200</strong> el <strong>{getFechaPago()}</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Datos del Responsable */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
                  <User className="w-4 h-4 text-primary" />
                  Datos del Responsable
                </div>

                <div>
                  <Label className="text-xs">
                    Carnet de Identidad <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      className={`mt-1 bg-secondary border-border ${errors.carnet ? 'border-red-500' : ''}`}
                      placeholder="Ej: 12345678-CB"
                      value={responsable.carnet}
                      onChange={e => handleCarnetChange(e.target.value)}
                      onBlur={validateCarnet}
                      disabled={validatingCarnet}
                    />
                    {validatingCarnet && (
                      <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
                    )}
                  </div>
                  {errors.carnet && (
                    <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      {errors.carnet}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">
                      Nombre(s) <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      className="mt-1 bg-secondary border-border"
                      placeholder="Nombres"
                      value={responsable.nombres}
                      onChange={e => {
                        setResponsable({ ...responsable, nombres: sanitizeTextInput(e.target.value) });
                        setErrors(prev => ({ ...prev, nombres: "" }));
                      }}
                      disabled={!!usuarioExistente}
                    />
                    {errors.nombres && <p className="text-xs text-red-500 mt-1">{errors.nombres}</p>}
                  </div>
                  <div>
                    <Label className="text-xs">
                      Apellido(s) <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      className="mt-1 bg-secondary border-border"
                      placeholder="Apellidos"
                      value={responsable.apellidos}
                      onChange={e => {
                        setResponsable({ ...responsable, apellidos: sanitizeTextInput(e.target.value) });
                        setErrors(prev => ({ ...prev, apellidos: "" }));
                      }}
                      disabled={!!usuarioExistente}
                    />
                    {errors.apellidos && <p className="text-xs text-red-500 mt-1">{errors.apellidos}</p>}
                  </div>
                </div>

                <div>
                  <Label className="text-xs">
                    Número de teléfono <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex gap-2 mt-1">
                    <Select
                      value={responsable.countryCode}
                      onValueChange={(value) => {
                        setResponsable(prev => ({ ...prev, countryCode: value, telefono: "" }));
                        setErrors(prev => ({ ...prev, telefonoResponsable: "" }));
                      }}
                      disabled={!!usuarioExistente}
                    >
                      <SelectTrigger className="w-[140px] bg-secondary border-border">
                        <SelectValue placeholder="Código" />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTRIES.map((country) => (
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
                      className="flex-1 bg-secondary border-border"
                      placeholder={`Ej: ${'0'.repeat(selectedCountryResponsable.maxDigits)}`}
                      value={responsable.telefono}
                      onChange={e => {
                        const sanitized = sanitizePhoneInput(e.target.value, selectedCountryResponsable.maxDigits);
                        setResponsable({ ...responsable, telefono: sanitized });
                        setErrors(prev => ({ ...prev, telefonoResponsable: "" }));
                      }}
                      maxLength={selectedCountryResponsable.maxDigits}
                      disabled={!!usuarioExistente}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {selectedCountryResponsable.name}: {selectedCountryResponsable.maxDigits} dígitos
                  </p>
                  {errors.telefonoResponsable && <p className="text-xs text-red-500 mt-1">{errors.telefonoResponsable}</p>}
                </div>

                <div className="border-t border-border pt-4 mt-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground mb-3">
                    <Users className="w-4 h-4 text-primary" />
                    Credenciales de Acceso
                  </div>

                  <div>
                    <Label className="text-xs">
                      Usuario <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      className="mt-1 bg-secondary border-border"
                      placeholder="Ej: juan.perez"
                      value={responsable.usuario}
                      onChange={e => {
                        const value = e.target.value.toLowerCase().replace(/\s/g, '');
                        setResponsable({ ...responsable, usuario: value });
                        setErrors(prev => ({ ...prev, usuario: "" }));
                        if (value.length >= 3) {
                          validateUsername(value);
                        }
                      }}
                      disabled={!!usuarioExistente}
                    />
                    {errors.usuario && <p className="text-xs text-red-500 mt-1">{errors.usuario}</p>}
                  </div>

                  <div className="mt-3">
                    <Label className="text-xs">
                      Contraseña <span className="text-red-500">*</span>
                    </Label>
                    <div className="relative mt-1">
                      <Input
                        className="bg-secondary border-border pr-10"
                        type={verClave ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Mínimo 8 caracteres, con letras y números"
                        value={responsable.contraseña}
                        onChange={e => {
                          setResponsable({ ...responsable, contraseña: e.target.value });
                          setErrors(prev => ({ ...prev, contraseña: "" }));
                        }}
                        disabled={!!usuarioExistente}
                      />
                      <button
                        type="button"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setVerClave(v => !v)}
                        aria-label={verClave ? "Ocultar contraseña" : "Ver contraseña"}
                        title={verClave ? "Ocultar contraseña" : "Ver contraseña"}
                      >
                        {verClave ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {responsable.contraseña && (
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        {reglasClave.map(r => (
                          <span key={r.t} className={r.ok ? "text-green-600" : "text-muted-foreground"}>
                            {r.ok ? "✓" : "○"} {r.t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-3">
                    <Label className="text-xs">
                      Repite la contraseña <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      className="mt-1 bg-secondary border-border"
                      type={verClave ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Escríbela otra vez"
                      value={confirmarClave}
                      onChange={e => setConfirmarClave(e.target.value)}
                      onPaste={e => e.preventDefault()}
                      disabled={!!usuarioExistente}
                    />
                    {confirmarClave && !clavesIguales && (
                      <p className="text-xs text-red-500 mt-1">Las contraseñas no coinciden</p>
                    )}
                    {clavesIguales && <p className="text-xs text-green-600 mt-1">✓ Coinciden</p>}
                    {errors.contraseña && <p className="text-xs text-red-500 mt-1">{errors.contraseña}</p>}
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => step === 1 ? onBack() : setStep(step - 1)}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                {step === 1 ? "Volver" : "Anterior"}
              </Button>
              {step < 2 ? (
                <Button
                  className="flex-1"
                  disabled={!canNext1}
                  onClick={() => setStep(step + 1)}
                >
                  Siguiente
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button
                  className="flex-1"
                  disabled={!canFinish || isCreating}
                  onClick={handleShowConfirm}
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creando...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Crear Tienda
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Diálogo de Carnet Existente */}
      <Dialog open={showCarnetExistenteDialog} onOpenChange={(open) => {
        if (!open) {
          handleCarnetExistenteClose();
        }
      }}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="w-5 h-5" />
              Usuario ya registrado
            </DialogTitle>
            <DialogDescription>
              El carnet de identidad ingresado ya está asociado a una tienda.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4">
            <div className="bg-red-50 dark:bg-red-950/20 p-4 rounded-lg border border-red-200 dark:border-red-800">
              <p className="text-sm text-red-700 dark:text-red-400">
                <strong>Usted ya tiene una tienda</strong>
              </p>
              <p className="text-sm text-red-600 dark:text-red-300 mt-1">
                Solicite una nueva tienda en la sección de configuración.
              </p>
            </div>

            {usuarioExistenteData && (
              <div className="bg-muted/30 p-4 rounded-lg space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Información del usuario:</p>
                <p className="text-sm">
                  <strong>Nombre:</strong> {usuarioExistenteData.name} {usuarioExistenteData.lastname}
                </p>
                <p className="text-sm">
                  <strong>Carnet:</strong> {usuarioExistenteData.carnet}
                </p>
                {usuarioExistenteData.phoneNumber && (
                  <p className="text-sm">
                    <strong>Teléfono:</strong> {usuarioExistenteData.phoneNumber}
                  </p>
                )}
                {usuarioExistenteData.role && (
                  <p className="text-sm">
                    <strong>Rol:</strong> {usuarioExistenteData.role}
                  </p>
                )}
                
                {/* Mostrar todas las tiendas */}
                {usuarioExistenteData.tiendas && usuarioExistenteData.tiendas.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-border">
                    <p className="text-xs font-medium text-muted-foreground">Tiendas asociadas:</p>
                    <div className="mt-1 space-y-1">
                      {usuarioExistenteData.tiendas.map((tienda, index) => (
                        <p key={index} className="text-sm">
                          <strong>Tienda {index + 1}:</strong> {tienda.tiendaNombre}
                          <span className="text-xs text-muted-foreground ml-2">
                            ({tienda.estado})
                          </span>
                        </p>
                      ))}
                    </div>
                    {usuarioExistenteData.tieneMultiplesTiendas && (
                      <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
                        ⚠️ Este usuario tiene múltiples tiendas
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-xs text-blue-700 dark:text-blue-400 flex items-center gap-2">
                <Users className="w-4 h-4 flex-shrink-0" />
                <span>Si necesitas ayuda, contacta a soporte.</span>
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="default"
              onClick={handleWhatsAppClick}
              className="bg-green-600 hover:bg-green-700"
            >
              📱 Contactar Soporte
            </Button>
            <Button
              variant="destructive"
              onClick={handleCarnetExistenteClose}
            >
              Volver al Login
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo de Confirmación de Creación */}
      <Dialog open={showConfirmDialog} onOpenChange={(open) => !open && !isCreating && setShowConfirmDialog(false)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Store className="w-5 h-5 text-primary" />
              Confirmar creación de tienda
            </DialogTitle>
            <DialogDescription>
              Revisa los datos antes de confirmar la creación de la tienda.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4">
            <div className="bg-muted/30 p-4 rounded-lg space-y-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Datos de la Tienda</p>
                <div className="mt-1 space-y-1">
                  <p className="text-sm"><strong>Nombre:</strong> {tienda.nombre}</p>
                  <p className="text-sm"><strong>Ubicación:</strong> {tienda.ubicacion}</p>
                  <p className="text-sm"><strong>Teléfono:</strong> {tienda.telefono ? `${tienda.countryCode} ${tienda.telefono}` : "Sin teléfono"}</p>
                </div>
              </div>

              <div className="border-t border-border pt-3">
                <p className="text-xs font-medium text-muted-foreground">Datos del Responsable</p>
                <div className="mt-1 space-y-1">
                  <p className="text-sm"><strong>Nombre:</strong> {responsable.nombres} {responsable.apellidos}</p>
                  <p className="text-sm"><strong>Carnet:</strong> {responsable.carnet}</p>
                  <p className="text-sm"><strong>Teléfono:</strong> {responsable.countryCode} {responsable.telefono}</p>
                  <p className="text-sm"><strong>Usuario:</strong> {responsable.usuario}</p>
                </div>
              </div>

              <div className="border-t border-border pt-3">
                <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400">
                  <Calendar className="w-4 h-4" />
                  <span>Período de prueba: <strong>1 mes de prueba gratis</strong></span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Primer pago: <strong>Bs 200</strong> el <strong>{getFechaPago()}</strong>
                </p>
              </div>
            </div>

            <div className="p-3 bg-yellow-50 dark:bg-yellow-950/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
              <p className="text-xs text-yellow-700 dark:text-yellow-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>Al confirmar, se iniciará sesión automáticamente con el usuario creado.</span>
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="destructive"
              onClick={() => setShowConfirmDialog(false)}
              disabled={isCreating}
            >
              Cancelar
            </Button>
            <Button
              variant="default"
              onClick={handleConfirmCreate}
              disabled={isCreating}
              className="bg-green-500 hover:bg-green-600"
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creando...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 mr-2" />
                  Confirmar y Crear
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}