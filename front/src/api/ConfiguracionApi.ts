// src/api/ConfiguracionApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface TiendaConfig {
  id: string;
  nombre: string;
  telefono: string;
  telefonoFijo?: string;
  celularesExtra?: string[];
  ubicacion: string;
  logo?: string;
  maxUsuarios: number;
  usuariosActuales: number;
  estado?: string;
  fechaPago?: string;
  precio?: number;
}
 
export interface SolicitudTienda {
  id: string; 
  adminId: string;
  adminName: string;
  tiendaNombre: string;
  ubicacion: string;
  telefono: string;
  estado: "pendiente" | "aprobada" | "rechazada";
  fechaSolicitud: string;
  fechaRespuesta?: string;
  tipo: "nueva_tienda" | "mas_usuarios";
  cantidadUsuarios?: number;
  tiendaId?: string;
}

export interface PagoTienda {
  tiendaId: string;
  tiendaNombre: string;
  proximoPago: string;
  monto: number;
  pagado: boolean;
  fechaPago?: string;
}

export interface CrearSolicitudData {
  adminId: string;
  adminName: string;
  tiendaNombre: string;
  ubicacion: string;
  telefono: string;
  tipo?: "nueva_tienda" | "mas_usuarios";
  cantidadUsuarios?: number;
  tiendaId?: string;
}

export interface ActualizarTiendaData {
  tiendaId: string;
  telefono: string;
  ubicacion: string;
  countryCode: string;
  telefonoFijo?: string;
  celularesExtra?: string[];
}

export interface LogoUploadData {
  tiendaId: string;
  logo: string;
}

// ============================================
// FUNCIONES DE UTILIDAD
// ============================================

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

  return null;
};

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
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('opticavision_token');
      localStorage.removeItem('opticavision_user');
    }
    return Promise.reject(error);
  }
);

// ============================================
// API FUNCTIONS - TIENDAS
// ============================================

export const getTiendasAdmin = async (adminId?: string): Promise<TiendaConfig[]> => {
  try {
    const response = await api.get('/configuracion/tiendas');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener tiendas");
  } catch (error) {
    console.error("Error fetching admin stores:", error);
    throw new Error("No se pudieron cargar las tiendas");
  }
};

export const getTiendaById = async (tiendaId: string): Promise<TiendaConfig> => {
  try {
    const response = await api.get(`/configuracion/tienda/${tiendaId}`);
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener tienda");
  } catch (error) {
    console.error("Error fetching store:", error);
    throw new Error("No se pudo obtener la tienda");
  }
};

export const actualizarTienda = async (data: ActualizarTiendaData): Promise<TiendaConfig> => {
  try {
    const response = await api.put(`/configuracion/tienda/${data.tiendaId}`, {
      telefono: data.telefono,
      ubicacion: data.ubicacion,
      countryCode: data.countryCode,
      telefonoFijo: data.telefonoFijo,
      celularesExtra: data.celularesExtra
    });
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al actualizar tienda");
  } catch (error) {
    console.error("Error updating store:", error);
    throw new Error("No se pudo actualizar la tienda");
  }
};

// CORREGIDO: Usar FormData para enviar el logo
export const subirLogo = async (data: LogoUploadData): Promise<{ logo: string }> => {
  try {
    const formData = new FormData();
    formData.append('logo', data.logo);
    
    const response = await api.post(`/configuracion/tienda/${data.tiendaId}/logo`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al subir logo");
  } catch (error) {
    console.error("Error uploading logo:", error);
    throw new Error("No se pudo subir el logo");
  }
};

export const getLogo = async (tiendaId: string): Promise<string | null> => {
  try {
    const response = await api.get(`/configuracion/tienda/${tiendaId}/logo`);
    if (response.data.success) {
      return response.data.data.logo;
    }
    return null;
  } catch (error) {
    console.error("Error fetching logo:", error);
    return null;
  }
};

// ============================================
// API FUNCTIONS - SOLICITUDES
// ============================================

export const getSolicitudes = async (adminId?: string): Promise<SolicitudTienda[]> => {
  try {
    const response = await api.get('/configuracion/solicitudes');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener solicitudes");
  } catch (error) {
    console.error("Error fetching requests:", error);
    throw new Error("No se pudieron cargar las solicitudes");
  }
};

export const crearSolicitud = async (data: CrearSolicitudData): Promise<SolicitudTienda> => {
  try {
    const response = await api.post('/configuracion/solicitudes', data);
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al crear solicitud");
  } catch (error) {
    console.error("Error creating request:", error);
    throw new Error("No se pudo crear la solicitud");
  }
};

export const actualizarSolicitud = async (
  solicitudId: string,
  estado: "aprobada" | "rechazada"
): Promise<SolicitudTienda> => {
  try {
    const response = await api.put(`/configuracion/solicitudes/${solicitudId}`, { estado });
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al actualizar solicitud");
  } catch (error) {
    console.error("Error updating request:", error);
    throw new Error("No se pudo actualizar la solicitud");
  }
};

// ============================================
// API FUNCTIONS - PAGOS
// ============================================

export const getPagos = async (adminId?: string): Promise<PagoTienda[]> => {
  try {
    const response = await api.get('/configuracion/pagos');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener pagos");
  } catch (error) {
    console.error("Error fetching payments:", error);
    throw new Error("No se pudieron cargar los pagos");
  }
};