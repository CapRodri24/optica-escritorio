// src/api/FormularioUserApi.ts
import axios from "axios";
import { User, UserRole } from "./UsuariosApi";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Tipo para el rol que puede ser vacío SOLO en el frontend
export type FormUserRole = UserRole | "";

export interface FormUserData {
  carnet: string;
  nombres: string;
  apellidos: string;
  countryCode: string;
  phoneNumber: string;
  usuario: string;
  contraseña: string;
  tiendaId?: string | null;
  tiendaIds?: string[] | null;
  role: FormUserRole;
  negocioId?: string | null;
}

export interface FormErrors {
  carnet: string;
  nombres: string;
  apellidos: string;
  phoneNumber: string;
  usuario: string;
  contraseña: string;
  tiendaIds: string;
}

export interface FormUserUpdateData {
  name?: string;
  lastname?: string;
  phoneNumber?: string;
  username?: string;
  carnet?: string;
  password?: string;
  tiendaId?: string | null;
  tiendaIds?: string[] | null;
  tiendaNombre?: string;
  role?: UserRole;
  negocioId?: string | null;
  status?: string;
}

// Buscar usuario por carnet
export const findUserByCarnet = async (carnet: string): Promise<User | null> => {
  try {
    if (!carnet || carnet.trim().length < 6) return null;
    const response = await axios.post(`${API_URL}/formulario-usuario/buscar-carnet`, { carnet });
    return response.data.user;
  } catch (error: any) {
    console.error("Error finding user by carnet:", error);
    throw new Error(error.response?.data?.message || "Error al buscar usuario por carnet");
  }
};

// Verificar si el nombre de usuario está tomado
export const isUsernameTaken = async (username: string, excludeUserId?: string): Promise<boolean> => {
  try {
    const response = await axios.post(`${API_URL}/formulario-usuario/verificar-usuario`, { username, excludeUserId });
    return response.data.taken;
  } catch (error: any) {
    console.error("Error checking username:", error);
    throw new Error(error.response?.data?.message || "Error al verificar nombre de usuario");
  }
};

// Obtener límite de usuarios por tienda
export const getMaxUsersForStore = async (tiendaId: string): Promise<number> => {
  try {
    const response = await axios.get(`${API_URL}/formulario-usuario/tiendas/${tiendaId}/limite`);
    return response.data.maxUsers;
  } catch (error: any) {
    console.error("Error getting max users:", error);
    return 1;
  }
};

// Verificar si se puede agregar usuario a la tienda
export const canAddUserToStore = async (tiendaId: string): Promise<boolean> => {
  try {
    const response = await axios.get(`${API_URL}/formulario-usuario/tiendas/${tiendaId}/can-add`);
    return response.data.canAdd;
  } catch (error: any) {
    console.error("Error checking can add user:", error);
    return false;
  }
};

// Crear usuario
export const createUser = async (userData: FormUserData): Promise<User> => {
  try {
    if (!userData.role) {
      throw new Error("El rol es requerido");
    }
    
    // Limpiar datos para enviar al backend
    const cleanData: any = {
      carnet: userData.carnet,
      nombres: userData.nombres,
      apellidos: userData.apellidos,
      countryCode: userData.countryCode,
      phoneNumber: userData.phoneNumber,
      usuario: userData.usuario,
      contraseña: userData.contraseña,
      role: userData.role as UserRole,
      tiendaId: userData.tiendaId && typeof userData.tiendaId === 'string' && userData.tiendaId.trim() !== "" ? userData.tiendaId : null,
      tiendaIds: userData.tiendaIds && Array.isArray(userData.tiendaIds) && userData.tiendaIds.length > 0 
        ? userData.tiendaIds.filter(id => id && typeof id === 'string' && id.trim() !== "") 
        : null,
      negocioId: userData.negocioId && typeof userData.negocioId === 'string' && userData.negocioId.trim() !== "" ? userData.negocioId : null,
    };
    
    const response = await axios.post(`${API_URL}/formulario-usuario`, cleanData);
    return response.data.user;
  } catch (error: any) {
    console.error("Error creating user:", error);
    throw new Error(error.response?.data?.message || "No se pudo crear el usuario");
  }
};

// Actualizar usuario
export const updateUser = async (userId: string, userData: FormUserUpdateData): Promise<User> => {
  try {
    const cleanData: any = { ...userData };
    
    // Limpiar tiendaId - verificar que existe y es string antes de trim
    if (cleanData.tiendaId !== undefined && cleanData.tiendaId !== null) {
      if (typeof cleanData.tiendaId === 'string' && cleanData.tiendaId.trim() !== "") {
        cleanData.tiendaId = cleanData.tiendaId.trim();
      } else {
        cleanData.tiendaId = null;
      }
    }
    
    // Limpiar tiendaIds
    if (cleanData.tiendaIds !== undefined && cleanData.tiendaIds !== null) {
      if (Array.isArray(cleanData.tiendaIds) && cleanData.tiendaIds.length > 0) {
        cleanData.tiendaIds = cleanData.tiendaIds.filter(id => id && typeof id === 'string' && id.trim() !== "");
        if (cleanData.tiendaIds.length === 0) {
          cleanData.tiendaIds = null;
        }
      } else {
        cleanData.tiendaIds = null;
      }
    }
    
    // Limpiar negocioId
    if (cleanData.negocioId !== undefined && cleanData.negocioId !== null) {
      if (typeof cleanData.negocioId === 'string' && cleanData.negocioId.trim() !== "") {
        cleanData.negocioId = cleanData.negocioId.trim();
      } else {
        cleanData.negocioId = null;
      }
    }
    
    // Convertir status de 'active' a 'activo' para la BD
    if (cleanData.status === 'active') {
      cleanData.status = 'activo';
    }
    
    const response = await axios.put(`${API_URL}/formulario-usuario/${userId}`, cleanData);
    return response.data.user;
  } catch (error: any) {
    console.error("Error updating user:", error);
    throw new Error(error.response?.data?.message || "No se pudo actualizar el usuario");
  }
};

// Lista de países
export const countries = [
  { name: "Bolivia", code: "+591", flag: "🇧🇴", maxDigits: 8 },
  { name: "Argentina", code: "+54", flag: "🇦🇷", maxDigits: 10 },
  { name: "Chile", code: "+56", flag: "🇨🇱", maxDigits: 9 },
  { name: "Colombia", code: "+57", flag: "🇨🇴", maxDigits: 10 },
  { name: "Costa Rica", code: "+506", flag: "🇨🇷", maxDigits: 8 },
  { name: "Cuba", code: "+53", flag: "🇨🇺", maxDigits: 8 },
  { name: "Ecuador", code: "+593", flag: "🇪🇨", maxDigits: 9 },
  { name: "El Salvador", code: "+503", flag: "🇸🇻", maxDigits: 8 },
  { name: "España", code: "+34", flag: "🇪🇸", maxDigits: 9 },
  { name: "Estados Unidos", code: "+1", flag: "🇺🇸", maxDigits: 10 },
  { name: "Guatemala", code: "+502", flag: "🇬🇹", maxDigits: 8 },
  { name: "Honduras", code: "+504", flag: "🇭🇳", maxDigits: 8 },
  { name: "México", code: "+52", flag: "🇲🇽", maxDigits: 10 },
  { name: "Nicaragua", code: "+505", flag: "🇳🇮", maxDigits: 8 },
  { name: "Panamá", code: "+507", flag: "🇵🇦", maxDigits: 8 },
  { name: "Paraguay", code: "+595", flag: "🇵🇾", maxDigits: 9 },
  { name: "Perú", code: "+51", flag: "🇵🇪", maxDigits: 9 },
  { name: "Puerto Rico", code: "+1", flag: "🇵🇷", maxDigits: 10 },
  { name: "República Dominicana", code: "+1", flag: "🇩🇴", maxDigits: 10 },
  { name: "Uruguay", code: "+598", flag: "🇺🇾", maxDigits: 8 },
  { name: "Venezuela", code: "+58", flag: "🇻🇪", maxDigits: 10 },
];