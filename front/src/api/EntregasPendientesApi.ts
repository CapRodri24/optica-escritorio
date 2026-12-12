// src/api/EntregasPendientesApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// TIPOS
// ============================================

export type SistemaLente = "Lejos" | "Intermedio" | "Cerca" | "Bifocal" | "Multifocal";
export type EstadoEntrega = "Pendiente" | "Entregado";
export type EstadoPago = "Pendiente" | "Parcial" | "Completo";

export interface PagoRegistro {
  monto: number;
  metodo: "QR" | "Efectivo" | "Mixto";
  fecha: string;
  registradoPor: string;
  detalleMixto?: { qr: number; efectivo: number };
}

export interface MedidasEntrega {
  lejosDerecho?: { esfera: string; cilindro: string; eje: string; av: string };
  lejosIzquierdo?: { esfera: string; cilindro: string; eje: string; av: string };
  cercaDerecho?: { esfera: string; cilindro: string; eje: string; av: string };
  cercaIzquierdo?: { esfera: string; cilindro: string; eje: string; av: string };
  dip?: string;
  add?: string;
}

export interface AccesoriosEntrega {
  franela: string;
  estuche: string;
}

export interface Entrega {
  id: string;
  ventaId?: string;
  clientName: string;
  clientPhone: string;
  sistemaLente: SistemaLente;
  materialName: string;
  frameName: string;
  total: number;
  montoPagado: number;
  estadoEntrega: EstadoEntrega;
  estadoPago: EstadoPago;
  fechaVenta: string;
  fechaVentaRaw?: string;
  fechaEntregaEstimada: string;
  vendedor: string;
  registradoPor: string;
  pagos: PagoRegistro[];
  tiendaId: string;
  tiendaNombre: string;
  tiendaCelular?: string;
  medidas?: MedidasEntrega;
  accesorios?: AccesoriosEntrega;
  /** Todos los lentes del pedido (para entregar e imprimir). */
  lentes?: { id: string; tipo: string; organico: string; montura: string; franelaId: string; estucheId: string; franela: string; estuche: string; total: number }[];
  intermedio?: boolean;
  observacion?: string;
  subtotal?: number;
  descuento?: number;
  tiendaTelefonoFijo?: string;
}

export interface EntregasResponse {
  pendientes: Entrega[];
  entregadas: Entrega[];
}

export type DateFilterType = "all" | "today" | "yesterday" | "thisWeek" | "lastWeek" | "thisMonth" | "lastMonth" | "specific" | "range";

export interface DateFilterParams {
  dateFilterType: DateFilterType;
  includeHistoricalPending?: boolean;
  specificDate?: Date | null;
  startDate?: Date | null;
  endDate?: Date | null;
}

export interface RegistrarPagoPayload {
  monto: number;
  metodo: "QR" | "Efectivo" | "Mixto";
  detalleMixto?: { qr: number; efectivo: number };
}

export interface CrearEntregaPayload {
  ventaId?: string;
  clientName: string;
  clientPhone: string;
  sistemaLente: SistemaLente;
  materialName: string;
  frameName: string;
  total: number;
  montoPagado: number;
  fechaVenta: string;
  fechaEntregaEstimada: string;
  vendedor: string;
  registradoPor: string;
  tiendaId: string;
  tiendaNombre: string;
  tiendaCelular?: string;
  medidas?: MedidasEntrega;
  accesorios?: AccesoriosEntrega;
}

// ============================================
// FUNCIONES DE UTILIDAD
// ============================================

const getToken = (): string | null => {
  return localStorage.getItem("opticavision_token");
};

const getNegocioId = (): string | null => {
  try {
    const negocioId = localStorage.getItem("negocioId");
    if (negocioId) {
      return negocioId;
    }
    
    const userStr = localStorage.getItem("opticavision_user");
    if (!userStr) return null;
    const user = JSON.parse(userStr);
    
    const negocioIdFromUser = user?.negocioId || 
                              user?.stores?.[0]?.id_negocio || 
                              null;
    
    if (negocioIdFromUser) {
      localStorage.setItem("negocioId", String(negocioIdFromUser));
      return String(negocioIdFromUser);
    }
    
    return null;
  } catch (error) {
    console.error("Error getting negocioId:", error);
    return null;
  }
};

// ============================================
// API FUNCTIONS
// ============================================

const formatCalendarDate = (date: Date): string => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export const getEntregas = async (
  soloPendientes?: boolean,
  tiendaId?: string,
  dateFilter?: DateFilterParams
): Promise<EntregasResponse> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

   

    if (!negocioId) {
      console.warn("⚠️ No negocioId found");
      return { pendientes: [], entregadas: [] };
    }

    const params = new URLSearchParams();
    params.append('negocioId', negocioId);
    
    if (soloPendientes) {
      params.append('pendientes', 'true');
    }
    
    if (tiendaId && tiendaId !== "todas") {
      params.append('tiendaId', String(tiendaId));
    }

    // Añadir filtros de fecha
    if (dateFilter) {
      params.append('dateFilterType', dateFilter.dateFilterType);
      if (dateFilter.includeHistoricalPending) params.append('includeHistoricalPending', 'true');
      
      if (dateFilter.specificDate) {
        params.append('specificDate', formatCalendarDate(dateFilter.specificDate));
      }
      if (dateFilter.startDate) {
        params.append('startDate', formatCalendarDate(dateFilter.startDate));
      }
      if (dateFilter.endDate) {
        params.append('endDate', formatCalendarDate(dateFilter.endDate));
      }
    }

    const response = await axios.get(`${API_URL}/entregas-pendientes?${params.toString()}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    return response.data?.data || { pendientes: [], entregadas: [] };
  } catch (error: any) {
    console.error("Error fetching entregas:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los datos");
  }
};

export const getEntregaById = async (id: string): Promise<Entrega | null> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      console.warn("⚠️ No negocioId found");
      return null;
    }

    const response = await axios.get(`${API_URL}/entregas-pendientes/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    return response.data?.data || null;
  } catch (error: any) {
    console.error("Error fetching entrega:", error.response?.data || error.message);
    return null;
  }
};

export const getEntregaByVentaId = async (ventaId: string): Promise<Entrega | null> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      console.warn("⚠️ No negocioId found");
      return null;
    }

    const response = await axios.get(`${API_URL}/entregas-pendientes/venta/${ventaId}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    return response.data?.data || null;
  } catch (error: any) {
    console.error("Error fetching entrega by ventaId:", error.response?.data || error.message);
    return null;
  }
};

export const crearEntrega = async (payload: CrearEntregaPayload): Promise<Entrega> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }

    const response = await axios.post(
      `${API_URL}/entregas-pendientes`,
      { ...payload, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error creating entrega:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudo crear la entrega");
  }
};

export const actualizarEntrega = async (id: string, payload: Partial<CrearEntregaPayload>): Promise<Entrega> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }

    const response = await axios.patch(
      `${API_URL}/entregas-pendientes/${id}`,
      { ...payload, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error updating entrega:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudo actualizar la entrega");
  }
};

// Con `pago`, el cobro y la entrega se guardan juntos: o ambos o ninguno.
export const marcarEntregado = async (
  id: string,
  pago?: RegistrarPagoPayload,
  accesorios: { idLente: string; franelaId: string; estucheId: string }[] = []
): Promise<Entrega> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }

    const response = await axios.patch(
      `${API_URL}/entregas-pendientes/${id}/entregar`,
      { negocioId, pago, accesorios },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error marking entrega as delivered:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudo marcar la entrega como entregada");
  }
};

export const registrarPago = async (
  id: string,
  pago: RegistrarPagoPayload,
  registradoPor: string
): Promise<Entrega> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }

    const response = await axios.post(
      `${API_URL}/entregas-pendientes/${id}/pagos`,
      { ...pago, registradoPor, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error registering payment:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudo registrar el pago");
  }
};

export const eliminarEntrega = async (id: string): Promise<void> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }

    await axios.delete(`${API_URL}/entregas-pendientes/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });
  } catch (error: any) {
    console.error("Error deleting entrega:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudo eliminar la entrega");
  }
};

export const getEstadisticasEntregas = async (tiendaId?: string): Promise<{
  pendientes: number;
  entregados: number;
  total: number;
}> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      console.warn("⚠️ No negocioId found");
      return { pendientes: 0, entregados: 0, total: 0 };
    }

    const params = new URLSearchParams();
    params.append('negocioId', negocioId);
    
    if (tiendaId && tiendaId !== "todas") {
      params.append('tiendaId', String(tiendaId));
    }

    const response = await axios.get(`${API_URL}/entregas-pendientes/estadisticas?${params.toString()}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    return response.data?.data || { pendientes: 0, entregados: 0, total: 0 };
  } catch (error: any) {
    console.error("Error fetching estadisticas:", error.response?.data || error.message);
    return { pendientes: 0, entregados: 0, total: 0 };
  }
};

// ============================================
// HOOKS
// ============================================

import { useSyncExternalStore } from "react";

interface EntregasState {
  pendientes: Entrega[];
  entregadas: Entrega[];
}

let refreshSequence = 0;
let state: EntregasState = { pendientes: [], entregadas: [] };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot() {
  return state;
}

export function useEntregas() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useEntregasPendientes() {
  const data = useEntregas();
  return data.pendientes;
}

export function useEntregasEntregadas() {
  const data = useEntregas();
  return data.entregadas;
}

export function useEntregaByVentaId(ventaId?: string | null): Entrega | undefined {
  const data = useEntregas();
  if (!ventaId) return undefined;
  const todas = [...data.pendientes, ...data.entregadas];
  return todas.find((e) => e.ventaId === ventaId);
}

export const refreshEntregasState = async (tiendaId?: string, dateFilter?: DateFilterParams): Promise<void> => {
  try {
    const sequence = ++refreshSequence;
    const data = await getEntregas(false, tiendaId, dateFilter);
    if (sequence !== refreshSequence) return;
    state = data;
    emit();
  } catch (error) {
    console.error("Error refreshing entregas state:", error);
    throw error;
  }
};

export const initEntregasState = async (tiendaId?: string): Promise<void> => {
  await refreshEntregasState(tiendaId, { dateFilterType: "today", includeHistoricalPending: true });
};

export const resetMockEntregas = (): void => {
  refreshSequence++;
  state = { pendientes: [], entregadas: [] };
  emit();
};