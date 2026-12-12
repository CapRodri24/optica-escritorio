// src/pages/FormularioUser.tsx
import { useState, useCallback, useMemo, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle } from "lucide-react";
import { User, UserRole } from "@/api/UsuariosApi";
import {
  FormUserData,
  FormErrors,
  findUserByCarnet,
  isUsernameTaken,
  getMaxUsersForStore,
  canAddUserToStore,
  createUser,
  updateUser,
  countries,
} from "@/api/FormularioUserApi";

interface Tienda {
  id: string;
  nombre: string;
}

interface FormularioUserProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingUser: User | null;
  onSuccess: () => void;
  onCancel?: () => void;
  tiendas: Tienda[];
  isAdminMultiTienda: boolean;
  currentUserTiendaId?: string;
  showToast: (message: string, type: "success" | "error" | "cancel" | "warning") => void;
  userNegocioId?: string | null;
  userNegocioResponsableId?: string | null;
}

const DEFAULT_FORM_DATA: FormUserData = {
  carnet: "",
  nombres: "",
  apellidos: "",
  countryCode: "+591",
  phoneNumber: "",
  usuario: "",
  contraseña: "",
  tiendaId: null,
  tiendaIds: [],
  role: "",
};

export function FormularioUser({
  open,
  onOpenChange,
  editingUser,
  onSuccess,
  onCancel,
  tiendas,
  isAdminMultiTienda,
  currentUserTiendaId,
  showToast,
  userNegocioId,
  userNegocioResponsableId,
}: FormularioUserProps) {
  const [formData, setFormData] = useState<FormUserData>(DEFAULT_FORM_DATA);
  const [formErrors, setFormErrors] = useState<FormErrors>({
    carnet: "",
    nombres: "",
    apellidos: "",
    phoneNumber: "",
    usuario: "",
    contraseña: "",
    tiendaIds: "",
  });
  const [isMedidorAlertOpen, setIsMedidorAlertOpen] = useState(false);
  const [isCarnetExistsAlertOpen, setIsCarnetExistsAlertOpen] = useState(false);
  const [isLimitAlertOpen, setIsLimitAlertOpen] = useState(false);
  const [limitAlertMessage, setLimitAlertMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [maxUsersInfo, setMaxUsersInfo] = useState<{ [key: string]: number }>({});
  const [foundUserData, setFoundUserData] = useState<User | null>(null);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);

  const selectedCountry = useMemo(
    () => countries.find((c) => c.code === formData.countryCode) || countries[0],
    [formData.countryCode]
  );

  // Cargar límite de usuarios cuando cambia la tienda seleccionada (solo para Vendedor)
  useEffect(() => {
    const loadMaxUsers = async () => {
      if (formData.tiendaId && !editingUser && formData.role === "Vendedor") {
        try {
          const max = await getMaxUsersForStore(formData.tiendaId);
          setMaxUsersInfo(prev => ({ ...prev, [formData.tiendaId]: max }));
        } catch (error) {
          console.error("Error loading max users:", error);
        }
      }
    };
    loadMaxUsers();
  }, [formData.tiendaId, editingUser, formData.role]);

  // Resetear formulario cuando se abre/cierra
  useEffect(() => {
    if (open && editingUser) {
      const phoneParts = editingUser.phoneNumber ? editingUser.phoneNumber.split(" ") : ["+591", ""];
      const countryCode = phoneParts[0] || "+591";
      const phoneNumber = phoneParts.slice(1).join(" ") || "";

      let tiendaIdToShow = null;
      let tiendaIdsToShow: string[] = [];

      if (editingUser.role === "Vendedor") {
        tiendaIdToShow = editingUser.tiendaId || null;
        tiendaIdsToShow = editingUser.tiendaId ? [editingUser.tiendaId] : [];
      } else if (editingUser.role === "Administrador" || editingUser.role === "Medidor") {
        if (editingUser.tiendaIds && editingUser.tiendaIds.length > 0) {
          tiendaIdsToShow = editingUser.tiendaIds;
          tiendaIdToShow = editingUser.tiendaIds[0] || null;
        } else if (editingUser.tiendaId) {
          tiendaIdsToShow = [editingUser.tiendaId];
          tiendaIdToShow = editingUser.tiendaId;
        } else {
          const defaultTiendaId = currentUserTiendaId || (tiendas.length > 0 ? tiendas[0].id : null);
          if (defaultTiendaId) {
            tiendaIdsToShow = [defaultTiendaId];
            tiendaIdToShow = defaultTiendaId;
          }
        }
      } else {
        const defaultTiendaId = currentUserTiendaId || (tiendas.length > 0 ? tiendas[0].id : null);
        if (defaultTiendaId) {
          tiendaIdsToShow = [defaultTiendaId];
          tiendaIdToShow = defaultTiendaId;
        }
      }

      // Asegurar que los IDs de tiendas sean strings
      const tiendaIdsAsStrings = tiendaIdsToShow.map(id => String(id));

      setFormData({
        carnet: editingUser.carnet || "",
        nombres: editingUser.name || "",
        apellidos: editingUser.lastname || "",
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        usuario: editingUser.username || "",
        contraseña: "",
        tiendaId: tiendaIdToShow ? String(tiendaIdToShow) : null,
        tiendaIds: tiendaIdsAsStrings,
        role: editingUser.role || "",
      });
      setFoundUserData(null);
      setFormErrors({
        carnet: "",
        nombres: "",
        apellidos: "",
        phoneNumber: "",
        usuario: "",
        contraseña: "",
        tiendaIds: "",
      });
    } else if (open && !editingUser) {
      let defaultTiendaId = null;
      if (tiendas.length > 0) {
        if (isAdminMultiTienda) {
          defaultTiendaId = tiendas[0].id;
        } else if (currentUserTiendaId) {
          defaultTiendaId = currentUserTiendaId;
        } else {
          defaultTiendaId = tiendas[0].id;
        }
      }

      setFormData({
        ...DEFAULT_FORM_DATA,
        tiendaId: defaultTiendaId ? String(defaultTiendaId) : null,
        tiendaIds: defaultTiendaId ? [String(defaultTiendaId)] : [],
      });
      setFoundUserData(null);
      setFormErrors({
        carnet: "",
        nombres: "",
        apellidos: "",
        phoneNumber: "",
        usuario: "",
        contraseña: "",
        tiendaIds: "",
      });
      setMaxUsersInfo({});
    }
  }, [open, editingUser, tiendas, currentUserTiendaId, isAdminMultiTienda]);

  const sanitizeTextInput = useCallback((value: string) => {
    return value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, "").slice(0, 25);
  }, []);

  const sanitizePhoneInput = useCallback(
    (value: string) => {
      const numbers = value.replace(/\D/g, "");
      return numbers.slice(0, selectedCountry.maxDigits);
    },
    [selectedCountry.maxDigits]
  );

  const sanitizeCIInput = useCallback((value: string): string => {
    let sanitized = value.replace(/\s/g, "").toUpperCase();
    sanitized = sanitized.replace(/[^\dA-Z]/g, "");
    return sanitized.slice(0, 12);
  }, []);

  const handleCarnetChange = useCallback(
    async (value: string) => {
      const sanitized = sanitizeCIInput(value);
      setFormData((prev) => ({ ...prev, carnet: sanitized }));

      let carnetError = "";
      if (sanitized.length > 0) {
        if (!/\d/.test(sanitized)) {
          carnetError = "El carnet debe contener al menos un número";
        } else if (sanitized.length < 5) {
          carnetError = "Mínimo 5 caracteres";
        } else if (sanitized.length > 12) {
          carnetError = "Máximo 12 caracteres";
        }
      }
      setFormErrors((prev) => ({ ...prev, carnet: carnetError }));

      setFoundUserData(null);

      if (sanitized.length >= 5 && !editingUser && formData.role) {
        try {
          const existingUser = await findUserByCarnet(sanitized);
          if (existingUser) {
            setFoundUserData(existingUser);
            
            if (existingUser.role === "Medidor") {
              setIsMedidorAlertOpen(true);
              return;
            }

            if (existingUser.id && (formData.role === "Administrador" || formData.role === "Vendedor")) {
              setIsCarnetExistsAlertOpen(true);
              return;
            }

            if (!existingUser.id) {
              const phoneParts = existingUser.phoneNumber ? existingUser.phoneNumber.split(" ") : ["+591", ""];
              setFormData((prev) => ({
                ...prev,
                nombres: existingUser.name || "",
                apellidos: existingUser.lastname || "",
                countryCode: phoneParts[0] || "+591",
                phoneNumber: phoneParts.slice(1).join(" ") || "",
                usuario: existingUser.username || "",
                role: prev.role,
              }));
            }
          }
        } catch (error) {
          console.error("Error finding user by carnet:", error);
        }
      }
    },
    [editingUser, sanitizeCIInput, formData.role]
  );

  const handleUsernameChange = useCallback(
    async (value: string) => {
      setFormData((prev) => ({ ...prev, usuario: value }));
      if (value.trim() && value.length >= 3) {
        try {
          const exists = await isUsernameTaken(value, editingUser?.id);
          if (exists) {
            setFormErrors((prev) => ({ ...prev, usuario: "Este nombre de usuario ya está en uso" }));
          } else {
            setFormErrors((prev) => ({ ...prev, usuario: "" }));
          }
        } catch {
          // Ignorar error
        }
      }
    },
    [editingUser]
  );

  const validateForm = useCallback(() => {
    const errors: FormErrors = {
      carnet: "",
      nombres: "",
      apellidos: "",
      phoneNumber: "",
      usuario: "",
      contraseña: "",
      tiendaIds: "",
    };

    if (!formData.role) {
      showToast("Debe seleccionar un rol", "warning");
      return false;
    }

    const carnet = formData.carnet.trim();
    if (!carnet) {
      errors.carnet = "El número de carnet es requerido";
    } else {
      if (!/\d/.test(carnet)) {
        errors.carnet = "El carnet debe contener al menos un número";
      } else if (carnet.length < 5) {
        errors.carnet = "El carnet debe tener al menos 5 caracteres";
      } else if (carnet.length > 12) {
        errors.carnet = "El carnet debe tener máximo 12 caracteres";
      } else if (!/^[A-Z0-9]+$/.test(carnet)) {
        errors.carnet = "Solo se permiten números y letras (sin espacios)";
      }
    }

    if (!formData.nombres.trim()) errors.nombres = "El nombre es requerido";
    if (!formData.apellidos.trim()) errors.apellidos = "El apellido es requerido";
    if (!formData.phoneNumber.trim()) errors.phoneNumber = "El número de celular es requerido";
    else if (!/^\d+$/.test(formData.phoneNumber)) errors.phoneNumber = "Solo se permiten números";
    else if (formData.phoneNumber.length !== selectedCountry.maxDigits)
      errors.phoneNumber = `Debe tener ${selectedCountry.maxDigits} dígitos para ${selectedCountry.name}`;

    if (!formData.usuario.trim()) errors.usuario = "El usuario es requerido";
    else if (formData.usuario.length > 20) errors.usuario = "Máximo 20 caracteres";
    else if (formData.usuario.length < 3) errors.usuario = "Mínimo 3 caracteres";

    if (!editingUser && !formData.contraseña.trim())
      errors.contraseña = "La contraseña es requerida";
    else if (formData.contraseña.trim() && formData.contraseña.length < 6)
      errors.contraseña = "Mínimo 6 caracteres";
    else if (formData.contraseña.trim() && formData.contraseña.length > 20)
      errors.contraseña = "Máximo 20 caracteres";

    if (formData.role === "Vendedor") {
      if (!formData.tiendaId) {
        errors.tiendaIds = "Debe seleccionar una tienda";
      }
    } else if (formData.role === "Administrador" || formData.role === "Medidor") {
      if (!formData.tiendaIds || formData.tiendaIds.length === 0) {
        errors.tiendaIds = "Debe seleccionar al menos una tienda";
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).every((key) => errors[key as keyof FormErrors] === "");
  }, [formData, selectedCountry, editingUser, showToast]);

  const handleSave = useCallback(async () => {
    if (!validateForm()) return;
    setIsConfirmDialogOpen(true);
  }, [validateForm]);

  const confirmSave = useCallback(async () => {
    setIsConfirmDialogOpen(false);
    setIsSubmitting(true);
    
    try {
      const fullPhone = `${formData.countryCode} ${formData.phoneNumber}`;
      const roleToSend = formData.role as UserRole;

      let assignedTiendaId: string | null = null;
      let assignedTiendaIds: string[] = [];

      if (roleToSend === "Vendedor") {
        let tiendaIdValue = formData.tiendaId;
        
        if (tiendaIdValue !== null && tiendaIdValue !== undefined) {
          tiendaIdValue = String(tiendaIdValue);
        }
        
        if (tiendaIdValue && typeof tiendaIdValue === 'string' && tiendaIdValue.trim() !== "") {
          assignedTiendaId = tiendaIdValue;
          assignedTiendaIds = [tiendaIdValue];
        } else if (formData.tiendaIds && formData.tiendaIds.length > 0) {
          const firstId = formData.tiendaIds[0];
          if (firstId !== null && firstId !== undefined) {
            const stringId = String(firstId);
            if (stringId.trim() !== "") {
              assignedTiendaId = stringId;
              assignedTiendaIds = [stringId];
            }
          }
        } else {
          if (tiendas.length > 0) {
            const firstTienda = tiendas[0];
            if (firstTienda && firstTienda.id) {
              const stringId = String(firstTienda.id);
              assignedTiendaId = stringId;
              assignedTiendaIds = [stringId];
            }
          }
        }
        
        if (!assignedTiendaId) {
          throw new Error("El vendedor debe tener una tienda asignada");
        }

        if (!editingUser && assignedTiendaId) {
          const canAdd = await canAddUserToStore(assignedTiendaId);
          if (!canAdd) {
            const maxUsers = await getMaxUsersForStore(assignedTiendaId);
            const tiendaNombre = tiendas.find((t) => t.id === assignedTiendaId)?.nombre || "esta tienda";
            setLimitAlertMessage(
              `No se pueden agregar más usuarios a "${tiendaNombre}". Límite: ${maxUsers} usuarios. Contacta al administrador.`
            );
            setIsLimitAlertOpen(true);
            setIsSubmitting(false);
            return;
          }
        }
      } else if (roleToSend === "Administrador" || roleToSend === "Medidor") {
        let tiendaIdsValues: string[] = [];
        
        if (formData.tiendaIds && formData.tiendaIds.length > 0) {
          tiendaIdsValues = formData.tiendaIds
            .filter(id => id !== null && id !== undefined)
            .map(id => String(id))
            .filter(id => id.trim() !== "");
        }
        
        if (tiendaIdsValues.length > 0) {
          assignedTiendaIds = tiendaIdsValues;
          assignedTiendaId = assignedTiendaIds[0] || null;
        } else if (formData.tiendaId) {
          const stringId = String(formData.tiendaId);
          if (stringId.trim() !== "") {
            assignedTiendaIds = [stringId];
            assignedTiendaId = stringId;
          }
        } else if (tiendas.length > 0) {
          const firstTienda = tiendas[0];
          if (firstTienda && firstTienda.id) {
            const stringId = String(firstTienda.id);
            assignedTiendaId = stringId;
            assignedTiendaIds = [stringId];
          }
        }
        
        if (assignedTiendaIds.length === 0) {
          throw new Error(`El ${roleToSend} debe tener al menos una tienda asignada`);
        }
      }

      if (editingUser) {
        const updateData: any = {
          name: formData.nombres,
          lastname: formData.apellidos,
          phoneNumber: fullPhone,
          username: formData.usuario,
          carnet: formData.carnet,
          role: roleToSend,
          status: 'active',
          tiendaId: assignedTiendaId,
          tiendaIds: assignedTiendaIds.length > 0 ? assignedTiendaIds : null,
        };

        if (formData.contraseña.trim()) {
          updateData.password = formData.contraseña;
        }

        await updateUser(editingUser.id, updateData);
        showToast("Usuario actualizado con éxito", "success");
      } else {
        const newUserData: FormUserData = {
          carnet: formData.carnet,
          nombres: formData.nombres,
          apellidos: formData.apellidos,
          countryCode: formData.countryCode,
          phoneNumber: formData.phoneNumber,
          usuario: formData.usuario,
          contraseña: formData.contraseña,
          tiendaId: assignedTiendaId,
          tiendaIds: assignedTiendaIds,
          negocioId: null,
          role: roleToSend,
        };

        await createUser(newUserData);
        showToast("Usuario creado con éxito", "success");
      }

      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error al guardar usuario:", error);
      showToast(error.message || "No se pudo guardar el usuario", "error");
    } finally {
      setIsSubmitting(false);
    }
  }, [
    formData,
    editingUser,
    tiendas,
    showToast,
    onSuccess,
    onOpenChange,
    userNegocioId,
  ]);

  const resetForm = useCallback(() => {
    setFormData(DEFAULT_FORM_DATA);
    setFoundUserData(null);
    setFormErrors({
      carnet: "",
      nombres: "",
      apellidos: "",
      phoneNumber: "",
      usuario: "",
      contraseña: "",
      tiendaIds: "",
    });
    setMaxUsersInfo({});
  }, []);

  const handleClose = useCallback(() => {
    if (onCancel) onCancel();
    resetForm();
    onOpenChange(false);
  }, [onCancel, resetForm, onOpenChange]);

  const handleMedidorAlertClose = useCallback(() => {
    setIsMedidorAlertOpen(false);
    resetForm();
    onOpenChange(false);
  }, [resetForm, onOpenChange]);

  const handleCarnetExistsAlertClose = useCallback(() => {
    setIsCarnetExistsAlertOpen(false);
    resetForm();
    onOpenChange(false);
  }, [resetForm, onOpenChange]);

  const handleLimitAlertClose = useCallback(() => {
    setIsLimitAlertOpen(false);
    setLimitAlertMessage("");
  }, []);

  // Obtener nombre de tienda por ID - CORREGIDO
  const getTiendaNombre = useCallback((id: string) => {
    if (!id) return "Sin nombre";
    // Convertir ambos a string para comparación segura
    const stringId = String(id);
    const tienda = tiendas.find(t => String(t.id) === stringId);
    return tienda?.nombre || stringId;
  }, [tiendas]);

  // Handler para Vendedor - selección única
  const handleVendedorTiendaSelect = useCallback((value: string) => {
    if (!value) return;
    setFormData(prev => ({
      ...prev,
      tiendaId: value,
      tiendaIds: [value],
    }));
    setFormErrors(prev => ({ ...prev, tiendaIds: "" }));
  }, []);

  // Handler para Administrador/Medidor - toggle
  const handleMultiTiendaSelect = useCallback((value: string) => {
    if (!value) return;
    
    setFormData(prev => {
      const currentIds = prev.tiendaIds || [];
      let newIds: string[];
      
      if (currentIds.includes(value)) {
        newIds = currentIds.filter(id => id !== value);
      } else {
        newIds = [...currentIds, value];
      }
      
      return {
        ...prev,
        tiendaId: newIds.length > 0 ? newIds[0] : null,
        tiendaIds: newIds,
      };
    });
    setFormErrors(prev => ({ ...prev, tiendaIds: "" }));
  }, []);

  const removeTienda = useCallback((tiendaId: string) => {
    if (!tiendaId) return;
    
    setFormData(prev => {
      const newIds = (prev.tiendaIds || []).filter(id => id !== tiendaId);
      return {
        ...prev,
        tiendaId: newIds.length > 0 ? newIds[0] : null,
        tiendaIds: newIds,
      };
    });
  }, []);

  return (
    <>
      {/* Medidor Alert Dialog */}
      <Dialog open={isMedidorAlertOpen} onOpenChange={setIsMedidorAlertOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-yellow-600">
              <AlertCircle className="h-5 w-5" />
              Medidor ya registrado
            </DialogTitle>
            <DialogDescription className="text-base pt-2">
              Consulte con soporte para agregarlo a su tienda.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={handleMedidorAlertClose} className="bg-yellow-500 hover:bg-yellow-600 text-white">
              Aceptar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Carnet Exists Alert Dialog */}
      <Dialog open={isCarnetExistsAlertOpen} onOpenChange={setIsCarnetExistsAlertOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Usuario ya registrado
            </DialogTitle>
            <DialogDescription className="text-base pt-2">
              Esta persona ya cuenta con acceso al sistema.
              <br />
              <br />
              Consulte con soporte si tiene algún problema.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={handleCarnetExistsAlertClose} className="bg-red-500 hover:bg-red-600 text-white">
              Aceptar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Límite de usuarios Alert Dialog */}
      <Dialog open={isLimitAlertOpen} onOpenChange={setIsLimitAlertOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Límite de usuarios alcanzado
            </DialogTitle>
            <DialogDescription className="text-base pt-2">
              {limitAlertMessage}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={handleLimitAlertClose} className="bg-red-500 hover:bg-red-600 text-white">
              Aceptar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* User Form Dialog */}
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? "Editar Usuario" : "Registrar Nuevo Usuario"}</DialogTitle>
            <DialogDescription>
              {editingUser ? "Modifica la información del usuario" : "Completa la información del usuario."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            {/* Rol */}
            <div className="grid gap-2">
              <Label>
                Rol <span className="text-red-500">*</span>
              </Label>
              <Select
                value={formData.role || undefined}
                onValueChange={(value: UserRole) => {
                  setFormData((prev) => ({
                    ...prev,
                    role: value,
                    tiendaId: null,
                    tiendaIds: [],
                  }));
                  setFoundUserData(null);
                  setFormErrors((prev) => ({ ...prev, tiendaIds: "" }));
                }}
                disabled={
                  editingUser?.role === "Spider Admin" ||
                  (editingUser?.role === "Administrador" && editingUser.id === userNegocioResponsableId)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar rol" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Vendedor">Vendedor</SelectItem>
                  <SelectItem value="Medidor">Medidor</SelectItem>
                  <SelectItem value="Administrador">Administrador</SelectItem>
                </SelectContent>
              </Select>
              {!formData.role && (
                <p className="text-xs text-muted-foreground">Seleccione un rol para continuar</p>
              )}
              {editingUser?.role === "Administrador" && editingUser.id === userNegocioResponsableId && (
                <p className="text-xs text-blue-600">
                  <AlertCircle className="w-3 h-3 inline mr-1" />
                  No puedes cambiar el rol del administrador responsable del negocio
                </p>
              )}
            </div>

            {/* Carnet */}
            <div className="grid gap-1">
              <Label htmlFor="carnet">
                Carnet de identidad <span className="text-red-500">*</span>
              </Label>
              <Input
                id="carnet"
                value={formData.carnet}
                onChange={(e) => handleCarnetChange(e.target.value)}
                placeholder="Ej: 8842592CB"
                className={formErrors.carnet ? "border-destructive" : ""}
                disabled={!formData.role}
              />
              {formErrors.carnet && <p className="text-sm text-destructive">{formErrors.carnet}</p>}
              <p className="text-xs text-muted-foreground">
                Mínimo 5 caracteres, máximo 12. Debe contener al menos un número.
              </p>
              {!editingUser && formData.role && (
                <p className="text-xs text-muted-foreground">
                  Al ingresar un carnet existente, se cargarán los datos automáticamente
                </p>
              )}
            </div>

            {/* Nombre y Apellido */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="nombres">
                  Nombre(s) <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="nombres"
                  value={formData.nombres}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      nombres: sanitizeTextInput(e.target.value),
                    }))
                  }
                  placeholder="Ej: Carlos"
                  className={formErrors.nombres ? "border-destructive" : ""}
                />
                {formErrors.nombres && <p className="text-sm text-destructive">{formErrors.nombres}</p>}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="apellidos">
                  Apellido(s) <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="apellidos"
                  value={formData.apellidos}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      apellidos: sanitizeTextInput(e.target.value),
                    }))
                  }
                  placeholder="Ej: Mendoza"
                  className={formErrors.apellidos ? "border-destructive" : ""}
                />
                {formErrors.apellidos && <p className="text-sm text-destructive">{formErrors.apellidos}</p>}
              </div>
            </div>

            {/* Celular */}
            <div className="grid gap-2">
              <Label htmlFor="country">
                Celular <span className="text-red-500">*</span>
              </Label>
              <div className="flex gap-2">
                <Select
                  value={formData.countryCode}
                  onValueChange={(value) => {
                    setFormData((prev) => ({ ...prev, countryCode: value, phoneNumber: "" }));
                    setFormErrors((prev) => ({ ...prev, phoneNumber: "" }));
                  }}
                >
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Seleccionar país" />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    className="max-h-[300px] overflow-y-auto"
                    side="bottom"
                    align="start"
                  >
                    {countries.map((country) => (
                      <SelectItem key={country.code + country.name} value={country.code}>
                        <span className="flex items-center gap-2">
                          <span>{country.flag}</span>
                          <span>{country.name}</span>
                          <span className="text-muted-foreground">({country.code})</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  id="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      phoneNumber: sanitizePhoneInput(e.target.value),
                    }))
                  }
                  placeholder={`Ej: ${"0".repeat(selectedCountry.maxDigits)}`}
                  maxLength={selectedCountry.maxDigits}
                  className={formErrors.phoneNumber ? "border-destructive flex-1" : "flex-1"}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {selectedCountry.name}: {selectedCountry.maxDigits} dígitos
              </p>
              {formErrors.phoneNumber && <p className="text-sm text-destructive">{formErrors.phoneNumber}</p>}
            </div>

            <div className="flex items-center gap-2">
              <div className="h-2 w-2 bg-primary rounded-full"></div>
              <Label className="text-sm font-semibold text-primary">Datos de Acceso al Sistema</Label>
            </div>

            {/* Tiendas - Vendedor (SOLO UNA) */}
            {formData.role === "Vendedor" && tiendas.length > 0 && (
              <div className="grid gap-2">
                <Label>
                  Tienda <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={formData.tiendaId || ""}
                  onValueChange={handleVendedorTiendaSelect}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar tienda">
                      {formData.tiendaId ? getTiendaNombre(formData.tiendaId) : "Seleccionar tienda"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {tiendas.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!editingUser && formData.tiendaId && maxUsersInfo[formData.tiendaId] !== undefined && (
                  <p className="text-xs text-muted-foreground">
                    <AlertCircle className="w-3 h-3 inline mr-1" />
                    Límite de usuarios: {maxUsersInfo[formData.tiendaId]} usuarios
                  </p>
                )}
                {formErrors.tiendaIds && <p className="text-sm text-destructive">{formErrors.tiendaIds}</p>}
                <p className="text-xs text-muted-foreground">El vendedor solo puede trabajar en una tienda</p>
              </div>
            )}

            {/* CORREGIDO: Tiendas - Administrador/Medidor (MÚLTIPLES) */}
            {(formData.role === "Administrador" || formData.role === "Medidor") && tiendas.length > 0 && (
              <div className="grid gap-2">
                <Label>
                  Tiendas <span className="text-red-500">*</span>
                </Label>
                <Select onValueChange={handleMultiTiendaSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar tienda" />
                  </SelectTrigger>
                  <SelectContent>
                    {tiendas.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.nombre} {(formData.tiendaIds || []).includes(t.id) ? " ✓" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                {/* CORREGIDO: Mostrar nombres de tiendas con getTiendaNombre */}
                <div className="flex flex-wrap gap-2 mt-2">
                  {(formData.tiendaIds || []).length > 0 ? (
                    (formData.tiendaIds || []).map((tid) => {
                      const tiendaNombre = getTiendaNombre(tid);
                      return (
                        <Badge key={tid} variant="secondary" className="flex items-center gap-1">
                          {tiendaNombre}
                          <button
                            type="button"
                            className="ml-1 text-muted-foreground hover:text-destructive"
                            onClick={() => removeTienda(tid)}
                          >
                            ×
                          </button>
                        </Badge>
                      );
                    })
                  ) : (
                    <p className="text-xs text-muted-foreground">Seleccione al menos una tienda</p>
                  )}
                </div>
                
                {formData.role === "Medidor" && (
                  <p className="text-xs text-blue-600 mt-1">
                    <AlertCircle className="w-3 h-3 inline mr-1" />
                    El medidor puede trabajar en múltiples tiendas
                  </p>
                )}
                {formData.role === "Administrador" && (
                  <p className="text-xs text-blue-600 mt-1">
                    <AlertCircle className="w-3 h-3 inline mr-1" />
                    El administrador puede gestionar múltiples tiendas
                  </p>
                )}
                {formErrors.tiendaIds && <p className="text-sm text-destructive">{formErrors.tiendaIds}</p>}
              </div>
            )}

            {/* Usuario */}
            <div className="grid gap-2">
              <Label htmlFor="usuario">
                Nombre de Usuario <span className="text-red-500">*</span>
              </Label>
              <Input
                id="usuario"
                value={formData.usuario}
                onChange={(e) => handleUsernameChange(e.target.value)}
                placeholder="Ej: carlos.mendoza"
                className={formErrors.usuario ? "border-destructive" : ""}
              />
              {formErrors.usuario && <p className="text-sm text-destructive">{formErrors.usuario}</p>}
            </div>

            {/* Contraseña */}
            {!editingUser && (
              <div className="grid gap-2">
                <Label htmlFor="contraseña">
                  Contraseña <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="contraseña"
                  type="password"
                  value={formData.contraseña}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      contraseña: e.target.value,
                    }))
                  }
                  placeholder="Contraseña de acceso"
                  className={formErrors.contraseña ? "border-destructive" : ""}
                />
                {formErrors.contraseña && <p className="text-sm text-destructive">{formErrors.contraseña}</p>}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="destructive"
              onClick={() => {
                handleClose();
                showToast(
                  editingUser ? "Actualización de usuario cancelada" : "Registro de usuario cancelado",
                  "cancel"
                );
              }}
            >
              Cancelar
            </Button>
            <Button variant="outline" onClick={handleSave} disabled={isSubmitting || !formData.role}>
              {isSubmitting ? "Guardando..." : editingUser ? "Actualizar" : "Registrar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Dialog */}
      <AlertDialog open={isConfirmDialogOpen} onOpenChange={setIsConfirmDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar registro</AlertDialogTitle>
            <AlertDialogDescription>
              {editingUser 
                ? "¿Estás seguro que deseas actualizar este usuario?" 
                : "¿Estás seguro que deseas registrar este nuevo usuario?"}
              <br />
              <br />
              <div className="bg-gray-50 p-3 rounded-md text-sm text-gray-700">
                <div><strong>Rol:</strong> {formData.role}</div>
                <div><strong>Nombre:</strong> {formData.nombres} {formData.apellidos}</div>
                <div><strong>Usuario:</strong> {formData.usuario}</div>
                {formData.role === "Vendedor" && formData.tiendaId && (
                  <div><strong>Tienda:</strong> {tiendas.find(t => t.id === formData.tiendaId)?.nombre || formData.tiendaId}</div>
                )}
                {(formData.role === "Administrador" || formData.role === "Medidor") && formData.tiendaIds && formData.tiendaIds.length > 0 && (
                  <div><strong>Tiendas:</strong> {formData.tiendaIds.map(id => tiendas.find(t => t.id === id)?.nombre || id).join(", ")}</div>
                )}
                {formData.role === "Medidor" && (
                  <div className="text-blue-600 mt-2">ℹ️ El medidor puede trabajar en múltiples tiendas</div>
                )}
                {formData.role === "Administrador" && (
                  <div className="text-blue-600 mt-2">ℹ️ El administrador puede gestionar múltiples tiendas</div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmSave} className="bg-primary text-primary-foreground hover:bg-primary/90">
              {editingUser ? "Actualizar" : "Registrar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}