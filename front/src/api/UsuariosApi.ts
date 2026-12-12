// src/api/UsuariosApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export type UserRole = "Spider Admin" | "Administrador" | "Vendedor" | "Medidor";

export type Permission =
  | "dashboard"
  | "ventas"
  | "medidas"
  | "entregas"
  | "pagos"
  | "clientes"
  | "historial"
  | "caja"
  | "materiales"
  | "organicos"
  | "usuarios"
  | "reportes"
  | "configuracion";

export interface User {
  id: string;
  username: string;
  name: string;
  lastname: string;
  role: UserRole;
  tiendaId?: string;
  tiendaNombre?: string | null;
  tiendaIds?: string[];
  phoneNumber?: string;
  carnet?: string;
  status?: "active" | "inactive";
  grantedPermissions?: string[];
  revokedPermissions?: string[];
  negocioId?: string | null;
  stores?: any[];
}

export interface UpdateUserData {
  name?: string;
  lastname?: string;
  phoneNumber?: string;
  username?: string;
  carnet?: string;
  password?: string;
  tiendaId?: string;
  tiendaIds?: string[];
  tiendaNombre?: string;
  status?: "active" | "inactive";
  grantedPermissions?: Permission[];
  revokedPermissions?: Permission[];
}

export interface UserStats {
  total: number;
  activos: number;
  inactivos: number;
  porRol: Record<UserRole, number>;
}

// ============================================
// PERMISOS POR DEFECTO
// ============================================

export const DEFAULT_PERMISSIONS_BY_ROLE: Record<UserRole, Permission[]> = {
  "Spider Admin": ["dashboard", "ventas", "medidas", "entregas", "pagos", "clientes", "historial", "caja", "materiales", "organicos", "usuarios", "reportes", "configuracion"],
  "Administrador": ["dashboard", "ventas", "entregas", "pagos", "clientes", "historial", "caja", "materiales", "organicos", "usuarios", "reportes", "configuracion"],
  "Vendedor": ["dashboard", "ventas", "entregas", "pagos", "clientes", "historial", "caja", "materiales"],
  "Medidor": ["medidas"],
};

// ============================================
// API FUNCTIONS
// ============================================

export const getUsers = async (tiendaId?: string, negocioId?: string): Promise<User[]> => {
  try {
    let url = `${API_URL}/usuariosRoutes`;
    const params = new URLSearchParams();
    
    if (tiendaId) {
      params.append('tiendaId', tiendaId);
    }
    if (negocioId) {
      params.append('negocioId', negocioId);
    }
    
    const queryString = params.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
    
    const response = await axios.get(url);
    return response.data.users;
  } catch (error: any) {
    console.error("Error fetching users:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los usuarios");
  }
};

export const getUserById = async (userId: string): Promise<User | null> => {
  try {
    const response = await axios.get(`${API_URL}/usuariosRoutes/${userId}`);
    return response.data.user;
  } catch (error: any) {
    console.error("Error fetching user:", error);
    throw new Error(error.response?.data?.message || "No se pudo obtener el usuario");
  }
};

export const updateUser = async (userId: string, userData: UpdateUserData): Promise<User> => {
  try {
    const response = await axios.put(`${API_URL}/usuariosRoutes/${userId}`, userData);
    return response.data.user;
  } catch (error: any) {
    console.error("Error updating user:", error);
    throw new Error(error.response?.data?.message || "No se pudo actualizar el usuario");
  }
};

export const deleteUser = async (userId: string): Promise<void> => {
  try {
    await axios.delete(`${API_URL}/usuariosRoutes/${userId}`);
  } catch (error: any) {
    console.error("Error deleting user:", error);
    throw new Error(error.response?.data?.message || "No se pudo eliminar el usuario");
  }
};

export const toggleUserStatus = async (userId: string): Promise<User> => {
  try {
    const response = await axios.patch(`${API_URL}/usuariosRoutes/${userId}/status`);
    return response.data.user;
  } catch (error: any) {
    console.error("Error toggling user status:", error);
    throw new Error(error.response?.data?.message || "No se pudo cambiar el estado del usuario");
  }
};  

export const updateUserPermissions = async (
  userId: string,
  granted: Permission[],
  revoked: Permission[]
): Promise<User> => {
  try {
    const response = await axios.patch(`${API_URL}/usuariosRoutes/${userId}/permissions`, { granted, revoked });
    return response.data.user;
  } catch (error: any) {
    console.error("Error updating permissions:", error);
    throw new Error(error.response?.data?.message || "No se pudieron actualizar los permisos");
  }
};

export const getUserStats = async (): Promise<UserStats> => {
  try {
    const response = await axios.get(`${API_URL}/usuariosRoutes/stats`);
    return response.data.stats;
  } catch (error: any) {
    console.error("Error fetching user stats:", error);
    throw new Error(error.response?.data?.message || "No se pudieron obtener las estadísticas");
  }
};

export const getMaxUsersForStore = async (tiendaId: string): Promise<number> => {
  try {
    const response = await axios.get(`${API_URL}/usuariosRoutes/tiendas/${tiendaId}/limite`);
    return response.data.maxUsers;
  } catch (error: any) {
    console.error("Error getting max users:", error);
    return 1;
  }
};

export const findUserByCarnet = async (carnet: string): Promise<User | null> => {
  try {
    if (!carnet || carnet.trim().length < 6) return null;
    const response = await axios.post(`${API_URL}/usuariosRoutes/buscar-carnet`, { carnet });
    return response.data.user;
  } catch (error: any) {
    console.error("Error finding user by carnet:", error);
    throw new Error(error.response?.data?.message || "Error al buscar usuario por carnet");
  }
};

export const createUser = async (userData: any): Promise<User> => {
  try {
    const response = await axios.post(`${API_URL}/usuariosRoutes`, userData);
    return response.data.user;
  } catch (error: any) {
    console.error("Error creating user:", error);
    throw new Error(error.response?.data?.message || "No se pudo crear el usuario");
  }
};

// ============================================
// FUNCIÓN PARA CAMBIAR CONTRASEÑA
// ============================================

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}

export const changeUserPassword = async (userId: string, data: ChangePasswordData): Promise<{ success: boolean; message: string }> => {
  try {
    const response = await axios.post(`${API_URL}/usuariosRoutes/${userId}/change-password`, data);
    return {
      success: response.data.success,
      message: response.data.message
    };
  } catch (error: any) {
    console.error("Error changing password:", error);
    return {
      success: false,
      message: error.response?.data?.message || "Error al cambiar la contraseña"
    };
  }
};

// ============================================
// OTRAS FUNCIONES EXISTENTES
// ============================================

export const getNegocioResponsable = async (negocioId: string): Promise<string | null> => {
  try {
    if (!negocioId) return null;
    const response = await axios.get(`${API_URL}/usuariosRoutes/negocio/${negocioId}/responsable`);
    return response.data.responsableId;
  } catch (error: any) {
    console.error("Error getting negocio responsable:", error);
    return null;
  }
}

export const deleteUserFromStore = async (userId: string, tiendaId: string): Promise<void> => {
  try {
    await axios.delete(`${API_URL}/usuariosRoutes/${userId}/tienda/${tiendaId}`);
  } catch (error: any) {
    console.error("Error deleting user from store:", error);
    throw new Error(error.response?.data?.message || "No se pudo eliminar el usuario de la tienda");
  }
};