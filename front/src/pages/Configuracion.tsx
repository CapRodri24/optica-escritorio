// src/pages/Configuracion.tsx
import { useState, useRef, useEffect } from "react";
import { Store, MapPin, Phone, Plus, Settings, Users, Image, AlertCircle, Edit, Calendar, DollarSign, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext"; // <--- IMPORTAR useStore
import { useToast } from "@/hooks/use-toast";
import {
  getTiendasAdmin,
  getSolicitudes,
  crearSolicitud,
  getPagos,
  actualizarTienda,
  subirLogo,
  TiendaConfig,
  SolicitudTienda,
  PagoTienda,
  CrearSolicitudData,
  ActualizarTiendaData,
} from "@/api/ConfiguracionApi";

// Lista de países con sus códigos de teléfono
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

// Tipo para la información editable de la tienda
interface TiendaInfoEditable {
  telefono: string;
  ubicacion: string;
  countryCode: string;
}

export default function Configuracion() {
  const { user } = useAuth();
  const { updateTiendaLogo, refreshTiendas } = useStore(); // <--- NUEVO: obtener funciones del contexto
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estados para datos de la API
  const [tiendas, setTiendas] = useState<TiendaConfig[]>([]);
  const [solicitudes, setSolicitudes] = useState<SolicitudTienda[]>([]);
  const [storePayments, setStorePayments] = useState<PagoTienda[]>([]);
  const [loading, setLoading] = useState(true);

  const [showNewStore, setShowNewStore] = useState(false);
  const [showMoreUsers, setShowMoreUsers] = useState<string | null>(null);
  const [showEditStore, setShowEditStore] = useState<string | null>(null);
  const [newStore, setNewStore] = useState({
    nombre: "",
    ubicacion: "",
    telefono: "",
    countryCode: "+591"
  });
  const [editStore, setEditStore] = useState<{
    nombre: string;
    ubicacion: string;
    telefono: string;
    countryCode: string;
    telefonoFijo: string;
    celularesExtra: string[];
  }>({ nombre: "", ubicacion: "", telefono: "", countryCode: "+591", telefonoFijo: "", celularesExtra: [] });
  const [moreUsers, setMoreUsers] = useState({ cantidad: 1 });
  const [submitting, setSubmitting] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState<string | null>(null);

  // Estado para información de tiendas (datos editables)
  const [tiendaInfo, setTiendaInfo] = useState<Record<string, TiendaInfoEditable>>(() => {
    const saved = localStorage.getItem("tienda_info_edit");
    if (saved) {
      return JSON.parse(saved);
    }
    return {};
  });

  // Cargar datos async
  const loadData = async () => {
    setLoading(true);
    try {
      const [tiendasData, solicitudesData, paymentsData] = await Promise.all([
        getTiendasAdmin(),
        getSolicitudes(),
        getPagos(),
      ]);
      
      setTiendas(tiendasData);
      setSolicitudes(solicitudesData);
      setStorePayments(paymentsData);
    } catch (error) {
      console.error("Error loading config data:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los datos de configuración",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const canSubmit = newStore.nombre.trim() && newStore.ubicacion.trim() && newStore.telefono.trim();

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);

    try {
      const fullPhone = `${newStore.countryCode} ${newStore.telefono}`;
      
      const requestData: CrearSolicitudData = {
        adminId: user?.id || "",
        adminName: user?.name || "",
        tiendaNombre: newStore.nombre.trim(),
        ubicacion: newStore.ubicacion.trim(),
        telefono: fullPhone,
        tipo: "nueva_tienda",
      };

      await crearSolicitud(requestData);

      toast({
        title: "Solicitud enviada",
        description: `Recibimos tu solicitud para "${newStore.nombre}". Te contactaremos pronto.`,
      });
      setShowNewStore(false);
      setNewStore({ nombre: "", ubicacion: "", telefono: "", countryCode: "+591" });
      await loadData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo enviar la solicitud",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMoreUsersSubmit = async (tiendaId: string) => {
    if (moreUsers.cantidad < 1) return;
    setSubmitting(true);

    try {
      const tienda = tiendas.find(t => t.id === tiendaId);
      
      const requestData: CrearSolicitudData = {
        adminId: user?.id || "",
        adminName: user?.name || "",
        tiendaNombre: tienda?.nombre || "Tienda",
        ubicacion: tiendaInfo[tiendaId]?.ubicacion || tienda?.ubicacion || "",
        telefono: tiendaInfo[tiendaId]?.telefono || tienda?.telefono || "",
        tipo: "mas_usuarios",
        cantidadUsuarios: moreUsers.cantidad,
        tiendaId: tiendaId,
      };

      await crearSolicitud(requestData);

      toast({
        title: "Solicitud enviada",
        description: `Solicitaste ${moreUsers.cantidad} usuario${moreUsers.cantidad > 1 ? 's' : ''} más para "${tienda?.nombre}". Te contactaremos pronto.`,
      });
      setShowMoreUsers(null);
      setMoreUsers({ cantidad: 1 });
      await loadData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo enviar la solicitud",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditStoreSubmit = async (tiendaId: string) => {
    if (!editStore.ubicacion.trim() || !editStore.telefono.trim()) return;
    
    try {
      const data: ActualizarTiendaData = {
        tiendaId,
        telefono: editStore.telefono,
        ubicacion: editStore.ubicacion,
        countryCode: editStore.countryCode,
        telefonoFijo: editStore.telefonoFijo,
        celularesExtra: editStore.celularesExtra.filter((c) => c.trim()),
      };

      const tiendaActualizada = await actualizarTienda(data);
      
      // Actualizar estado local
      setTiendas(prev => prev.map(t => 
        t.id === tiendaId ? { ...t, telefono: tiendaActualizada.telefono, ubicacion: tiendaActualizada.ubicacion, telefonoFijo: tiendaActualizada.telefonoFijo, celularesExtra: tiendaActualizada.celularesExtra } : t
      ));

      // Guardar en localStorage para persistencia
      const updatedInfo = {
        ...tiendaInfo,
        [tiendaId]: {
          telefono: editStore.telefono,
          ubicacion: editStore.ubicacion,
          countryCode: editStore.countryCode
        }
      };
      setTiendaInfo(updatedInfo);
      localStorage.setItem("tienda_info_edit", JSON.stringify(updatedInfo));

      toast({
        title: "Tienda actualizada",
        description: "La información de la tienda se ha actualizado correctamente.",
      });
      setShowEditStore(null);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo actualizar la tienda",
        variant: "destructive",
      });
    }
  };

  // CORREGIDO: Manejar la subida del logo y actualizar el contexto
  const handleLogoUpload = async (tiendaId: string, file: File) => {
    setUploadingLogo(tiendaId);
    try {
      // Enviar el archivo directamente a la API
      const result = await subirLogo({ tiendaId, logo: file as any });
      
      console.log("✅ Logo subido exitosamente:", result);
      
      // Actualizar el logo en el contexto de Store
      if (result.logo) {
        updateTiendaLogo(tiendaId, result.logo);
      }
      
      // También actualizar la lista local de tiendas
      setTiendas(prev => prev.map(t => 
        t.id === tiendaId ? { ...t, logo: result.logo } : t
      ));
      
      // Recargar los datos para asegurar consistencia
      await loadData();
      
      toast({
        title: "Logo actualizado",
        description: "El logo de la tienda se ha actualizado correctamente.",
      });
    } catch (error: any) {
      console.error("Error subiendo logo:", error);
      toast({
        title: "Error",
        description: error.message || "No se pudo subir el logo",
        variant: "destructive",
      });
    } finally {
      setUploadingLogo(null);
    }
  };

  const handleFileChange = (tiendaId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleLogoUpload(tiendaId, file);
    }
    event.target.value = "";
  };

  const solicitudesPendientes = solicitudes.filter(s => s.estado === "pendiente");

  const openEditDialog = (tiendaId: string) => {
    const info = tiendaInfo[tiendaId];
    const tienda = tiendas.find(t => t.id === tiendaId);
    setEditStore({
      nombre: tienda?.nombre || "",
      ubicacion: info?.ubicacion || tienda?.ubicacion || "",
      telefono: info?.telefono || tienda?.telefono?.replace(/^\+\d+\s/, '') || "",
      countryCode: info?.countryCode || "+591",
      telefonoFijo: tienda?.telefonoFijo || "",
      celularesExtra: tienda?.celularesExtra || [],
    });
    setShowEditStore(tiendaId);
  };

  const getTiendaInfo = (tiendaId: string) => {
    const editInfo = tiendaInfo[tiendaId];
    const tienda = tiendas.find(t => t.id === tiendaId);
    if (editInfo) {
      return {
        telefono: editInfo.telefono,
        ubicacion: editInfo.ubicacion,
        logo: tienda?.logo || "",
        maxUsuarios: tienda?.maxUsuarios || 1
      };
    }
    return {
      telefono: tienda?.telefono || "",
      ubicacion: tienda?.ubicacion || "",
      logo: tienda?.logo || "",
      maxUsuarios: tienda?.maxUsuarios || 1
    };
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Cargando configuración...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Settings className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Configuración</h1>
          <p className="text-sm text-muted-foreground">Administra tus tiendas y solicitudes</p>
        </div>
      </div>

      <Tabs defaultValue="tiendas" className="space-y-4">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="tiendas" className="flex-1 sm:flex-none">
            <Store className="w-4 h-4 mr-2" />
            Tiendas
          </TabsTrigger>
          <TabsTrigger value="solicitudes" className="flex-1 sm:flex-none relative">
            <AlertCircle className="w-4 h-4 mr-2" />
            Solicitudes
            {solicitudesPendientes.length > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0.5 text-xs">
                {solicitudesPendientes.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tiendas">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Store className="w-4 h-4 text-primary" />
                  Mis Tiendas
                </CardTitle>
                <CardDescription>
                  {tiendas.length === 0
                    ? "No tienes tiendas asignadas."
                    : tiendas.length === 1
                    ? "Actualmente administras 1 tienda."
                    : `Actualmente administras ${tiendas.length} tiendas.`}
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => setShowNewStore(true)} className="w-full sm:w-auto">
                <Plus className="w-4 h-4 sm:mr-1" />
                <span className="sm:inline">Solicitar nueva tienda</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {tiendas.length === 0 && (
                <p className="text-sm text-muted-foreground">No tienes tiendas asignadas.</p>
              )}
              {tiendas.map(t => {
                const info = getTiendaInfo(t.id);
                const maxUsers = t.maxUsuarios || 1;
                const currentUsers = t.usuariosActuales || 0;
                const canAdd = currentUsers < maxUsers;
                const logo = t.logo || "";
                const fileInputKey = `logo-${t.id}`;
                const payment = storePayments.find(p => p.tiendaId === t.id);

                return (
                  <div key={t.id} className="border border-border rounded-lg p-4 bg-card/50">
                    <div className="flex flex-col sm:flex-row items-start gap-4">
                      {logo ? (
                        <div className="w-16 h-16 rounded-lg overflow-hidden border border-border flex-shrink-0">
                          <img src={`data:image/png;base64,${logo}`} alt={t.nombre} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-16 h-16 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                          <Store className="w-8 h-8 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 mb-2 flex-wrap">
                          <p className="font-medium text-foreground text-sm">{t.nombre}</p>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant="outline" className="text-[10px]">
                              <Users className="w-3 h-3 mr-1" />
                              {currentUsers}/{maxUsers} usuarios
                            </Badge>
                            {t.estado === "inactivo" && (
                              <Badge variant="secondary" className="text-[10px] bg-amber-500/20 text-amber-700">
                                Inactiva
                              </Badge>
                            )}
                            {!canAdd && (
                              <Badge variant="destructive" className="text-[10px]">
                                <AlertCircle className="w-3 h-3 mr-1" />
                                Límite alcanzado
                              </Badge>
                            )}
                          </div>
                        </div>
                        {info && (
                          <div className="grid gap-1.5 text-xs text-muted-foreground">
                            <span className="flex items-center gap-2">
                              <MapPin className="w-3.5 h-3.5" /> {info.ubicacion}
                            </span>
                            <span className="flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5" /> {info.telefono}
                            </span>
                          </div>
                        )}
                        {payment && (
                          <div className="mt-2 pt-2 border-t border-border">
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 text-xs">
                              <span className="flex items-center gap-1 text-amber-600">
                                <DollarSign className="w-3.5 h-3.5" />
                                Bs. {payment.monto}
                              </span>
                              <span className="flex items-center gap-1 text-muted-foreground">
                                <Calendar className="w-3.5 h-3.5" />
                                Próximo pago: {formatDate(payment.proximoPago)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 flex-shrink-0 w-full sm:w-auto">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const input = document.getElementById(fileInputKey) as HTMLInputElement;
                            if (input) input.click();
                          }}
                          disabled={uploadingLogo === t.id}
                          className="flex-1 sm:flex-none h-8"
                        >
                          {uploadingLogo === t.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <Image className="w-3.5 h-3.5 sm:mr-1" />
                              <span className="sm:inline">
                                {logo ? "Cambiar Logo" : "Subir Logo"}
                              </span>
                            </>
                          )}
                        </Button>
                        <input
                          id={fileInputKey}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFileChange(t.id, e)}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditDialog(t.id)}
                          className="flex-1 sm:flex-none h-8"
                        >
                          <Edit className="w-3.5 h-3.5 sm:mr-1" />
                          <span className="sm:inline">Editar tienda</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setShowMoreUsers(t.id)}
                          className="flex-1 sm:flex-none h-8"
                        >
                          <Users className="w-3.5 h-3.5 sm:mr-1" />
                          <span className="sm:inline">Solicitar más usuarios</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="solicitudes">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertCircle className="w-4 h-4 text-primary" />
                Solicitudes de Tiendas
              </CardTitle>
              <CardDescription>
                Historial de solicitudes de nuevas tiendas y más usuarios
              </CardDescription>
            </CardHeader>
            <CardContent>
              {solicitudes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay solicitudes registradas.</p>
              ) : (
                <div className="space-y-3">
                  {solicitudes.map(s => {
                    const cantidadUsuarios = s.cantidadUsuarios || 0;
                    const tipo = s.tipo || "nueva_tienda";
                    return (
                      <div key={s.id} className="border border-border rounded-lg p-3">
                        <div className="flex flex-col sm:flex-row items-start justify-between gap-3">
                          <div className="space-y-1 w-full">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium text-sm">{s.tiendaNombre}</p>
                              <Badge variant={s.estado === "pendiente" ? "outline" : s.estado === "aprobada" ? "default" : "destructive"}>
                                {s.estado === "pendiente" ? "⏳ Pendiente" : s.estado === "aprobada" ? "✅ Aprobada" : "❌ Rechazada"}
                              </Badge>
                              {tipo === "mas_usuarios" && (
                                <Badge variant="secondary" className="text-[10px]">
                                  <Users className="w-3 h-3 mr-1" />
                                  +{cantidadUsuarios} usuario{cantidadUsuarios > 1 ? 's' : ''}
                                </Badge>
                              )}
                              {tipo === "nueva_tienda" && (
                                <Badge variant="secondary" className="text-[10px]">
                                  Nueva tienda
                                </Badge>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground space-y-0.5">
                              <p className="flex items-center gap-2">
                                <MapPin className="w-3 h-3" /> {s.ubicacion}
                              </p>
                              <p className="flex items-center gap-2">
                                <Phone className="w-3 h-3" /> {s.telefono}
                              </p>
                              <p>Solicitado por: {s.adminName}</p>
                              <p className="text-[10px]">
                                Fecha: {new Date(s.fechaSolicitud).toLocaleDateString()}
                                {s.fechaRespuesta && ` • Respondido: ${new Date(s.fechaRespuesta).toLocaleDateString()}`}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog para solicitar nueva tienda */}
      <Dialog open={showNewStore} onOpenChange={setShowNewStore}>
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle>Solicitar nueva tienda</DialogTitle>
            <DialogDescription>
              Completa los datos de la tienda que quieres añadir. Nuestro equipo procesará la solicitud.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Nombre de la tienda</Label>
              <Input
                className="mt-1"
                placeholder="Ej: Óptica Sur"
                value={newStore.nombre}
                onChange={e => setNewStore({ ...newStore, nombre: e.target.value })}
                disabled={submitting}
              />
            </div>
            <div>
              <Label className="text-xs">Ubicación</Label>
              <Input
                className="mt-1"
                placeholder="Ej: Av. Ballivián #234, La Paz"
                value={newStore.ubicacion}
                onChange={e => setNewStore({ ...newStore, ubicacion: e.target.value })}
                disabled={submitting}
              />
            </div>
            <div>
              <Label className="text-xs">Teléfono</Label>
              <div className="flex flex-col sm:flex-row gap-2 mt-1">
                <Select
                  value={newStore.countryCode}
                  onValueChange={(value) => setNewStore(prev => ({ ...prev, countryCode: value }))}
                  disabled={submitting}
                >
                  <SelectTrigger className="w-full sm:w-[140px]">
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
                  className="flex-1"
                  placeholder="Ej: 71234567"
                  value={newStore.telefono}
                  onChange={e => setNewStore({ ...newStore, telefono: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  disabled={submitting}
                />
              </div>
            </div>
            <div className="p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground">
                <AlertCircle className="w-3 h-3 inline mr-1" />
                Al crear una nueva tienda, tendrás disponible <strong>1 usuario</strong> por defecto.
                Si necesitas más usuarios, puedes solicitar ampliación desde el panel de Configuración.
              </p>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowNewStore(false)} disabled={submitting} className="w-full sm:w-auto">
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={!canSubmit || submitting} className="w-full sm:w-auto">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {submitting ? "Enviando..." : "Enviar solicitud"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para editar tienda */}
      <Dialog open={showEditStore !== null} onOpenChange={() => setShowEditStore(null)}>
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle>Editar tienda</DialogTitle>
            <DialogDescription>
              Actualiza la información de tu tienda
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Nombre de la tienda</Label>
              <Input
                className="mt-1 bg-muted"
                value={editStore.nombre}
                disabled
              />
              <p className="text-xs text-muted-foreground mt-1">El nombre no se puede editar. Contacta a soporte para cambios.</p>
            </div>
            <div>
              <Label className="text-xs">Ubicación</Label>
              <Input
                className="mt-1"
                placeholder="Ej: Av. Ballivián #234, La Paz"
                value={editStore.ubicacion}
                onChange={e => setEditStore({ ...editStore, ubicacion: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Celular WhatsApp (sale en los comprobantes)</Label>
              <div className="flex flex-col sm:flex-row gap-2 mt-1">
                <Select
                  value={editStore.countryCode}
                  onValueChange={(value) => setEditStore(prev => ({ ...prev, countryCode: value }))}
                >
                  <SelectTrigger className="w-full sm:w-[140px]">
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
                  className="flex-1"
                  placeholder="Ej: 71234567"
                  value={editStore.telefono}
                  onChange={e => setEditStore({ ...editStore, telefono: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Teléfono fijo (opcional)</Label>
              <Input
                className="mt-1"
                placeholder="Ej: 4300771"
                inputMode="tel"
                value={editStore.telefonoFijo}
                onChange={e => setEditStore({ ...editStore, telefonoFijo: e.target.value.replace(/[^0-9+ -]/g, '').slice(0, 20) })}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Otros celulares (opcional)</Label>
              {editStore.celularesExtra.map((cel, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    placeholder="Ej: 71234567"
                    inputMode="tel"
                    value={cel}
                    onChange={e => setEditStore({
                      ...editStore,
                      celularesExtra: editStore.celularesExtra.map((c, k) => (k === i ? e.target.value.replace(/[^0-9+ -]/g, '').slice(0, 20) : c)),
                    })}
                  />
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditStore({
                    ...editStore,
                    celularesExtra: editStore.celularesExtra.filter((_, k) => k !== i),
                  })}>Quitar</Button>
                </div>
              ))}
              {editStore.celularesExtra.length < 5 && (
                <Button type="button" variant="outline" size="sm" onClick={() => setEditStore({ ...editStore, celularesExtra: [...editStore.celularesExtra, ""] })}>
                  + Agregar celular
                </Button>
              )}
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowEditStore(null)} className="w-full sm:w-auto">
              Cancelar
            </Button>
            <Button onClick={() => showEditStore && handleEditStoreSubmit(showEditStore)} className="w-full sm:w-auto">
              Guardar cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para solicitar más usuarios */}
      <Dialog open={showMoreUsers !== null} onOpenChange={() => setShowMoreUsers(null)}>
        <DialogContent className="w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle>Solicitar más usuarios</DialogTitle>
            <DialogDescription>
              ¿Cuántos usuarios adicionales necesitas para esta tienda?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Cantidad de usuarios adicionales</Label>
              <div className="flex items-center gap-3 mt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setMoreUsers({ cantidad: Math.max(1, moreUsers.cantidad - 1) })}
                  disabled={submitting || moreUsers.cantidad <= 1}
                  className="h-9 px-3"
                >
                  -
                </Button>
                <span className="text-lg font-semibold min-w-[3rem] text-center">
                  {moreUsers.cantidad}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setMoreUsers({ cantidad: Math.min(10, moreUsers.cantidad + 1) })}
                  disabled={submitting || moreUsers.cantidad >= 10}
                  className="h-9 px-3"
                >
                  +
                </Button>
              </div>
            </div>
            {showMoreUsers && (
              <div className="p-3 bg-muted/30 rounded-lg">
                <p className="text-xs text-muted-foreground">
                  <AlertCircle className="w-3 h-3 inline mr-1" />
                  Solicitarás <strong>{moreUsers.cantidad}</strong> usuario{moreUsers.cantidad > 1 ? 's' : ''} adicional{moreUsers.cantidad > 1 ? 'es' : ''} para esta tienda.
                  Nuestro equipo evaluará tu solicitud.
                </p>
              </div>
            )}
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowMoreUsers(null)} disabled={submitting} className="w-full sm:w-auto">
              Cancelar
            </Button>
            <Button onClick={() => showMoreUsers && handleMoreUsersSubmit(showMoreUsers)} disabled={submitting} className="w-full sm:w-auto">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {submitting ? "Enviando..." : "Enviar solicitud"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}