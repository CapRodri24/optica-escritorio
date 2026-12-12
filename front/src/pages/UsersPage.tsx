// src/pages/UsersPage.tsx
import {
  Users,
  Plus,
  Edit,
  Trash2,
  Shield,
  ShieldCheck,
  ArrowUpDown,
  CheckCircle2,
  XCircle,
  Lock,
  Unlock,
  AlertCircle,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useAuth, Permission, DEFAULT_PERMISSIONS_BY_ROLE, User } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import { FormularioUser } from "./FormularioUser";
import { getUsers as apiGetUsers, getMaxUsersForStore as apiGetMaxUsersForStore, getNegocioResponsable, deleteUserFromStore as apiDeleteUserFromStore } from "@/api/UsuariosApi";

// Definir todas las vistas disponibles para asignar permisos
const ALL_PERMISSIONS: { id: Permission; label: string; defaultRoles: string[] }[] = [
  { id: "dashboard", label: "Dashboard", defaultRoles: ["Spider Admin", "Administrador", "Vendedor"] },
  { id: "ventas", label: "Nueva Venta", defaultRoles: ["Spider Admin", "Administrador", "Vendedor"] },
  { id: "medidas", label: "Tomar Medidas", defaultRoles: ["Spider Admin", "Medidor"] },
  { id: "entregas", label: "Entregas Pendientes", defaultRoles: ["Spider Admin", "Administrador", "Vendedor"] },
  { id: "pagos", label: "Pagos Pendientes", defaultRoles: ["Spider Admin", "Administrador", "Vendedor"] },
  { id: "clientes", label: "Clientes", defaultRoles: ["Spider Admin", "Administrador", "Vendedor"] },
  { id: "historial", label: "Historial Ventas", defaultRoles: ["Spider Admin", "Administrador", "Vendedor"] },
  { id: "caja", label: "Caja", defaultRoles: ["Spider Admin", "Administrador", "Vendedor"] },
  { id: "materiales", label: "Producto", defaultRoles: ["Spider Admin", "Administrador", "Vendedor"] },
  { id: "organicos", label: "Orgánicos", defaultRoles: ["Spider Admin", "Administrador"] },
  { id: "usuarios", label: "Usuarios", defaultRoles: ["Spider Admin", "Administrador"] },
  { id: "reportes", label: "Reportes", defaultRoles: ["Spider Admin", "Administrador"] },
  { id: "configuracion", label: "Configuración", defaultRoles: ["Spider Admin", "Administrador"] },
];

// Normaliza un id: devuelve null si es inválido
const normalizeId = (value: any): string | null => {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (str === "" || str === "undefined" || str === "null" || str === "0") return null;
  return str;
};

function UsuariosPage() {
  const {
    user: currentUser,
    deleteUser,
    toggleUserStatus,
    getUserStats,
    updateUserPermissions,
  } = useAuth();
  const { selectedTienda, tiendas, negocioId } = useStore();

  const userTiendas = useMemo(() => {
    if (tiendas && tiendas.length > 0) {
      return tiendas;
    }

    try {
      const userData = localStorage.getItem("opticavision_user");
      if (userData) {
        const parsed = JSON.parse(userData);
        if (parsed.stores && parsed.stores.length > 0) {
          return parsed.stores
            .map((s: any) => {
              const id = normalizeId(s.id_tienda ?? s.id);
              if (!id) return null;
              return {
                id,
                nombre: s.nombre_tienda || s.nombre || "Sin nombre",
                negocioId: normalizeId(s.id_negocio) ?? undefined,
              };
            })
            .filter(Boolean);
        }
        if (parsed.tiendaIds && parsed.tiendaIds.length > 0) {
          return parsed.tiendaIds
            .map((id: string) => normalizeId(id))
            .filter((id: string | null): id is string => !!id)
            .map((id: string) => ({
              id,
              nombre: `Tienda ${id}`,
              negocioId: undefined,
            }));
        }
        if (parsed.tiendaId) {
          const id = normalizeId(parsed.tiendaId);
          if (id) {
            return [
              {
                id,
                nombre: parsed.tiendaNombre || "Tienda",
                negocioId: normalizeId(parsed.negocioId) ?? undefined,
              },
            ];
          }
        }
      }
      return [];
    } catch (e) {
      console.error("Error obteniendo tiendas del usuario:", e);
      return [];
    }
  }, [tiendas]);

  const isAdminMultiTienda = currentUser?.role === "Administrador" && userTiendas.length > 1;
  const isMedidor = currentUser?.role === "Medidor";
  const TIENDAS = userTiendas;

  const [users, setUsers] = useState<User[]>([]);
  const [sortConfig, setSortConfig] = useState<{ direction: "asc" | "desc" }>({ direction: "asc" });
  const [toast, setToast] = useState<{
    show: boolean;
    message: string;
    type: "success" | "error" | "cancel" | "warning";
  }>({
    show: false,
    message: "",
    type: "success",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [storeUserCounts, setStoreUserCounts] = useState<Record<string, { activos: number; total: number; limite: number }>>({});
  const [negocioResponsableId, setNegocioResponsableId] = useState<string | null>(null);

  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState<boolean>(false);
  const [isPermissionsDialogOpen, setIsPermissionsDialogOpen] = useState<boolean>(false);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState<boolean>(false);
  const [userToDelete, setUserToDelete] = useState<any>(null);
  const [userToEditPermissions, setUserToEditPermissions] = useState<any>(null);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [pendingPermissions, setPendingPermissions] = useState<{
    granted: Permission[];
    revoked: Permission[];
  } | null>(null);

  const [permissionsState, setPermissionsState] = useState<{
    granted: Permission[];
    revoked: Permission[];
  }>({ granted: [], revoked: [] });

  const [userStats, setUserStats] = useState<{
    total: number;
    activos: number;
    inactivos: number;
    porRol: Record<string, number>;
  }>({
    total: 0,
    activos: 0,
    inactivos: 0,
    porRol: {
      "Spider Admin": 0,
      Administrador: 0,
      Vendedor: 0,
      Medidor: 0,
    },
  });

  const showToast = useCallback(
    (message: string, type: "success" | "error" | "cancel" | "warning") => {
      setToast({ show: true, message, type });
      setTimeout(
        () => setToast({ show: false, message: "", type: "success" }),
        3000
      );
    },
    []
  );

  // negocioId efectivo: si el del contexto es null, intentar deducirlo de las tiendas
  const effectiveNegocioId = useMemo(() => {
    const fromContext = normalizeId(negocioId);
    if (fromContext) return fromContext;
    for (const t of userTiendas) {
      const n = normalizeId(t.negocioId);
      if (n) return n;
    }
    return null;
  }, [negocioId, userTiendas]);

  // Obtener el responsable del negocio
  useEffect(() => {
    const loadNegocioResponsable = async () => {
      if (effectiveNegocioId) {
        try {
          const responsableId = await getNegocioResponsable(effectiveNegocioId);
          setNegocioResponsableId(responsableId);
        } catch (error) {
          console.error("Error loading negocio responsable:", error);
        }
      } else {
        setNegocioResponsableId(null);
      }
    };
    loadNegocioResponsable();
  }, [effectiveNegocioId]);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      let usersData: User[] = [];

      // Tienda seleccionada válida (no "todas", no vacía)
      const selectedTiendaValida =
        selectedTienda && selectedTienda !== "todas"
          ? normalizeId(selectedTienda)
          : null;

      // Fallback: si no hay tienda seleccionada, usar la primera tienda del usuario
      const fallbackTiendaId =
        normalizeId(currentUser?.tiendaId) ??
        (userTiendas.length > 0 ? userTiendas[0].id : null);

      const isAllStores = !selectedTienda || selectedTienda === "todas";

      if (isMedidor) {
        // Medidor: filtra por negocio (ve todas las tiendas del negocio)
        usersData = await apiGetUsers(undefined, effectiveNegocioId ?? undefined);
      } else if (isAdminMultiTienda) {
        // Admin multi-tienda:
        //  - Si está en "todas" → filtra por negocio
        //  - Si está en una tienda específica → filtra por tienda
        if (isAllStores) {
          usersData = await apiGetUsers(undefined, effectiveNegocioId ?? undefined);
        } else {
          usersData = await apiGetUsers(selectedTiendaValida ?? undefined, effectiveNegocioId ?? undefined);
        }
      } else {
        // Vendedor / Admin con una sola tienda / cualquier caso restante:
        // filtrar SIEMPRE por la tienda seleccionada (o fallback).
        const filterTiendaId = selectedTiendaValida ?? fallbackTiendaId ?? undefined;
        usersData = await apiGetUsers(filterTiendaId, effectiveNegocioId ?? undefined);
      }

      setUsers(
        [...usersData].sort((a, b) => (a.name || "").localeCompare(b.name || ""))
      );

      const counts: Record<string, { activos: number; total: number; limite: number }> = {};

      TIENDAS.forEach(t => {
        counts[t.id] = { activos: 0, total: 0, limite: 1 };
      });

      usersData.forEach(u => {
        const tiendasIds = u.tiendaIds || [u.tiendaId].filter(Boolean);
        tiendasIds.forEach(tid => {
          if (tid && counts[tid]) {
            counts[tid].total++;
            if (u.status === "active") {
              counts[tid].activos++;
            }
          }
        });
      });

      for (const tid of Object.keys(counts)) {
        try {
          const maxUsers = await apiGetMaxUsersForStore(tid);
          counts[tid].limite = maxUsers || 1;
        } catch {
          counts[tid].limite = 1;
        }
      }

      setStoreUserCounts(counts);

      try {
        const stats = await getUserStats();
        setUserStats(stats);
      } catch (statsError) {
        console.error("Error loading stats:", statsError);
      }
    } catch (error) {
      console.error("Error loading users:", error);
      showToast("No se pudieron cargar los usuarios", "error");
    } finally {
      setIsLoading(false);
    }
  }, [
    getUserStats,
    showToast,
    selectedTienda,
    isMedidor,
    isAdminMultiTienda,
    currentUser?.tiendaId,
    effectiveNegocioId,
    TIENDAS,
    userTiendas,
  ]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Verificar si un usuario es visible según la tienda seleccionada
  const isUserVisible = useCallback((user: User): boolean => {
    // Administradores y Spider Admin siempre son visibles
    if (user.role === "Administrador" || user.role === "Spider Admin") {
      return true;
    }

    // Medidor ve todos los usuarios del negocio
    if (isMedidor) {
      return true;
    }

    const isAllStores = !selectedTienda || selectedTienda === "todas";

    // Si está en "Todas" (solo aplica a admin multi-tienda) → mostrar todos
    if (isAllStores) {
      return true;
    }

    // Si solo hay una tienda, el backend ya filtró por esa tienda → no descartar
    if (TIENDAS.length === 1) {
      return true;
    }

    // Si tiene tiendaIds, verificar si incluye la tienda seleccionada
    if (user.tiendaIds && user.tiendaIds.length > 0) {
      return user.tiendaIds.includes(selectedTienda);
    }

    // Fallback a tiendaId única
    return user.tiendaId === selectedTienda;
  }, [isMedidor, selectedTienda, TIENDAS.length]);

  // Filtrar usuarios visibles según la tienda seleccionada
  const visibleUsers = useMemo(() => {
    return users.filter(u => isUserVisible(u));
  }, [users, isUserVisible]);

  // Calcular estadísticas SOLO de los usuarios visibles (filtrados por tienda)
  const filteredStats = useMemo(() => {
    const total = visibleUsers.length;
    const activos = visibleUsers.filter(u => u.status === "active").length;
    const inactivos = visibleUsers.filter(u => u.status === "inactive").length;

    const porRol: Record<string, number> = {
      "Spider Admin": 0,
      Administrador: 0,
      Vendedor: 0,
      Medidor: 0,
    };

    visibleUsers.forEach(u => {
      if (porRol[u.role] !== undefined) {
        porRol[u.role]++;
      }
    });

    return { total, activos, inactivos, porRol };
  }, [visibleUsers]);

  // Calcular espacio disponible SOLO para la tienda seleccionada
  const storeStats = useMemo(() => {
    const isAllStores = !selectedTienda || selectedTienda === "todas";

    if (isAllStores) {
      let totalActivos = 0;
      let totalCapacidad = 0;
      let totalDisponibles = 0;

      Object.values(storeUserCounts).forEach(s => {
        totalActivos += s.activos;
        totalCapacidad += s.limite;
      });
      totalDisponibles = totalCapacidad - totalActivos;

      return { totalActivos, totalCapacidad, totalDisponibles };
    } else {
      const storeData = storeUserCounts[selectedTienda];
      if (storeData) {
        const disponibles = storeData.limite - storeData.activos;
        return {
          totalActivos: storeData.activos,
          totalCapacidad: storeData.limite,
          totalDisponibles: disponibles > 0 ? disponibles : 0,
        };
      }
      return { totalActivos: 0, totalCapacidad: 0, totalDisponibles: 0 };
    }
  }, [selectedTienda, storeUserCounts]);

  const handleSort = useCallback(() => {
    const newDirection = sortConfig.direction === "asc" ? "desc" : "asc";
    setSortConfig({ direction: newDirection });
    setUsers(prev => {
      return [...prev].sort((a, b) => {
        const nameA = (a.name || "").toLowerCase();
        const nameB = (b.name || "").toLowerCase();
        return newDirection === "asc"
          ? nameA.localeCompare(nameB)
          : nameB.localeCompare(nameA);
      });
    });
  }, [sortConfig.direction]);

  const handleEdit = useCallback((user: any) => {
    setEditingUser(user);
    setIsDialogOpen(true);
  }, []);

  const handleDelete = useCallback(
    (user: any) => {
      if (user.role === "Spider Admin") {
        showToast("No se puede eliminar a un Spider Admin", "error");
        return;
      }

      if (user.role === "Administrador" && user.id === negocioResponsableId) {
        showToast("No se puede eliminar al administrador responsable del negocio", "error");
        return;
      }

      if (user.role === "Administrador") {
        setUserToDelete(user);
        setIsDeleteDialogOpen(true);
        return;
      }

      if (user.role === "Medidor") {
        setUserToDelete(user);
        setIsDeleteDialogOpen(true);
        return;
      }

      if (user.role === "Vendedor") {
        setUserToDelete(user);
        setIsDeleteDialogOpen(true);
        return;
      }

      showToast("No se puede eliminar este usuario", "error");
    },
    [showToast, negocioResponsableId]
  );

  const confirmDelete = useCallback(async () => {
    try {
      if (userToDelete) {
        if (userToDelete.role === "Medidor") {
          const tiendasDelNegocio = TIENDAS.map(t => t.id);
          const tiendasAEliminar = (userToDelete.tiendaIds || []).filter((id: string) =>
            tiendasDelNegocio.includes(id)
          );

          for (const tid of tiendasAEliminar) {
            await apiDeleteUserFromStore(userToDelete.id, tid);
          }

          showToast("Medidor eliminado de las tiendas del negocio", "success");
        } else {
          await deleteUser(userToDelete.id);
          showToast("Usuario eliminado con éxito", "success");
        }
        await loadUsers();
      }
    } catch (error: any) {
      showToast(error.message || "Error al eliminar usuario", "error");
    } finally {
      setIsDeleteDialogOpen(false);
      setUserToDelete(null);
    }
  }, [userToDelete, deleteUser, loadUsers, showToast, TIENDAS]);

  const toggleActive = useCallback(
    async (id: string) => {
      const user = users.find(u => u.id === id);

      if (!user) {
        showToast("Usuario no encontrado", "error");
        return;
      }

      if (user.role === "Spider Admin") {
        showToast("No se puede cambiar el estado de un Spider Admin", "error");
        return;
      }

      if (user.role === "Administrador" && user.id === negocioResponsableId) {
        showToast("No se puede cambiar el estado del administrador responsable del negocio", "error");
        return;
      }

      if (user.role === "Medidor") {
        showToast("No se puede cambiar el estado de un medidor", "error");
        return;
      }

      const currentStatus = user.status;
      const newStatus = currentStatus === "active" ? "inactive" : "active";

      setUsers(prevUsers =>
        prevUsers.map(u => (u.id === id ? { ...u, status: newStatus } : u))
      );

      try {
        await toggleUserStatus(id);

        try {
          const stats = await getUserStats();
          setUserStats(stats);
        } catch (statsError) {
          console.error("Error updating stats:", statsError);
        }

        showToast(
          `Estado del trabajador ${newStatus === "active" ? "activado" : "desactivado"}`,
          newStatus === "active" ? "success" : "error"
        );
      } catch (error: any) {
        setUsers(prevUsers =>
          prevUsers.map(u => (u.id === id ? { ...u, status: currentStatus } : u))
        );
        showToast(error.message || "No se pudo actualizar el estado", "error");
      }
    },
    [users, toggleUserStatus, getUserStats, showToast, negocioResponsableId]
  );

  const handleOpenPermissions = useCallback(
    (user: any) => {
      if (user.role === "Spider Admin") {
        showToast("Los Spider Admin tienen todos los permisos y no se pueden modificar", "error");
        return;
      }

      if (user.role === "Medidor") {
        showToast("Los medidores tienen permisos fijos (solo medidas) y no se pueden modificar", "error");
        return;
      }

      setUserToEditPermissions(user);
      const granted =
        user.grantedPermissions?.length > 0
          ? user.grantedPermissions
          : DEFAULT_PERMISSIONS_BY_ROLE[user.role] || [];
      const revoked = user.revokedPermissions || [];
      setPermissionsState({ granted, revoked });
      setIsPermissionsDialogOpen(true);
    },
    [showToast]
  );

  const handleConfirmPermissions = useCallback(() => {
    setPendingPermissions({
      granted: permissionsState.granted,
      revoked: permissionsState.revoked,
    });
    setIsConfirmDialogOpen(true);
  }, [permissionsState]);

  const handleSavePermissions = useCallback(async () => {
    if (!userToEditPermissions || !pendingPermissions) return;

    try {
      await updateUserPermissions(
        userToEditPermissions.id,
        pendingPermissions.granted,
        pendingPermissions.revoked
      );
      await loadUsers();
      showToast("Permisos actualizados con éxito", "success");
      setIsConfirmDialogOpen(false);
      setIsPermissionsDialogOpen(false);
      setUserToEditPermissions(null);
      setPendingPermissions(null);
    } catch (error: any) {
      showToast(error.message || "No se pudieron actualizar los permisos", "error");
    }
  }, [userToEditPermissions, pendingPermissions, loadUsers, showToast, updateUserPermissions]);

  const isDefaultForRole = useCallback(
    (permission: Permission, role: string) => {
      const perm = ALL_PERMISSIONS.find(p => p.id === permission);
      if (!perm) return false;
      return perm.defaultRoles.includes(role);
    },
    []
  );

  const togglePermission = useCallback((permission: Permission) => {
    setPermissionsState(prev => {
      const isGranted = prev.granted.includes(permission);
      const isRevoked = prev.revoked.includes(permission);

      let newGranted = [...prev.granted];
      let newRevoked = [...prev.revoked];

      if (isGranted) {
        newGranted = newGranted.filter(p => p !== permission);
        newRevoked.push(permission);
      } else if (isRevoked) {
        newRevoked = newRevoked.filter(p => p !== permission);
        newGranted.push(permission);
      } else {
        newGranted.push(permission);
      }

      return { granted: newGranted, revoked: newRevoked };
    });
  }, []);

  const resetPermissionsToDefault = useCallback(() => {
    if (!userToEditPermissions) return;
    const defaultPerms = DEFAULT_PERMISSIONS_BY_ROLE[userToEditPermissions.role] || [];
    setPermissionsState({
      granted: defaultPerms,
      revoked: [],
    });
  }, [userToEditPermissions]);

  const getFinalPermissions = useCallback(() => {
    if (!userToEditPermissions) return [];
    const defaults = DEFAULT_PERMISSIONS_BY_ROLE[userToEditPermissions.role] || [];

    let final = [...defaults];
    permissionsState.granted.forEach((p: Permission) => {
      if (!final.includes(p)) final.push(p);
    });
    final = final.filter((p: Permission) => !permissionsState.revoked.includes(p));
    return final;
  }, [userToEditPermissions, permissionsState]);

  const getPermissionStatus = useCallback(
    (permission: Permission) => {
      const isGranted = permissionsState.granted.includes(permission);
      const isRevoked = permissionsState.revoked.includes(permission);
      const isDefault = isDefaultForRole(permission, userToEditPermissions?.role || "");

      if (isRevoked) {
        return {
          label: "Revocado",
          color: "bg-red-100 text-red-700 border-red-200",
          icon: Lock,
          showBadge: true,
        };
      }
      if (isDefault) {
        return {
          label: "Por defecto",
          color: "bg-blue-100 text-blue-700 border-blue-200",
          icon: ShieldCheck,
          showBadge: true,
        };
      }
      if (isGranted) {
        return {
          label: "Concedido",
          color: "bg-green-100 text-green-700 border-green-200",
          icon: Unlock,
          showBadge: true,
        };
      }
      return { label: "", color: "", icon: Shield, showBadge: false };
    },
    [permissionsState, userToEditPermissions, isDefaultForRole]
  );

  const getButtonText = useCallback(
    (permission: Permission) => {
      const isGranted = permissionsState.granted.includes(permission);
      const isRevoked = permissionsState.revoked.includes(permission);
      const isDefault = isDefaultForRole(permission, userToEditPermissions?.role || "");

      if (!isRevoked && (isDefault || isGranted)) return "Quitar";
      return "Conceder";
    },
    [permissionsState, userToEditPermissions, isDefaultForRole]
  );

  const getButtonColor = useCallback(
    (permission: Permission) => {
      const isGranted = permissionsState.granted.includes(permission);
      const isRevoked = permissionsState.revoked.includes(permission);
      const isDefault = isDefaultForRole(permission, userToEditPermissions?.role || "");

      if (!isRevoked && (isDefault || isGranted)) return "bg-red-500 hover:bg-red-600";
      return "bg-green-500 hover:bg-green-600";
    },
    [permissionsState, userToEditPermissions, isDefaultForRole]
  );

  const getRoleDisplayName = useCallback((role: string) => {
    const roleMap: Record<string, string> = {
      "Spider Admin": "Spider Admin",
      Administrador: "Administrador",
      Vendedor: "Vendedor",
      Medidor: "Medidor",
    };
    return roleMap[role] || role;
  }, []);

  const canManageUser = useCallback(
    (user: any) => {
      const isCurrentUser = user.id === currentUser?.id;
      const isResponsable = user.role === "Administrador" && user.id === negocioResponsableId;
      const currentUserIsResponsable = currentUser?.id === negocioResponsableId;

      if (user.role === "Spider Admin") {
        return { edit: false, delete: false, status: false, permissions: false };
      }

      if (user.role === "Medidor") {
        return { edit: false, delete: true, status: false, permissions: false };
      }

      if (isResponsable) {
        if (isCurrentUser) {
          return { edit: true, delete: false, status: false, permissions: true };
        }
        return { edit: false, delete: false, status: false, permissions: false };
      }

      if (currentUserIsResponsable && user.role === "Administrador" && !isResponsable) {
        return { edit: true, delete: true, status: true, permissions: true };
      }

      if (currentUser?.role === "Administrador" && user.role === "Administrador" && !isResponsable) {
        return { edit: true, delete: true, status: true, permissions: true };
      }

      if (currentUser?.role === "Administrador" && isCurrentUser && !isResponsable) {
        return { edit: true, delete: false, status: false, permissions: true };
      }

      if (user.role === "Vendedor") {
        return { edit: true, delete: true, status: true, permissions: true };
      }

      return { edit: false, delete: false, status: false, permissions: false };
    },
    [negocioResponsableId, currentUser?.id, currentUser?.role]
  );

  const hasCustomPermissions = useCallback((user: any) => {
    if (!user) return false;
    const hasGranted = user.grantedPermissions && user.grantedPermissions.length > 0;
    const hasRevoked = user.revokedPermissions && user.revokedPermissions.length > 0;
    return hasGranted || hasRevoked;
  }, []);

  const getTiendasDisplay = useCallback(
    (user: User): string => {
      if (user.tiendaIds && user.tiendaIds.length > 0) {
        if (user.role === "Medidor" && effectiveNegocioId) {
          const tiendasDelNegocio = user.tiendaIds
            .map((id: string) => {
              const tienda = TIENDAS.find(t => t.id === id);
              return tienda?.nombre || null;
            })
            .filter(Boolean);

          if (tiendasDelNegocio.length > 0) {
            return tiendasDelNegocio.join(", ");
          }
          return "Sin asignar en este negocio";
        }

        const tiendasNombres = user.tiendaIds
          .map((id: string) => {
            const tienda = TIENDAS.find(t => t.id === id);
            return tienda?.nombre || null;
          })
          .filter(Boolean);

        if (tiendasNombres.length > 0) {
          return tiendasNombres.join(", ");
        }
      }

      return user.tiendaNombre || "Sin asignar";
    },
    [TIENDAS, effectiveNegocioId]
  );

  useEffect(() => {
    const anyDialogOpen =
      isDialogOpen ||
      isDeleteDialogOpen ||
      isPermissionsDialogOpen ||
      isConfirmDialogOpen;

    const handlePopState = (event: PopStateEvent) => {
      if (anyDialogOpen) {
        event.preventDefault();
        setIsDialogOpen(false);
        setIsDeleteDialogOpen(false);
        setIsPermissionsDialogOpen(false);
        setIsConfirmDialogOpen(false);
        setUserToDelete(null);
        setUserToEditPermissions(null);
        setPendingPermissions(null);
        setEditingUser(null);
        window.history.pushState(null, "", window.location.pathname);
        showToast("Operación cancelada", "error");
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.history.pushState(null, "", window.location.pathname);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [
    isDialogOpen,
    isDeleteDialogOpen,
    isPermissionsDialogOpen,
    isConfirmDialogOpen,
    showToast,
  ]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {toast.show && (
        <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top-2">
          <div
            className={`rounded-lg shadow-lg p-4 flex items-center gap-3 ${
              toast.type === "success"
                ? "bg-green-500"
                : toast.type === "cancel"
                ? "bg-stone-200 text-stone-800"
                : toast.type === "warning"
                ? "bg-yellow-500"
                : "bg-red-500"
            } text-white`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : toast.type === "cancel" ? (
              <XCircle className="h-5 w-5 text-stone-600" />
            ) : toast.type === "warning" ? (
              <AlertCircle className="h-5 w-5" />
            ) : (
              <XCircle className="h-5 w-5" />
            )}
            <p className={toast.type === "cancel" ? "text-stone-800" : "text-white"}>
              {toast.message}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Usuarios</h1>
          <p className="text-muted-foreground text-sm md:text-base">
            Gestión de usuarios ({filteredStats.activos} activos)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 text-primary text-xs font-medium">
            <Users className="w-4 h-4" />
            <span>{filteredStats.activos} activos</span>
          </div>
          <Button
            variant="default"
            className="shrink-0 bg-green-500 hover:bg-green-600"
            onClick={() => {
              setEditingUser(null);
              setIsDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4 mr-2" />
            Nuevo Usuario
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:gap-4 grid-cols-1 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Users className="h-5 w-5 md:h-6 md:w-6 text-primary" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Total Usuarios</p>
                <p className="text-lg md:text-2xl font-bold">{filteredStats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5 md:h-6 md:w-6 text-green-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Usuarios Activos</p>
                <p className="text-lg md:text-2xl font-bold">{filteredStats.activos}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-gray-500/10 flex items-center justify-center shrink-0">
                <Shield className="h-5 w-5 md:h-6 md:w-6 text-gray-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Inactivos</p>
                <p className="text-lg md:text-2xl font-bold">{filteredStats.inactivos}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 md:pt-6">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                <Store className="h-5 w-5 md:h-6 md:w-6 text-blue-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Espacio Disponible</p>
                <p className="text-lg md:text-2xl font-bold">{storeStats.totalDisponibles}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <FormularioUser
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        editingUser={editingUser}
        onSuccess={loadUsers}
        onCancel={() => {
          setEditingUser(null);
          showToast(
            editingUser ? "Actualización de usuario cancelada" : "Registro de usuario cancelado",
            "cancel"
          );
        }}
        tiendas={TIENDAS}
        isAdminMultiTienda={isAdminMultiTienda}
        currentUserTiendaId={currentUser?.tiendaId}
        showToast={showToast}
        userNegocioId={effectiveNegocioId}
        userNegocioResponsableId={negocioResponsableId}
      />

      {/* Mobile Cards */}
      <div className="grid gap-3 md:hidden">
        {visibleUsers.map(u => {
          const isMedidorUser = u.role === "Medidor";
          const isAdminUser = u.role === "Administrador" || u.role === "Spider Admin";
          const isResponsable = u.role === "Administrador" && u.id === negocioResponsableId;
          const isCurrentUser = u.id === currentUser?.id;
          const canManage = canManageUser(u);
          const isActive = u.status === "active";

          return (
            <Card key={u.id}>
              <CardContent className="pt-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">
                          {u.name} {u.lastname || ""}
                          {isCurrentUser && " (Tú)"}
                        </p>
                        {isResponsable && (
                          <Badge variant="outline" className="text-xs bg-blue-100 text-blue-700 border-blue-200">
                            Responsable
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{u.username}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {isMedidorUser ? "Medidor en: " : "Sucursal: "}
                        {getTiendasDisplay(u)}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={isActive}
                    onCheckedChange={() => toggleActive(u.id)}
                    disabled={!canManage.status || isCurrentUser || isResponsable}
                    className={isActive ? "bg-green-500" : "bg-gray-400"}
                  />
                </div>
                <div className="flex justify-between items-center mt-3">
                  <Badge variant={isAdminUser ? "default" : "secondary"}>
                    {getRoleDisplayName(u.role)}
                    {isResponsable && " (Responsable)"}
                  </Badge>
                  <div className="flex gap-1">
                    <Button
                      onClick={() => handleEdit(u)}
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={!canManage.edit}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={!canManage.delete}
                      onClick={() => handleDelete(u)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => handleOpenPermissions(u)}
                      disabled={!canManage.permissions}
                      title={
                        isMedidorUser
                          ? "Los medidores tienen permisos fijos"
                          : isResponsable && !isCurrentUser
                          ? "El responsable tiene permisos fijos"
                          : "Gestionar permisos"
                      }
                    >
                      <Lock className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">Celular: {u.phoneNumber}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block">
        <CardHeader>
          <CardTitle>Lista de Usuarios</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th
                    className="text-left py-3 px-2 font-medium text-sm cursor-pointer hover:text-primary"
                    onClick={handleSort}
                  >
                    <div className="flex items-center gap-1">
                      Usuario
                      <ArrowUpDown className="h-4 w-4" />
                    </div>
                  </th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Rol</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Sucursal</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Estado</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Celular</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Permisos</th>
                  <th className="text-right py-3 px-2 font-medium text-sm">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map(u => {
                  const isAdminUser = u.role === "Administrador" || u.role === "Spider Admin";
                  const isMedidorUser = u.role === "Medidor";
                  const isResponsable = u.role === "Administrador" && u.id === negocioResponsableId;
                  const isCurrentUser = u.id === currentUser?.id;
                  const canManage = canManageUser(u);
                  const hasCustomPerms = hasCustomPermissions(u);
                  const isActive = u.status === "active";

                  const permLabel = isMedidorUser
                    ? "Fijos (Medidas)"
                    : isResponsable || isAdminUser
                    ? "Todos"
                    : hasCustomPerms
                    ? "Personalizado"
                    : "Por defecto";

                  const permBadgeColor = isMedidorUser
                    ? "bg-purple-500/20 text-purple-700 border-purple-200"
                    : isResponsable || isAdminUser
                    ? "bg-primary/20 text-primary"
                    : hasCustomPerms
                    ? "bg-yellow-500/20 text-yellow-700 border-yellow-200"
                    : "bg-blue-500/20 text-blue-700 border-blue-200";

                  const tiendasDisplay = getTiendasDisplay(u);

                  return (
                    <tr key={u.id} className="border-b last:border-0">
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium">
                                {u.name} {u.lastname || ""}
                                {isCurrentUser && " (Tú)"}
                              </p>
                              {isResponsable && (
                                <Badge variant="outline" className="text-xs bg-blue-100 text-blue-700 border-blue-200">
                                  Responsable
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground">{u.username}</p>
                            <p className="text-xs text-muted-foreground">{u.carnet}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <Badge variant={isAdminUser ? "default" : "secondary"}>
                          {getRoleDisplayName(u.role)}
                          {isResponsable && " (Responsable)"}
                        </Badge>
                      </td>
                      <td className="py-3 px-2">
                        <div className="text-sm">
                          <p>{tiendasDisplay}</p>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <Switch
                          checked={isActive}
                          onCheckedChange={() => toggleActive(u.id)}
                          disabled={!canManage.status || isCurrentUser || isResponsable}
                          className={isActive ? "bg-green-500" : "bg-gray-400"}
                        />
                      </td>
                      <td className="py-3 px-2 text-sm text-muted-foreground">
                        {u.phoneNumber}
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-1">
                          <Badge variant="outline" className={`text-xs ${permBadgeColor}`}>
                            {permLabel}
                          </Badge>
                          {!isAdminUser && !isMedidorUser && (
                            <span className="text-xs text-muted-foreground">
                              ({DEFAULT_PERMISSIONS_BY_ROLE[u.role]?.length || 0} vistas)
                            </span>
                          )}
                          {isMedidorUser && (
                            <span className="text-xs text-muted-foreground">
                              (Solo Tomar Medidas)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            onClick={() => handleOpenPermissions(u)}
                            variant="ghost"
                            size="icon"
                            disabled={
                              !canManage.permissions ||
                              (isResponsable && !isCurrentUser) ||
                              u.role === "Spider Admin" ||
                              u.role === "Medidor"
                            }
                            title={
                              u.role === "Spider Admin"
                                ? "Spider Admin tiene todos los permisos"
                                : u.role === "Medidor"
                                ? "Los medidores tienen permisos fijos"
                                : isResponsable && !isCurrentUser
                                ? "El administrador responsable tiene permisos fijos"
                                : "Gestionar permisos"
                            }
                          >
                            <Lock className="h-4 w-4" />
                          </Button>
                          <Button
                            onClick={() => handleEdit(u)}
                            variant="ghost"
                            size="icon"
                            disabled={!canManage.edit}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(u)}
                            disabled={!canManage.delete}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Delete Dialog */}
      <Dialog
        open={isDeleteDialogOpen}
        onOpenChange={open => {
          setIsDeleteDialogOpen(open);
          if (!open) setUserToDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {userToDelete?.role === "Medidor"
                ? "Eliminar Medidor"
                : userToDelete?.role === "Administrador"
                ? "Eliminar Administrador"
                : "Eliminar Usuario"}
            </DialogTitle>
            <DialogDescription>
              {userToDelete?.role === "Medidor" ? (
                <>
                  ¿Está seguro de eliminar al medidor{" "}
                  <strong>
                    {userToDelete?.name} {userToDelete?.lastname || ""}
                  </strong>
                  ?
                  <br />
                  <br />
                  <span className="text-yellow-600">
                    ⚠️ Esta acción eliminará al medidor de TODAS las tiendas de este negocio.
                  </span>
                  <br />
                  <span className="text-sm text-muted-foreground">
                    Tiendas afectadas:{" "}
                    {(userToDelete?.tiendaIds || []).filter(id => TIENDAS.some(t => t.id === id))
                      .length > 0
                      ? (userToDelete?.tiendaIds || [])
                          .filter(id => TIENDAS.some(t => t.id === id))
                          .map(id => TIENDAS.find(t => t.id === id)?.nombre || id)
                          .join(", ")
                      : "Ninguna tienda de este negocio"}
                  </span>
                </>
              ) : userToDelete?.role === "Administrador" ? (
                <>
                  ¿Está seguro de eliminar al administrador{" "}
                  <strong>
                    {userToDelete?.name} {userToDelete?.lastname || ""}
                  </strong>
                  ?
                  <br />
                  <br />
                  <span className="text-red-600">
                    ⚠️ Esta acción eliminará al administrador del sistema.
                  </span>
                </>
              ) : (
                <>
                  ¿Está seguro de eliminar el usuario{" "}
                  <strong>
                    {userToDelete?.name} {userToDelete?.lastname || ""}
                  </strong>
                  ?
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              className="bg-stone-200 text-stone-800 hover:bg-stone-300 hover:text-stone-800 border-0"
              onClick={() => {
                setIsDeleteDialogOpen(false);
                showToast("Eliminación cancelada", "cancel");
              }}
            >
              Cancelar
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              {userToDelete?.role === "Medidor" ? "Eliminar de Tiendas" : "Eliminar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Permissions Dialog */}
      <Dialog
        open={isPermissionsDialogOpen}
        onOpenChange={open => {
          setIsPermissionsDialogOpen(open);
          if (!open) {
            setUserToEditPermissions(null);
            setPermissionsState({ granted: [], revoked: [] });
          }
        }}
      >
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Gestionar Permisos - {userToEditPermissions?.role || "Vendedor"}
            </DialogTitle>
            <DialogDescription>
              {userToEditPermissions?.name} {userToEditPermissions?.lastname || ""} - Rol:{" "}
              {getRoleDisplayName(userToEditPermissions?.role || "")}
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-muted-foreground">
                Haz clic en el botón de cada vista para alternar entre Conceder o Quitar
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={resetPermissionsToDefault}
                className="text-xs"
              >
                Restablecer por defecto
              </Button>
            </div>

            <div className="space-y-2">
              {ALL_PERMISSIONS.map(perm => {
                const status = getPermissionStatus(perm.id);
                const StatusIcon = status.icon;
                const isRevoked = permissionsState.revoked.includes(perm.id);
                const isDefault = isDefaultForRole(perm.id, userToEditPermissions?.role || "");
                const buttonText = getButtonText(perm.id);
                const buttonColor = getButtonColor(perm.id);

                let bgColor = "bg-gray-50 border-gray-200";
                if (isRevoked) bgColor = "bg-red-50 border-red-200";
                else if (isDefault) bgColor = "bg-blue-50 border-blue-200";
                else if (permissionsState.granted.includes(perm.id))
                  bgColor = "bg-green-50 border-green-200";

                return (
                  <div
                    key={perm.id}
                    className={`flex items-center justify-between p-3 rounded-lg border ${bgColor}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium">{perm.label}</span>
                      {status.showBadge && (
                        <Badge variant="outline" className={`text-xs ${status.color}`}>
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {status.label}
                        </Badge>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className={`h-8 px-4 text-white ${buttonColor}`}
                      onClick={() => togglePermission(perm.id)}
                    >
                      {buttonText}
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground">
                <span className="font-medium">Vista previa:</span> El usuario tendrá acceso a{" "}
                {getFinalPermissions().length} vistas
              </p>
              <div className="flex flex-wrap gap-1 mt-2">
                {getFinalPermissions().map((p: Permission) => {
                  const perm = ALL_PERMISSIONS.find(pp => pp.id === p);
                  return perm ? (
                    <Badge
                      key={p}
                      variant="outline"
                      className="text-xs bg-green-100 text-green-700 border-green-200"
                    >
                      {perm.label}
                    </Badge>
                  ) : null;
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button
              variant="destructive"
              onClick={() => {
                setIsPermissionsDialogOpen(false);
                setUserToEditPermissions(null);
                setPermissionsState({ granted: [], revoked: [] });
                showToast("Gestión de permisos cancelada", "cancel");
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="default"
              onClick={handleConfirmPermissions}
              className="bg-green-500 hover:bg-green-600"
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Guardar Permisos
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Permissions Dialog */}
      <Dialog
        open={isConfirmDialogOpen}
        onOpenChange={open => {
          setIsConfirmDialogOpen(open);
          if (!open) setPendingPermissions(null);
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-yellow-500" />
              Confirmar Cambios de Permisos
            </DialogTitle>
            <DialogDescription>
              ¿Está seguro de aplicar estos cambios de permisos a{" "}
              <strong>
                {userToEditPermissions?.name} {userToEditPermissions?.lastname || ""}
              </strong>
              ?
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <div className="bg-muted/30 p-4 rounded-lg space-y-2">
              <p className="text-sm font-medium">Resumen de cambios:</p>

              {pendingPermissions?.granted && pendingPermissions.granted.length > 0 && (
                <div>
                  <p className="text-xs text-green-600 font-medium">Permisos concedidos:</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {pendingPermissions.granted.map((p: Permission) => {
                      const perm = ALL_PERMISSIONS.find(pp => pp.id === p);
                      return perm ? (
                        <Badge key={p} className="bg-green-100 text-green-700 border-green-200">
                          + {perm.label}
                        </Badge>
                      ) : null;
                    })}
                  </div>
                </div>
              )}

              {pendingPermissions?.revoked && pendingPermissions.revoked.length > 0 && (
                <div>
                  <p className="text-xs text-red-600 font-medium">Permisos quitados:</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {pendingPermissions.revoked.map((p: Permission) => {
                      const perm = ALL_PERMISSIONS.find(pp => pp.id === p);
                      return perm ? (
                        <Badge key={p} className="bg-red-100 text-red-700 border-red-200">
                          - {perm.label}
                        </Badge>
                      ) : null;
                    })}
                  </div>
                </div>
              )}

              {(!pendingPermissions?.granted || pendingPermissions.granted.length === 0) &&
                (!pendingPermissions?.revoked || pendingPermissions.revoked.length === 0) && (
                  <p className="text-xs text-muted-foreground">No hay cambios pendientes</p>
                )}

              <div className="mt-3 pt-3 border-t">
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium">Total de vistas:</span>{" "}
                  {getFinalPermissions().length} permisos activos
                </p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="destructive"
              onClick={() => {
                setIsConfirmDialogOpen(false);
                setPendingPermissions(null);
                showToast("Cambios de permisos cancelados", "cancel");
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="default"
              onClick={handleSavePermissions}
              className="bg-green-500 hover:bg-green-600"
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Confirmar Cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default UsuariosPage;