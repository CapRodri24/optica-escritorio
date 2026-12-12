// src/api/DashboardApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Interfaces para los datos del dashboard
export interface DashboardStats {
  ventasHoy: number;
  ventasAyer: number;
  productosBajoStock: number;
  cajaAbierta: boolean;
  ultimaVenta: string;
}

export interface DailyGoalProgress {
  actual: number;
  meta: number;
  porcentaje: number;
}

export interface SalesVariation {
  hoy: number;
  ayer: number;
  porcentaje: number;
  esPositivo: boolean;
}

// Interfaces para datos por tienda
export interface StoreDashboardData {
  id_tienda: number;
  nombre_tienda: string;
  ventasHoy: number;
  ventasAyer: number;
  productosBajoStock: number;
  cajaAbierta: boolean;
  ultimaVenta: string;
  variacion: SalesVariation;
  lentesVendidos: number;
  metaLentes: number;
  porcentajeLentes: number;
}

export interface StoreStats {
  id_tienda: number;
  nombre_tienda: string;
  ventasHoy: number;
  ventasAyer: number;
  productosBajoStock: number;
  cajaAbierta: boolean;
  ultimaVenta: string;
}

export interface StoreSalesVariation {
  id_tienda: number;
  nombre_tienda: string;
  hoy: number;
  ayer: number;
  porcentaje: number;
  esPositivo: boolean;
}

export interface StoreDailyGoal {
  id_tienda: number;
  nombre_tienda: string;
  actual: number;
  meta: number;
  porcentaje: number;
}

// Función para obtener el token de autenticación
const getAuthToken = (): string | null => {
  const tokenFromStorage = localStorage.getItem('opticavision_token');
  if (tokenFromStorage && tokenFromStorage !== 'undefined' && tokenFromStorage !== 'null') {
    return tokenFromStorage;
  }

  const tokenFromSession = sessionStorage.getItem('opticavision_token');
  if (tokenFromSession && tokenFromSession !== 'undefined' && tokenFromSession !== 'null') {
    return tokenFromSession;
  }

  const tokenFromToken = localStorage.getItem('token');
  if (tokenFromToken && tokenFromToken !== 'undefined' && tokenFromToken !== 'null') {
    return tokenFromToken;
  }

  console.warn('No se encontró token en ningún storage');
  return null;
};

// Configurar axios con interceptor para agregar el token
const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.error('Error de autenticación (401): Token inválido o expirado');
      localStorage.removeItem('opticavision_token');
      sessionStorage.removeItem('opticavision_token');
      // Opcional: redirigir al login
      // window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// FUNCIÓN PRINCIPAL PARA OBTENER DATOS DEL DASHBOARD
export const getDashboardStats = async (): Promise<DashboardStats> => {
  try {
    const response = await api.get('/dashboard/stats');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener estadísticas");
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    // Retornar datos por defecto en lugar de lanzar error
    return {
      ventasHoy: 0,
      ventasAyer: 0,
      productosBajoStock: 0,
      cajaAbierta: false,
      ultimaVenta: "Sin ventas"
    };
  }
};

// FUNCIÓN PARA OBTENER VARIACIÓN DE VENTAS
export const getSalesVariation = async (): Promise<SalesVariation> => {
  try {
    const response = await api.get('/dashboard/sales-variation');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener variación");
  } catch (error) {
    console.error("Error fetching sales variation:", error);
    return { hoy: 0, ayer: 0, porcentaje: 0, esPositivo: true };
  }
};

// FUNCIÓN PARA OBTENER PROGRESO DE LENTES VENDIDOS
export const getDailyGoalProgress = async (): Promise<DailyGoalProgress> => {
  try {
    const response = await api.get('/dashboard/daily-goal');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener progreso");
  } catch (error) {
    console.error("Error fetching daily goal progress:", error);
    return { actual: 0, meta: 10, porcentaje: 0 };
  }
};

// ============================================
// NUEVAS FUNCIONES PARA DATOS POR TIENDA
// ============================================

// Obtener estadísticas por tienda
export const getDashboardStatsByStore = async (): Promise<StoreStats[]> => {
  try {
    const response = await api.get('/dashboard/stats-by-store');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener estadísticas por tienda");
  } catch (error) {
    console.error("Error fetching dashboard stats by store:", error);
    return [];
  }
};

// Obtener variación de ventas por tienda
export const getSalesVariationByStore = async (): Promise<StoreSalesVariation[]> => {
  try {
    const response = await api.get('/dashboard/sales-variation-by-store');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener variación por tienda");
  } catch (error) {
    console.error("Error fetching sales variation by store:", error);
    return [];
  }
};

// Obtener progreso de lentes por tienda
export const getDailyGoalProgressByStore = async (): Promise<StoreDailyGoal[]> => {
  try {
    const response = await api.get('/dashboard/daily-goal-by-store');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener progreso por tienda");
  } catch (error) {
    console.error("Error fetching daily goal by store:", error);
    return [];
  }
};