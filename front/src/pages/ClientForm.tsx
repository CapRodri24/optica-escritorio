// src/components/ClientForm.tsx
import { SelectorFecha } from "@/components/SelectorFecha";
import { useState, useEffect, useCallback } from "react";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Tag,
  Loader2,
  Pencil,
  Trash2,
  PlusCircle,
  Search,
  X,
  ChevronsUpDown,
  MapPin,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  getClientTypes,
  createClientType,
  updateClientType,
  deleteClientType,
  ClientType,
  getClientZones,
  createClientZone,
  updateClientZone,
  deleteClientZone,
  ClientZone,
} from "@/api/ClientesApi";
import { cn } from "@/lib/utils";

// Lista de países con sus códigos de teléfono y cantidad de dígitos permitidos
const countries = [
  { name: "Bolivia", code: "+591", flag: "🇧🇴", digits: 8 },
  { name: "Argentina", code: "+54", flag: "🇦🇷", digits: 10 },
  { name: "Chile", code: "+56", flag: "🇨🇱", digits: 9 },
  { name: "Colombia", code: "+57", flag: "🇨🇴", digits: 10 },
  { name: "Costa Rica", code: "+506", flag: "🇨🇷", digits: 8 },
  { name: "Ecuador", code: "+593", flag: "🇪🇨", digits: 9 },
  { name: "España", code: "+34", flag: "🇪🇸", digits: 9 },
  { name: "Estados Unidos", code: "+1", flag: "🇺🇸", digits: 10 },
  { name: "México", code: "+52", flag: "🇲🇽", digits: 10 },
  { name: "Perú", code: "+51", flag: "🇵🇪", digits: 9 },
];

interface FieldError {
  field: string;
  message: string;
}

export interface ClientFormData {
  nombre: string;
  apellidos: string;
  carnet: string;
  countryCode: string;
  celular: string;
  fechaNacimiento: string;
  tipoCliente: string;
  tipoClienteId?: number | null;
  zonaCliente: string;
  zonaClienteId?: number | null;
}

interface ClientFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: ClientFormData) => void;
  onCancel: () => void;
  initialData?: ClientFormData | null;
  title?: string;
  description?: string;
  isSubmitting?: boolean;
}

export const ClientForm = ({
  open,
  onOpenChange,
  onSave,
  onCancel,
  initialData = null,
  title = "Nuevo Cliente",
  description = "Agrega un nuevo cliente al sistema",
  isSubmitting = false,
}: ClientFormProps) => {
  const [clientTypes, setClientTypes] = useState<ClientType[]>([]);
  const [clientZones, setClientZones] = useState<ClientZone[]>([]);
  const [formData, setFormData] = useState<ClientFormData>({
    nombre: "",
    apellidos: "",
    carnet: "",
    countryCode: "+591",
    celular: "",
    fechaNacimiento: "",
    tipoCliente: "",
    tipoClienteId: null,
    zonaCliente: "",
    zonaClienteId: null,
  });
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [showMore, setShowMore] = useState(false);

  // Estados para tipos de cliente
  const [typeOpen, setTypeOpen] = useState(false);
  const [typeSearchTerm, setTypeSearchTerm] = useState("");
  const [editingType, setEditingType] = useState<ClientType | null>(null);
  const [editTypeName, setEditTypeName] = useState("");
  const [newTypeDialogOpen, setNewTypeDialogOpen] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [isCreatingType, setIsCreatingType] = useState(false);
  const [isUpdatingType, setIsUpdatingType] = useState(false);
  const [isDeletingType, setIsDeletingType] = useState(false);

  // Estados para zonas de cliente
  const [zoneOpen, setZoneOpen] = useState(false);
  const [zoneSearchTerm, setZoneSearchTerm] = useState("");
  const [editingZone, setEditingZone] = useState<ClientZone | null>(null);
  const [editZoneName, setEditZoneName] = useState("");
  const [newZoneDialogOpen, setNewZoneDialogOpen] = useState(false);
  const [newZoneName, setNewZoneName] = useState("");
  const [loadingZones, setLoadingZones] = useState(false);
  const [isCreatingZone, setIsCreatingZone] = useState(false);
  const [isUpdatingZone, setIsUpdatingZone] = useState(false);
  const [isDeletingZone, setIsDeletingZone] = useState(false);

  const { toast } = useToast();

  // 🔹 Obtener dígitos máximos según país seleccionado
  const getMaxDigits = useCallback((countryCode: string): number => {
    const country = countries.find((c) => c.code === countryCode);
    return country ? country.digits : 10;
  }, []);

  // 🔹 Sanitizar Carnet de Identidad
  const sanitizeCIInput = useCallback((value: string): string => {
    let sanitized = value.replace(/\s/g, "").toUpperCase();
    sanitized = sanitized.replace(/[^\dA-Z]/g, "");
    return sanitized.slice(0, 12);
  }, []);

  // 🔹 Sanitizar Celular según país
  const sanitizePhoneInput = useCallback(
    (value: string, countryCode: string): string => {
      const digitsOnly = value.replace(/\D/g, "");
      const maxDigits = getMaxDigits(countryCode);
      return digitsOnly.slice(0, maxDigits);
    },
    [getMaxDigits]
  );

  // Cargar tipos de cliente desde la API
  useEffect(() => {
    const loadData = async () => {
      if (!open) return;

      try {
        setLoadingTypes(true);
        setLoadingZones(true);
        const [types, zones] = await Promise.all([
          getClientTypes(),
          getClientZones(),
        ]);
        setClientTypes(types || []);
        setClientZones(zones || []);
      } catch (error) {
        console.error("Error loading client data:", error);
        setClientTypes([]);
        setClientZones([]);
        toast({
          title: "Error",
          description: "No se pudieron cargar los datos",
          variant: "destructive",
        });
      } finally {
        setLoadingTypes(false);
        setLoadingZones(false);
      }
    };

    loadData();
  }, [open, toast]);

  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
      // Si hay datos de tipo o zona, mostrar "Ver más" automáticamente
      if (
        initialData.tipoClienteId ||
        initialData.zonaClienteId ||
        initialData.fechaNacimiento
      ) {
        setShowMore(true);
      }
    } else {
      setFormData({
        nombre: "",
        apellidos: "",
        carnet: "",
        countryCode: "+591",
        celular: "",
        fechaNacimiento: "",
        tipoCliente: "",
        tipoClienteId: null,
        zonaCliente: "",
        zonaClienteId: null,
      });
      setShowMore(false);
    }
    setFieldErrors([]);
  }, [initialData, open]);

  const getFieldClassName = (fieldName: string) => {
    return fieldErrors.some((error) => error.field === fieldName)
      ? "border-red-500 focus-visible:ring-red-500"
      : "";
  };

  const validateForm = (): boolean => {
    const errors: FieldError[] = [];
    const maxDigits = getMaxDigits(formData.countryCode);

    if (!formData.nombre?.trim()) {
      errors.push({ field: "nombre", message: "El nombre es requerido" });
    }

    if (!formData.apellidos?.trim()) {
      errors.push({
        field: "apellidos",
        message: "Los apellidos son requeridos",
      });
    }

    const carnet = formData.carnet.trim();
    if (!carnet) {
      errors.push({ field: "carnet", message: "El carnet es requerido" });
    } else {
      if (!/\d/.test(carnet)) {
        errors.push({
          field: "carnet",
          message: "El carnet debe contener al menos un número",
        });
      } else if (carnet.length < 5) {
        errors.push({
          field: "carnet",
          message: "El carnet debe tener al menos 5 caracteres",
        });
      } else if (carnet.length > 12) {
        errors.push({
          field: "carnet",
          message: "El carnet debe tener máximo 12 caracteres",
        });
      } else if (!/^[A-Z0-9]+$/.test(carnet)) {
        errors.push({
          field: "carnet",
          message: "Solo se permiten números y letras (sin espacios)",
        });
      }
    }

    if (!formData.celular?.trim()) {
      errors.push({ field: "celular", message: "El celular es requerido" });
    } else if (formData.celular.length !== maxDigits) {
      errors.push({
        field: "celular",
        message: `El celular debe tener exactamente ${maxDigits} dígitos para el país seleccionado`,
      });
    }

    setFieldErrors(errors);
    return errors.length === 0;
  };

  const handleSubmit = () => {
    if (!validateForm()) return;
    onSave(formData);
  };

  // ============================================
  // HANDLERS PARA TIPOS DE CLIENTE
  // ============================================

  const handleOpenNewTypeDialog = () => {
    setNewTypeName("");
    setNewTypeDialogOpen(true);
  };

  const handleCreateType = async () => {
    if (!newTypeName.trim()) {
      toast({
        title: "Error",
        description: "El nombre del tipo es requerido",
        variant: "destructive",
      });
      return;
    }

    const trimmedName = newTypeName.trim();
    if (clientTypes.some((t) => t.nombre === trimmedName)) {
      toast({
        title: "Error",
        description: "Este tipo ya existe",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingType(true);
    try {
      const newType = await createClientType(trimmedName);
      setClientTypes((prev) => [...prev, newType]);
      setNewTypeDialogOpen(false);
      setNewTypeName("");
      toast({
        title: "Tipo creado",
        description: `"${trimmedName}" ha sido agregado`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "No se pudo crear el tipo",
        variant: "destructive",
      });
    } finally {
      setIsCreatingType(false);
    }
  };

  const handleEditType = (type: ClientType) => {
    setEditingType(type);
    setEditTypeName(type.nombre);
  };

  const handleSaveEditType = async () => {
    if (!editingType || !editTypeName.trim()) return;
    const trimmedName = editTypeName.trim();

    if (
      trimmedName !== editingType.nombre &&
      clientTypes.some((t) => t.nombre === trimmedName)
    ) {
      toast({
        title: "Error",
        description: "Este tipo ya existe",
        variant: "destructive",
      });
      return;
    }

    setIsUpdatingType(true);
    try {
      const updatedType = await updateClientType(editingType.id, trimmedName);
      setClientTypes((prev) =>
        prev.map((t) => (t.id === updatedType.id ? updatedType : t))
      );

      if (formData.tipoClienteId === editingType.id) {
        setFormData((prev) => ({
          ...prev,
          tipoCliente: trimmedName,
          tipoClienteId: updatedType.id,
        }));
      }

      setEditingType(null);
      setEditTypeName("");
      toast({
        title: "Tipo actualizado",
        description: `"${editingType.nombre}" → "${trimmedName}"`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "No se pudo actualizar el tipo",
        variant: "destructive",
      });
    } finally {
      setIsUpdatingType(false);
    }
  };

  const handleDeleteType = async (type: ClientType) => {
    setIsDeletingType(true);
    try {
      await deleteClientType(type.id);
      setClientTypes((prev) => prev.filter((t) => t.id !== type.id));

      if (formData.tipoClienteId === type.id) {
        setFormData((prev) => ({
          ...prev,
          tipoCliente: "",
          tipoClienteId: null,
        }));
      }

      toast({
        title: "Tipo eliminado",
        description: `"${type.nombre}" ha sido eliminado`,
        variant: "destructive",
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "No se pudo eliminar el tipo",
        variant: "destructive",
      });
    } finally {
      setIsDeletingType(false);
    }
  };

  const cancelEditType = () => {
    setEditingType(null);
    setEditTypeName("");
  };

  const closeTypeSelector = () => {
    setTypeOpen(false);
    setTypeSearchTerm("");
    setEditingType(null);
    setEditTypeName("");
  };

  const filteredTypes = clientTypes.filter((type) =>
    type.nombre.toLowerCase().includes(typeSearchTerm.toLowerCase())
  );

  // ============================================
  // HANDLERS PARA ZONAS DE CLIENTE
  // ============================================

  const handleOpenNewZoneDialog = () => {
    setNewZoneName("");
    setNewZoneDialogOpen(true);
  };

  const handleCreateZone = async () => {
    if (!newZoneName.trim()) {
      toast({
        title: "Error",
        description: "El nombre de la zona es requerido",
        variant: "destructive",
      });
      return;
    }

    const trimmedName = newZoneName.trim();
    if (clientZones.some((z) => z.nombre === trimmedName)) {
      toast({
        title: "Error",
        description: "Esta zona ya existe",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingZone(true);
    try {
      const newZone = await createClientZone(trimmedName);
      setClientZones((prev) => [...prev, newZone]);
      setNewZoneDialogOpen(false);
      setNewZoneName("");
      toast({
        title: "Zona creada",
        description: `"${trimmedName}" ha sido agregada`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "No se pudo crear la zona",
        variant: "destructive",
      });
    } finally {
      setIsCreatingZone(false);
    }
  };

  const handleEditZone = (zone: ClientZone) => {
    setEditingZone(zone);
    setEditZoneName(zone.nombre);
  };

  const handleSaveEditZone = async () => {
    if (!editingZone || !editZoneName.trim()) return;
    const trimmedName = editZoneName.trim();

    if (
      trimmedName !== editingZone.nombre &&
      clientZones.some((z) => z.nombre === trimmedName)
    ) {
      toast({
        title: "Error",
        description: "Esta zona ya existe",
        variant: "destructive",
      });
      return;
    }

    setIsUpdatingZone(true);
    try {
      const updatedZone = await updateClientZone(editingZone.id, trimmedName);
      setClientZones((prev) =>
        prev.map((z) => (z.id === updatedZone.id ? updatedZone : z))
      );

      if (formData.zonaClienteId === editingZone.id) {
        setFormData((prev) => ({
          ...prev,
          zonaCliente: trimmedName,
          zonaClienteId: updatedZone.id,
        }));
      }

      setEditingZone(null);
      setEditZoneName("");
      toast({
        title: "Zona actualizada",
        description: `"${editingZone.nombre}" → "${trimmedName}"`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "No se pudo actualizar la zona",
        variant: "destructive",
      });
    } finally {
      setIsUpdatingZone(false);
    }
  };

  const handleDeleteZone = async (zone: ClientZone) => {
    setIsDeletingZone(true);
    try {
      await deleteClientZone(zone.id);
      setClientZones((prev) => prev.filter((z) => z.id !== zone.id));

      if (formData.zonaClienteId === zone.id) {
        setFormData((prev) => ({
          ...prev,
          zonaCliente: "",
          zonaClienteId: null,
        }));
      }

      toast({
        title: "Zona eliminada",
        description: `"${zone.nombre}" ha sido eliminada`,
        variant: "destructive",
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "No se pudo eliminar la zona",
        variant: "destructive",
      });
    } finally {
      setIsDeletingZone(false);
    }
  };

  const cancelEditZone = () => {
    setEditingZone(null);
    setEditZoneName("");
  };

  const closeZoneSelector = () => {
    setZoneOpen(false);
    setZoneSearchTerm("");
    setEditingZone(null);
    setEditZoneName("");
  };

  const filteredZones = clientZones.filter((zone) =>
    zone.nombre.toLowerCase().includes(zoneSearchTerm.toLowerCase())
  );

  if ((loadingTypes || loadingZones) && open) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Dígitos máximos actuales según país seleccionado
  const currentMaxDigits = getMaxDigits(formData.countryCode);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* ============================ */}
            {/* NOMBRE(S) Y APELLIDO(S)      */}
            {/* ============================ */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="nombre">
                  Nombre(s) <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="nombre"
                  value={formData.nombre}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, nombre: e.target.value }))
                  }
                  placeholder="Ej: Juan"
                  className={getFieldClassName("nombre")}
                  disabled={isSubmitting}
                />
                {fieldErrors.some((e) => e.field === "nombre") && (
                  <p className="text-xs text-red-500">
                    {fieldErrors.find((e) => e.field === "nombre")?.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="apellidos">
                  Apellido(s) <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="apellidos"
                  value={formData.apellidos}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      apellidos: e.target.value,
                    }))
                  }
                  placeholder="Ej: Pérez"
                  className={getFieldClassName("apellidos")}
                  disabled={isSubmitting}
                />
                {fieldErrors.some((e) => e.field === "apellidos") && (
                  <p className="text-xs text-red-500">
                    {fieldErrors.find((e) => e.field === "apellidos")?.message}
                  </p>
                )}
              </div>
            </div>

            {/* ============================ */}
            {/* CARNET DE IDENTIDAD          */}
            {/* ============================ */}
            <div className="space-y-2">
              <Label htmlFor="carnet">
                Carnet de Identidad <span className="text-red-500">*</span>
              </Label>
              <Input
                id="carnet"
                value={formData.carnet}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    carnet: sanitizeCIInput(e.target.value),
                  }))
                }
                placeholder="Ej: 8842592CB"
                className={getFieldClassName("carnet")}
                disabled={isSubmitting}
              />
              {fieldErrors.some((e) => e.field === "carnet") && (
                <p className="text-xs text-red-500">
                  {fieldErrors.find((e) => e.field === "carnet")?.message}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Mínimo 5 caracteres, máximo 12. Debe contener al menos un número.
              </p>
            </div>

            {/* ============================ */}
            {/* CELULAR CON VALIDACIÓN PAÍS  */}
            {/* ============================ */}
            <div className="space-y-2">
              <Label htmlFor="country">
                Celular <span className="text-red-500">*</span>
              </Label>
              <div className="flex gap-2">
                <Select
                  value={formData.countryCode}
                  onValueChange={(value) => {
                    const newMaxDigits = getMaxDigits(value);
                    setFormData((prev) => ({
                      ...prev,
                      countryCode: value,
                      // Recortar el celular si excede los dígitos del nuevo país
                      celular: prev.celular.slice(0, newMaxDigits),
                    }));
                  }}
                  disabled={isSubmitting}
                >
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="País" />
                  </SelectTrigger>
                  <SelectContent>
                    {countries.map((country) => (
                      <SelectItem key={country.code} value={country.code}>
                        <span className="flex items-center gap-2">
                          <span>{country.flag}</span>
                          <span>{country.name}</span>
                          <span className="text-muted-foreground">
                            ({country.code})
                          </span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  id="celular"
                  value={formData.celular}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      celular: sanitizePhoneInput(
                        e.target.value,
                        prev.countryCode
                      ),
                    }))
                  }
                  placeholder={`Máx. ${currentMaxDigits} dígitos`}
                  maxLength={currentMaxDigits}
                  inputMode="numeric"
                  className={getFieldClassName("celular")}
                  disabled={isSubmitting}
                />
              </div>
              {fieldErrors.some((e) => e.field === "celular") && (
                <p className="text-xs text-red-500">
                  {fieldErrors.find((e) => e.field === "celular")?.message}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {currentMaxDigits} dígitos permitidos para el país seleccionado
                {formData.celular.length > 0 && (
                  <span
                    className={cn(
                      "ml-1",
                      formData.celular.length === currentMaxDigits
                        ? "text-green-600"
                        : "text-muted-foreground"
                    )}
                  >
                    ({formData.celular.length}/{currentMaxDigits})
                  </span>
                )}
              </p>
            </div>

            {/* ============================ */}
            {/* BOTÓN VER MÁS / VER MENOS    */}
            {/* ============================ */}
            <div className="pt-1">
              {/* Datos opcionales: una fila clara que dice qué hay adentro */}
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-lg border border-dashed px-3 py-2.5 text-left text-sm transition-colors hover:border-primary hover:bg-primary/5 disabled:opacity-50"
                onClick={() => setShowMore((prev) => !prev)}
                disabled={isSubmitting}
                aria-expanded={showMore}
              >
                <span className="flex-1">
                  <span className="font-medium">{showMore ? "Ocultar datos opcionales" : "Agregar datos opcionales"}</span>
                  {!showMore && <span className="block text-xs text-muted-foreground">Fecha de nacimiento, tipo de cliente y zona</span>}
                </span>
                {showMore ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
              </button>
            </div>

            {/* ============================ */}
            {/* CAMPOS OCULTOS (VER MÁS)     */}
            {/* ============================ */}
            {showMore && (
              <>
                {/* Fecha de Nacimiento */}
                <div className="space-y-2">
                  <Label htmlFor="fechaNacimiento">Fecha de Nacimiento</Label>
                  <SelectorFecha
                    valor={formData.fechaNacimiento}
                    onChange={(v) => setFormData((prev) => ({ ...prev, fechaNacimiento: v }))}
                    disabled={isSubmitting}
                    nacimiento
                    borrable
                  />
                </div>

                {/* SELECTOR DE TIPO DE CLIENTE */}
                <div className="space-y-2">
                  <Label>Tipo de Cliente (opcional)</Label>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 justify-between"
                      onClick={() => setTypeOpen(!typeOpen)}
                      disabled={isSubmitting}
                    >
                      <span className="truncate">
                        {formData.tipoClienteId
                          ? clientTypes.find(
                              (t) => t.id === formData.tipoClienteId
                            )?.nombre || "Seleccionar tipo..."
                          : "Seleccionar tipo..."}
                      </span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="shrink-0"
                      onClick={handleOpenNewTypeDialog}
                      disabled={isSubmitting}
                      title="Agregar nuevo tipo de cliente"
                    >
                      <PlusCircle className="h-4 w-4" />
                    </Button>
                  </div>

                  {typeOpen && (
                    <div className="border rounded-md mt-2 overflow-hidden">
                      <div className="relative p-2 border-b">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Buscar tipo..."
                          value={typeSearchTerm}
                          onChange={(e) => setTypeSearchTerm(e.target.value)}
                          className="pl-8 pr-8 h-8"
                          autoFocus
                          disabled={isSubmitting}
                        />
                        {typeSearchTerm && (
                          <button
                            type="button"
                            onClick={() => setTypeSearchTerm("")}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="max-h-48 overflow-y-auto p-1">
                        {filteredTypes.length === 0 ? (
                          <div className="text-center py-4 text-sm text-muted-foreground">
                            No se encontró el tipo.
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              className="ml-2 h-auto p-0"
                              onClick={() => {
                                closeTypeSelector();
                                handleOpenNewTypeDialog();
                              }}
                            >
                              Crear nuevo
                            </Button>
                          </div>
                        ) : (
                          filteredTypes.map((type) => {
                            const isEditing = editingType?.id === type.id;

                            if (isEditing) {
                              return (
                                <div
                                  key={type.id}
                                  className="flex items-center gap-1 px-2 py-1"
                                >
                                  <Input
                                    value={editTypeName}
                                    onChange={(e) =>
                                      setEditTypeName(e.target.value)
                                    }
                                    className="h-7 text-sm flex-1"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter")
                                        handleSaveEditType();
                                      if (e.key === "Escape") cancelEditType();
                                    }}
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="h-7 px-2 text-xs bg-primary hover:bg-primary/90"
                                    onClick={handleSaveEditType}
                                    disabled={isUpdatingType}
                                  >
                                    {isUpdatingType ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      "Guardar"
                                    )}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={cancelEditType}
                                  >
                                    Cancelar
                                  </Button>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={type.id}
                                className={cn(
                                  "flex items-center justify-between px-2 py-1.5 rounded-sm cursor-pointer hover:bg-accent hover:text-accent-foreground",
                                  formData.tipoClienteId === type.id &&
                                    "bg-accent"
                                )}
                                onClick={() => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    tipoCliente: type.nombre,
                                    tipoClienteId: type.id,
                                  }));
                                  closeTypeSelector();
                                }}
                              >
                                <span className="flex items-center text-sm">
                                  <Tag className="mr-2 h-4 w-4" />
                                  {type.nombre}
                                  {formData.tipoClienteId === type.id && (
                                    <span className="ml-2 text-xs text-muted-foreground">
                                      ✓ seleccionado
                                    </span>
                                  )}
                                </span>
                                <div className="flex items-center gap-0.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 w-6 p-0"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEditType(type);
                                    }}
                                    title="Editar"
                                    disabled={isDeletingType}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                        onClick={(e) => e.stopPropagation()}
                                        title="Eliminar"
                                        disabled={isDeletingType}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>
                                          ¿Eliminar tipo?
                                        </AlertDialogTitle>
                                        <AlertDialogDescription>
                                          ¿Estás seguro de eliminar "
                                          {type.nombre}"?
                                          {formData.tipoClienteId ===
                                            type.id && (
                                            <span className="block mt-2 text-destructive font-medium">
                                              ⚠️ Este tipo está seleccionado y
                                              será removido.
                                            </span>
                                          )}
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>
                                          Cancelar
                                        </AlertDialogCancel>
                                        <AlertDialogAction
                                          onClick={() =>
                                            handleDeleteType(type)
                                          }
                                          className="bg-destructive hover:bg-destructive/90"
                                          disabled={isDeletingType}
                                        >
                                          {isDeletingType ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            "Eliminar"
                                          )}
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* SELECTOR DE ZONA DE CLIENTE */}
                <div className="space-y-2">
                  <Label>Zona de Cliente (opcional)</Label>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 justify-between"
                      onClick={() => setZoneOpen(!zoneOpen)}
                      disabled={isSubmitting}
                    >
                      <span className="truncate">
                        {formData.zonaClienteId
                          ? clientZones.find(
                              (z) => z.id === formData.zonaClienteId
                            )?.nombre || "Seleccionar zona..."
                          : "Seleccionar zona..."}
                      </span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="shrink-0"
                      onClick={handleOpenNewZoneDialog}
                      disabled={isSubmitting}
                      title="Agregar nueva zona"
                    >
                      <PlusCircle className="h-4 w-4" />
                    </Button>
                  </div>

                  {zoneOpen && (
                    <div className="border rounded-md mt-2 overflow-hidden">
                      <div className="relative p-2 border-b">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Buscar zona..."
                          value={zoneSearchTerm}
                          onChange={(e) => setZoneSearchTerm(e.target.value)}
                          className="pl-8 pr-8 h-8"
                          autoFocus
                          disabled={isSubmitting}
                        />
                        {zoneSearchTerm && (
                          <button
                            type="button"
                            onClick={() => setZoneSearchTerm("")}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="max-h-48 overflow-y-auto p-1">
                        {filteredZones.length === 0 ? (
                          <div className="text-center py-4 text-sm text-muted-foreground">
                            No se encontró la zona.
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              className="ml-2 h-auto p-0"
                              onClick={() => {
                                closeZoneSelector();
                                handleOpenNewZoneDialog();
                              }}
                            >
                              Crear nueva
                            </Button>
                          </div>
                        ) : (
                          filteredZones.map((zone) => {
                            const isEditing = editingZone?.id === zone.id;

                            if (isEditing) {
                              return (
                                <div
                                  key={zone.id}
                                  className="flex items-center gap-1 px-2 py-1"
                                >
                                  <Input
                                    value={editZoneName}
                                    onChange={(e) =>
                                      setEditZoneName(e.target.value)
                                    }
                                    className="h-7 text-sm flex-1"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter")
                                        handleSaveEditZone();
                                      if (e.key === "Escape") cancelEditZone();
                                    }}
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="h-7 px-2 text-xs bg-primary hover:bg-primary/90"
                                    onClick={handleSaveEditZone}
                                    disabled={isUpdatingZone}
                                  >
                                    {isUpdatingZone ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      "Guardar"
                                    )}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={cancelEditZone}
                                  >
                                    Cancelar
                                  </Button>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={zone.id}
                                className={cn(
                                  "flex items-center justify-between px-2 py-1.5 rounded-sm cursor-pointer hover:bg-accent hover:text-accent-foreground",
                                  formData.zonaClienteId === zone.id &&
                                    "bg-accent"
                                )}
                                onClick={() => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    zonaCliente: zone.nombre,
                                    zonaClienteId: zone.id,
                                  }));
                                  closeZoneSelector();
                                }}
                              >
                                <span className="flex items-center text-sm">
                                  <MapPin className="mr-2 h-4 w-4" />
                                  {zone.nombre}
                                  {formData.zonaClienteId === zone.id && (
                                    <span className="ml-2 text-xs text-muted-foreground">
                                      ✓ seleccionado
                                    </span>
                                  )}
                                </span>
                                <div className="flex items-center gap-0.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 w-6 p-0"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEditZone(zone);
                                    }}
                                    title="Editar"
                                    disabled={isDeletingZone}
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                        onClick={(e) => e.stopPropagation()}
                                        title="Eliminar"
                                        disabled={isDeletingZone}
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>
                                          ¿Eliminar zona?
                                        </AlertDialogTitle>
                                        <AlertDialogDescription>
                                          ¿Estás seguro de eliminar "
                                          {zone.nombre}"?
                                          {formData.zonaClienteId ===
                                            zone.id && (
                                            <span className="block mt-2 text-destructive font-medium">
                                              ⚠️ Esta zona está seleccionada y
                                              será removida.
                                            </span>
                                          )}
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>
                                          Cancelar
                                        </AlertDialogCancel>
                                        <AlertDialogAction
                                          onClick={() =>
                                            handleDeleteZone(zone)
                                          }
                                          className="bg-destructive hover:bg-destructive/90"
                                          disabled={isDeletingZone}
                                        >
                                          {isDeletingZone ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                          ) : (
                                            "Eliminar"
                                          )}
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="destructive"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="default"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="bg-green-500 hover:bg-green-600"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                "Guardar Cliente"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo para crear nuevo tipo de cliente */}
      <Dialog open={newTypeDialogOpen} onOpenChange={setNewTypeDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Nuevo Tipo de Cliente</DialogTitle>
            <DialogDescription>
              Ingresa el nombre del nuevo tipo de cliente que deseas crear.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newTypeName">Nombre del tipo</Label>
              <Input
                id="newTypeName"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder="Ej: Corporativo, Estudiante, etc."
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateType();
                  if (e.key === "Escape") setNewTypeDialogOpen(false);
                }}
                autoFocus
                disabled={isCreatingType}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewTypeDialogOpen(false)}
              disabled={isCreatingType}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleCreateType}
              disabled={isCreatingType}
              className="bg-green-500 hover:bg-green-600"
            >
              {isCreatingType ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creando...
                </>
              ) : (
                "Crear Tipo"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo para crear nueva zona de cliente */}
      <Dialog open={newZoneDialogOpen} onOpenChange={setNewZoneDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Nueva Zona de Cliente</DialogTitle>
            <DialogDescription>
              Ingresa el nombre de la nueva zona de cliente que deseas crear.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newZoneName">Nombre de la zona</Label>
              <Input
                id="newZoneName"
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                placeholder="Ej: Zona Norte, Centro, etc."
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateZone();
                  if (e.key === "Escape") setNewZoneDialogOpen(false);
                }}
                autoFocus
                disabled={isCreatingZone}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewZoneDialogOpen(false)}
              disabled={isCreatingZone}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleCreateZone}
              disabled={isCreatingZone}
              className="bg-green-500 hover:bg-green-600"
            >
              {isCreatingZone ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creando...
                </>
              ) : (
                "Crear Zona"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ClientForm;