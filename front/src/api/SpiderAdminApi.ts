// src/api/SpiderAdminApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface TiendaRow {
  id: string;
  nombre: string;
  ubicacion: string;
  fechaCreacion: string;
  usuarios: number;
  limiteUsuarios: number;
  logo?: string;
  telefono: string;
  countryCode: string;
  proximoPago: string;
  montoPago: number;
  estado?: string;
  negocioId?: string;
  negocioNombre?: string;
}

export interface NegocioRow {
  id: string;
  nombreNegocio: string;
  responsable: string;
  telefono: string;
  responsableId: string;
  usuarioId: string | null;
  tiendas: TiendaRow[];
}

export interface PaymentHistory {
  id: string;
  tiendaId: string;
  fecha: string;
  monto: number;
  metodo: "Efectivo" | "QR" | "Mixto";
  pagoEfectivo?: number;
  pagoQR?: number;
  estado?: string;
}

export interface AdminRow {
  id: string;
  responsable: string;
  telefono: string;
  negocioId: string;
  negocioNombre: string;
  tiendas: TiendaRow[];
}

export interface StoreRequest {
  id: string;
  adminId: string;
  adminName: string;
  tiendaNombre: string;
  ubicacion: string;
  telefono: string;
  countryCode?: string;
  estado: "pendiente" | "aprobada" | "rechazada";
  fechaSolicitud: string;
  fechaRespuesta?: string;
  tipo?: string;
  tipoLabel?: string;
  cantidadUsuarios?: number;
  cantidadSolicitada?: number;
  limiteAnterior?: number;
  tiendaId?: string;
  tiendaExistenteNombre?: string;
  negocioId?: string;
  negocioNombre?: string;
  mensaje?: string;
}

export interface CreateStoreData {
  adminId: string;
  nombre: string;
  ubicacion: string;
  telefono: string;
  countryCode: string;
  precio?: number;
}

export interface UpdateUserLimitData {
  adminId: string;
  storeId: string;
  newLimit: number;
}

export interface UpdateStorePriceData {
  storeId: string;
  price: number;
}

export interface RegisterPaymentData {
  adminId: string;
  storeId: string;
  monto: number;
  metodo: "Efectivo" | "QR" | "Mixto";
  pagoEfectivo?: number;
  pagoQR?: number;
}

export interface ApproveRequestData {
  requestId: string;
  adminId: string;
}

export interface RejectRequestData {
  requestId: string;
}

export interface DashboardStats {
  totalTiendas: number;
  totalUsuarios: number;
  totalIngresos: number;
  requestsPendientes: number;
}

export interface IngresosPorMes {
  mes: string;
  total: number;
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
// API FUNCTIONS - ESTADÍSTICAS
// ============================================

export const getDashboardStats = async (): Promise<DashboardStats> => {
  try {
    const response = await api.get('/spider-admin/dashboard/stats');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener estadísticas");
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    throw new Error("No se pudieron cargar las estadísticas");
  }
};

export const getIngresosMensuales = async (): Promise<IngresosPorMes[]> => {
  try {
    const response = await api.get('/spider-admin/dashboard/ingresos-mensuales');
    if (response.data.success) {
      return response.data.data;
    }
    return [];
  } catch (error) {
    console.error("Error fetching ingresos mensuales:", error);
    return [];
  }
};

// ============================================
// API FUNCTIONS - NEGOCIOS
// ============================================

export const getNegocios = async (): Promise<NegocioRow[]> => {
  try {
    const response = await api.get('/spider-admin/negocios');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener negocios");
  } catch (error) {
    console.error("Error fetching negocios:", error);
    throw new Error("No se pudieron cargar los negocios");
  }
};

export const getNegocioById = async (negocioId: string): Promise<NegocioRow | null> => {
  try {
    const response = await api.get(`/spider-admin/negocio/${negocioId}`);
    if (response.data.success) {
      return response.data.data;
    }
    return null;
  } catch (error) {
    console.error("Error fetching negocio:", error);
    throw new Error("No se pudo obtener el negocio");
  }
};

// ============================================
// API FUNCTIONS - ADMINISTRADORES (Backward compatible)
// ============================================

export const getAdmins = async (): Promise<AdminRow[]> => {
  try {
    const response = await api.get('/spider-admin/admins');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener administradores");
  } catch (error) {
    console.error("Error fetching admins:", error);
    throw new Error("No se pudieron cargar los administradores");
  }
};

export const getAdminById = async (adminId: string): Promise<AdminRow | null> => {
  try {
    const response = await api.get(`/spider-admin/admin/${adminId}`);
    if (response.data.success) {
      return response.data.data;
    }
    return null;
  } catch (error) {
    console.error("Error fetching admin:", error);
    throw new Error("No se pudo obtener el administrador");
  }
};

// ============================================
// API FUNCTIONS - TIENDAS
// ============================================

export const getTiendas = async (): Promise<TiendaRow[]> => {
  try {
    const response = await api.get('/spider-admin/tiendas');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener tiendas");
  } catch (error) {
    console.error("Error fetching stores:", error);
    throw new Error("No se pudieron cargar las tiendas");
  }
};

export const getTiendaById = async (tiendaId: string): Promise<TiendaRow | null> => {
  try {
    const response = await api.get(`/spider-admin/tienda/${tiendaId}`);
    if (response.data.success) {
      return response.data.data;
    }
    return null;
  } catch (error) {
    console.error("Error fetching store:", error);
    throw new Error("No se pudo obtener la tienda");
  }
};

export const createStore = async (data: CreateStoreData): Promise<TiendaRow> => {
  try {
    const response = await api.post('/spider-admin/tiendas', data);
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al crear tienda");
  } catch (error) {
    console.error("Error creating store:", error);
    throw new Error("No se pudo crear la tienda");
  }
};

export const updateUserLimit = async (data: UpdateUserLimitData): Promise<TiendaRow> => {
  try {
    const response = await api.put(`/spider-admin/tienda/${data.storeId}/limite`, {
      newLimit: data.newLimit
    });
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al actualizar límite");
  } catch (error) {
    console.error("Error updating user limit:", error);
    throw new Error("No se pudo actualizar el límite de usuarios");
  }
};

export const updateStorePrice = async (data: UpdateStorePriceData): Promise<TiendaRow> => {
  try {
    const response = await api.put(`/spider-admin/tienda/${data.storeId}/precio`, {
      price: data.price
    });
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al actualizar precio");
  } catch (error) {
    console.error("Error updating store price:", error);
    throw new Error("No se pudo actualizar el precio");
  }
};

// ============================================
// API FUNCTIONS - PAGOS
// ============================================

export const getPaymentHistory = async (tiendaId?: string): Promise<PaymentHistory[]> => {
  try {
    const url = tiendaId ? `/spider-admin/pagos/${tiendaId}` : '/spider-admin/pagos';
    const response = await api.get(url);
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener historial de pagos");
  } catch (error) {
    console.error("Error fetching payment history:", error);
    throw new Error("No se pudo cargar el historial de pagos");
  }
};

export const registerPayment = async (data: RegisterPaymentData): Promise<PaymentHistory> => {
  try {
    const response = await api.post('/spider-admin/pagos', data);
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al registrar pago");
  } catch (error) {
    console.error("Error registering payment:", error);
    throw new Error("No se pudo registrar el pago");
  }
};

// ============================================
// API FUNCTIONS - SOLICITUDES
// ============================================

export const getRequests = async (): Promise<StoreRequest[]> => {
  try {
    const response = await api.get('/spider-admin/solicitudes');
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al obtener solicitudes");
  } catch (error) {
    console.error("Error fetching requests:", error);
    throw new Error("No se pudieron cargar las solicitudes");
  }
};

export const approveRequest = async (data: ApproveRequestData): Promise<StoreRequest> => {
  try {
    const response = await api.put(`/spider-admin/solicitudes/${data.requestId}/aprobar`, {
      adminId: data.adminId
    });
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al aprobar solicitud");
  } catch (error) {
    console.error("Error approving request:", error);
    throw new Error("No se pudo aprobar la solicitud");
  }
};

export const rejectRequest = async (data: RejectRequestData): Promise<StoreRequest> => {
  try {
    const response = await api.put(`/spider-admin/solicitudes/${data.requestId}/rechazar`);
    if (response.data.success) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Error al rechazar solicitud");
  } catch (error) {
    console.error("Error rejecting request:", error);
    throw new Error("No se pudo rechazar la solicitud");
  }
};

// ============================================
// API FUNCTIONS - LOGOS (CORREGIDO)
// ============================================

export const getTiendaLogos = async (): Promise<Record<string, string>> => {
  try {
    const response = await api.get('/spider-admin/logos');
    if (response.data.success) {
      return response.data.data;
    }
    return {};
  } catch (error) {
    console.error("Error fetching logos:", error);
    return {};
  }
};

// CORREGIDO: Usar FormData para enviar el logo
export const saveTiendaLogo = async (tiendaId: string, logo: File): Promise<void> => {
  try {
    const formData = new FormData();
    formData.append('logo', logo);
    
    const response = await api.post(`/spider-admin/logo/${tiendaId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    if (!response.data.success) {
      throw new Error(response.data.message || "Error al guardar logo");
    }
  } catch (error) {
    console.error("Error saving logo:", error);
    throw new Error("No se pudo guardar el logo");
  }
};