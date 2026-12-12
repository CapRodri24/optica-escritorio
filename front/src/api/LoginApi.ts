// src/api/LoginApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface LoginData {
  username: string;
  password: string;
}

export interface UserData {
  id_usuario: string;
  id_persona: string;
  username: string;
  name: string;
  lastname: string;
  role: string;
  id_rol: number;
  tiendaIds: string[];
  tiendaNombre?: string;
  negocioId?: string;
  phoneNumber?: string;
  status?: string;
  token?: string;
  grantedPermissions?: string[];
  revokedPermissions?: string[];
  stores?: StoreData[];
  fechaPago?: string | null;
  fechaPagoVencida?: boolean;
}

export interface StoreData {
  id_tienda: string;
  nombre_tienda: string;
  id_negocio: string;
  nombre_negocio: string;
  estado?: string;
  logo?: string | null;
  fecha_pago?: string | null;
  precio?: number | null;
  cant_usuarios?: number;
}

export interface LoginResponse {
  success: boolean;
  user: UserData;
  stores?: StoreData[];
  negocioId?: string;
  message?: string;
  token?: string;
}

export interface ChangePasswordResponse {
  success: boolean;
  message: string;
}

export interface VerifyTokenResponse {
  success: boolean;
  user?: UserData;
  stores?: StoreData[];
  isNetworkError?: boolean;
  isExpired?: boolean;
}

// ============================================
// FUNCIONES DE UTILIDAD
// ============================================

const getAuthHeaders = () => {
  const token = localStorage.getItem("opticavision_token");
  return {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };
};

/** Limpia toda la sesión local */
export const clearLocalSession = () => {
  localStorage.removeItem("opticavision_token");
  localStorage.removeItem("opticavision_user");
  localStorage.removeItem("selected_tienda");
  // Sin esto, el siguiente usuario heredaba el negocio del anterior.
  localStorage.removeItem("negocioId");
  localStorage.removeItem("tiendas_cache");
};

// ============================================
// INTERCEPTOR GLOBAL DE AXIOS
// ============================================
// Agrega el token a toda petición a nuestra API y cierra sesión ante un 401.
// El flag `__authInterceptorInstalled` evita instalarlo múltiples veces.

declare global {
  interface Window {
    __authInterceptorInstalled?: boolean;
  }
}

if (typeof window !== "undefined" && !window.__authInterceptorInstalled) {
  window.__authInterceptorInstalled = true;

  axios.interceptors.request.use((config) => {
    const token = localStorage.getItem("opticavision_token");
    if (token && config.url?.startsWith(API_URL) && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error?.response?.status;

      // 401 → token expirado / inválido. Un 403 es falta de permiso: la sesión sigue válida.
      // Excepción: no cerrar sesión si el endpoint es el propio /login/auth/login
      const url: string = error?.config?.url || "";
      const isLoginEndpoint = url.includes("/login/auth/login");

      if (status === 401 && !isLoginEndpoint) {
        clearLocalSession();

        // Disparar evento para que AuthContext reaccione y redirija
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("auth:expired"));
        }
      }

      return Promise.reject(error);
    }
  );
}

// ============================================
// API FUNCTIONS
// ============================================

export const loginUser = async (data: LoginData): Promise<LoginResponse> => {
  try {
    const response = await axios.post(`${API_URL}/login/auth/login`, data);
    
    if (response.data.success) {
      if (response.data.token) {
        localStorage.setItem("opticavision_token", response.data.token);
      }
      
      return {
        success: true,
        user: response.data.user,
        stores: response.data.stores || [],
        negocioId: response.data.negocioId,
        message: response.data.message,
        token: response.data.token
      };
    } else {
      return {
        success: false,
        user: null as any,
        message: response.data.message || "Error al iniciar sesión"
      };
    }
  } catch (error: any) {
    console.error("[LoginApi] Error during login:", error);
    
    if (error.response) {
      const message = error.response.data.message || "Credenciales incorrectas";
      return {
        success: false,
        user: null as any,
        message: message
      };
    }
    
    return {
      success: false,
      user: null as any,
      message: "Error al conectar con el servidor"
    };
  }
};

export const verifyToken = async (): Promise<VerifyTokenResponse> => {
  try {
    const token = localStorage.getItem("opticavision_token");

    if (!token) {
      return { success: false, isExpired: true };
    }

    const response = await axios.get(
      `${API_URL}/login/auth/verify`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return {
        success: true,
        user: response.data.user,
        stores: response.data.stores || [],
      };
    }

    // Respuesta sin success → token inválido
    clearLocalSession();
    return { success: false, isExpired: true };
  } catch (error: any) {
    // Token expirado / inválido → limpiar sesión automáticamente
    if (error.response) {
      if (error.response.status === 401 || error.response.status === 403) {
        console.warn("[LoginApi] Token expirado o inválido. Cerrando sesión automáticamente.");
        clearLocalSession();
        return { success: false, isExpired: true };
      }
    }

    // Error de red: se mantiene la sesión para no expulsar por problemas de conexión
    return { success: true, isNetworkError: true };
  }
};

export const changePassword = async (currentPassword: string, newPassword: string): Promise<ChangePasswordResponse> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    
    if (!token) {
      return {
        success: false,
        message: "No hay sesión activa"
      };
    }
    
    const response = await axios.post(
      `${API_URL}/login/auth/change-password`,
      { currentPassword, newPassword },
      getAuthHeaders()
    );
    
    return {
      success: response.data.success,
      message: response.data.message
    };
  } catch (error: any) {
    if (error.response) {
      return {
        success: false,
        message: error.response.data.message || "Error al cambiar contraseña"
      };
    }
    
    return {
      success: false,
      message: "Error al conectar con el servidor"
    };
  }
};

export const logoutUser = async (): Promise<{ success: boolean }> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    
    if (token) {
      await axios.post(
        `${API_URL}/login/auth/logout`,
        {},
        getAuthHeaders()
      );
    }
    
    clearLocalSession();
    return { success: true };
  } catch (error) {
    clearLocalSession();
    return { success: true };
  }
};

export const getCurrentUser = async (): Promise<{ success: boolean; user?: UserData; stores?: StoreData[] }> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    
    if (!token) {
      return { success: false };
    }
    
    const response = await axios.get(
      `${API_URL}/login/auth/me`,
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return {
        success: true,
        user: response.data.user,
        stores: response.data.stores || []
      };
    } else {
      return { success: false };
    }
  } catch (error: any) {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      clearLocalSession();
    }
    return { success: false };
  }
};