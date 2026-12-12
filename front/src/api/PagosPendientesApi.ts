// src/api/PagosPendientesApi.ts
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
}

export interface PagosResponse {
  conSaldo: Entrega[];
  completos: Entrega[];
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

// ============================================
// FUNCIONES DE UTILIDAD
// ============================================

// Los calendarios seleccionan un día civil, no un instante UTC.
const calendarDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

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
// NORMALIZADOR DE ENTREGAS
// Asegura que todos los campos (especialmente
// registradoPor) lleguen siempre poblados a la
// vista y a la impresión / PDF.
// ============================================

const pickString = (...values: any[]): string => {
  for (const v of values) {
    if (typeof v === "string" && v.trim() !== "") return v.trim();
    if (typeof v === "number") return String(v);
  }
  return "";
};

const normalizeRegistradoPor = (raw: any): string => {
  const valor = pickString(
    raw?.registradoPor,
    raw?.registrado_por,
    raw?.usuario_registro,        // ✅ AGREGADO: nombre que usa el SELECT
    raw?.usuarioRegistro,         // ✅ AGREGADO: variante camelCase
    raw?.usuario,
    raw?.usuarioNombre,
    raw?.nombreUsuario,
    raw?.vendedor,
    raw?.vendedorNombre,
    raw?.createdBy,
    raw?.created_by,
    raw?.creadoPor,
    raw?.elaboradoPor, 
    raw?.userName,
    raw?.user?.name,
    raw?.user?.nombre,
    raw?.usuario?.name,
    raw?.usuario?.nombre
  );
  return valor || "No registrado";
};

const normalizePago = (p: any): PagoRegistro => {
  return {
    monto: Number(p?.monto ?? 0),
    metodo: (p?.metodo ?? "Efectivo") as PagoRegistro["metodo"],
    fecha: pickString(p?.fecha, p?.fechaPago, p?.createdAt, p?.created_at),
    registradoPor:
      pickString(
        p?.registradoPor,
        p?.registrado_por,
        p?.usuario,
        p?.usuarioNombre,
        p?.nombreUsuario,
        p?.createdBy,
        p?.created_by,
        p?.user?.name,
        p?.user?.nombre
      ) || "No registrado",
    detalleMixto: p?.detalleMixto ?? p?.detalle_mixto ?? undefined,
  };
};

const normalizeEntrega = (raw: any): Entrega => {
  if (!raw) {
    return null as unknown as Entrega;
  }

  const fechaVentaRaw =
    raw?.fechaVentaRaw ??
    raw?.fecha_venta_raw ??
    raw?.fechaVentaISO ??
    raw?.fechaVentaIso ??
    raw?.createdAt ??
    raw?.created_at ??
    undefined;

  const fechaVenta =
    pickString(
      raw?.fechaVenta,
      raw?.fecha_venta,
      raw?.fecha,
      raw?.createdAt,
      raw?.created_at
    ) || "";

  const pagosRaw = Array.isArray(raw?.pagos)
    ? raw.pagos
    : Array.isArray(raw?.pagosRegistrados)
    ? raw.pagosRegistrados
    : Array.isArray(raw?.payments)
    ? raw.payments
    : [];

  return {
    id: pickString(raw?.id, raw?._id, raw?.entregaId),
    ventaId:
      pickString(raw?.ventaId, raw?.venta_id, raw?.idVenta, raw?.saleId) ||
      undefined,
    clientName: pickString(raw?.clientName, raw?.cliente, raw?.nombreCliente, raw?.client?.name) || "",
    clientPhone: pickString(raw?.clientPhone, raw?.telefono, raw?.celular, raw?.client?.phone) || "",
    sistemaLente: (raw?.sistemaLente ?? raw?.tipoLente ?? raw?.sistema_lente ?? "Lejos") as SistemaLente,
    materialName: pickString(raw?.materialName, raw?.material, raw?.organico) || "",
    frameName: pickString(raw?.frameName, raw?.montura, raw?.armazon) || "",
    total: Number(raw?.total ?? raw?.montoTotal ?? raw?.monto_total ?? 0),
    montoPagado: Number(raw?.montoPagado ?? raw?.monto_pagado ?? raw?.pagado ?? 0),
    estadoEntrega: (raw?.estadoEntrega ?? raw?.estado_entrega ?? "Pendiente") as EstadoEntrega,
    estadoPago: (raw?.estadoPago ?? raw?.estado_pago ?? "Pendiente") as EstadoPago,
    fechaVenta,
    fechaVentaRaw: fechaVentaRaw ? String(fechaVentaRaw) : undefined,
    fechaEntregaEstimada: pickString(
      raw?.fechaEntregaEstimada,
      raw?.fecha_entrega_estimada,
      raw?.fechaEntrega
    ),
    vendedor:
      pickString(
        raw?.vendedor,
        raw?.vendedorNombre,
        raw?.registradoPor,
        raw?.usuario,
        raw?.usuarioNombre,
        raw?.createdBy
      ) || "No registrado",
    registradoPor: normalizeRegistradoPor(raw),
    pagos: pagosRaw.map(normalizePago),
    tiendaId: pickString(raw?.tiendaId, raw?.tienda_id, raw?.storeId),
    tiendaNombre: pickString(raw?.tiendaNombre, raw?.tienda_nombre, raw?.storeName),
    tiendaCelular: pickString(raw?.tiendaCelular, raw?.tienda_celular, raw?.tiendaTelefono),
    medidas: raw?.medidas ?? undefined,
    accesorios: raw?.accesorios ?? undefined,
  };
};

const normalizePagosResponse = (data: any): PagosResponse => {
  if (!data) return { conSaldo: [], completos: [] };

  const conSaldoRaw = Array.isArray(data?.conSaldo) ? data.conSaldo : [];
  const completosRaw = Array.isArray(data?.completos) ? data.completos : [];

  return {
    conSaldo: conSaldoRaw.map(normalizeEntrega).filter(Boolean),
    completos: completosRaw.map(normalizeEntrega).filter(Boolean),
  };
};

// ============================================
// API FUNCTIONS
// ============================================

export const getEntregasConSaldo = async (
  tiendaId?: string,
  dateFilter?: DateFilterParams
): Promise<PagosResponse> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    console.log("🔍 getEntregasConSaldo - negocioId:", negocioId, "tiendaId:", tiendaId, "dateFilter:", dateFilter);

    if (!negocioId) {
      console.warn("⚠️ No negocioId found");
      return { conSaldo: [], completos: [] };
    }

    const params = new URLSearchParams();
    params.append('negocioId', negocioId);
    
    if (tiendaId && tiendaId !== "todas") {
      params.append('tiendaId', String(tiendaId));
    }

    if (dateFilter) {
      params.append('dateFilterType', dateFilter.dateFilterType);
      if (dateFilter.includeHistoricalPending) params.append('includeHistoricalPending', 'true');
      
      if (dateFilter.specificDate) {
        params.append('specificDate', calendarDate(dateFilter.specificDate));
      }
      if (dateFilter.startDate) {
        params.append('startDate', calendarDate(dateFilter.startDate));
      }
      if (dateFilter.endDate) {
        params.append('endDate', calendarDate(dateFilter.endDate));
      }
    }

    const response = await axios.get(`${API_URL}/pagos-pendientes/con-saldo?${params.toString()}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    return normalizePagosResponse(response.data?.data);
  } catch (error: any) {
    console.error("Error fetching entregas con saldo:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los datos");
  }
};

export const getEntregas = async (
  tiendaId?: string,
  dateFilter?: DateFilterParams
): Promise<PagosResponse> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      console.warn("⚠️ No negocioId found");
      return { conSaldo: [], completos: [] };
    }

    const params = new URLSearchParams();
    params.append('negocioId', negocioId);
    
    if (tiendaId && tiendaId !== "todas") {
      params.append('tiendaId', String(tiendaId));
    }

    if (dateFilter) {
      params.append('dateFilterType', dateFilter.dateFilterType);
      if (dateFilter.includeHistoricalPending) params.append('includeHistoricalPending', 'true');
      
      if (dateFilter.specificDate) {
        params.append('specificDate', calendarDate(dateFilter.specificDate));
      }
      if (dateFilter.startDate) {
        params.append('startDate', calendarDate(dateFilter.startDate));
      }
      if (dateFilter.endDate) {
        params.append('endDate', calendarDate(dateFilter.endDate));
      }
    }

    const response = await axios.get(`${API_URL}/pagos-pendientes?${params.toString()}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    return normalizePagosResponse(response.data?.data);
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

    const response = await axios.get(`${API_URL}/pagos-pendientes/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    const raw = response.data?.data;
    return raw ? normalizeEntrega(raw) : null;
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

    const response = await axios.get(`${API_URL}/pagos-pendientes/venta/${ventaId}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    const raw = response.data?.data;
    return raw ? normalizeEntrega(raw) : null;
  } catch (error: any) {
    console.error("Error fetching entrega by ventaId:", error.response?.data || error.message);
    return null;
  }
};

export const getHistorialPagos = async (id: string): Promise<PagoRegistro[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      console.warn("⚠️ No negocioId found");
      return [];
    }

    const response = await axios.get(`${API_URL}/pagos-pendientes/${id}/pagos?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    const raw = response.data?.data;
    return Array.isArray(raw) ? raw.map(normalizePago) : [];
  } catch (error: any) {
    console.error("Error fetching historial pagos:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudo cargar el historial de pagos");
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
      `${API_URL}/pagos-pendientes/${id}/pagos`,
      { ...pago, registradoPor, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );

    return normalizeEntrega(response.data.data);
  } catch (error: any) {
    console.error("Error registering payment:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || "No se pudo registrar el pago");
  }
};

export const getEstadisticasPagos = async (tiendaId?: string): Promise<{
  pendientes: number;
  parciales: number;
  saldoTotal: number;
}> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) {
      console.warn("⚠️ No negocioId found");
      return { pendientes: 0, parciales: 0, saldoTotal: 0 };
    }

    const params = new URLSearchParams();
    params.append('negocioId', negocioId);
    
    if (tiendaId && tiendaId !== "todas") {
      params.append('tiendaId', String(tiendaId));
    }

    const response = await axios.get(`${API_URL}/pagos-pendientes/estadisticas?${params.toString()}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });

    return response.data?.data || { pendientes: 0, parciales: 0, saldoTotal: 0 };
  } catch (error: any) {
    console.error("Error fetching estadisticas pagos:", error.response?.data || error.message);
    return { pendientes: 0, parciales: 0, saldoTotal: 0 };
  }
};

// ============================================
// HOOKS
// ============================================

import { useSyncExternalStore } from "react";

interface PagosState {
  conSaldo: Entrega[];
  completos: Entrega[];
}

let refreshSequence = 0;
let state: PagosState = { conSaldo: [], completos: [] };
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

export function useEntregasConSaldo() {
  const data = useEntregas();
  return data.conSaldo;
}

export function useEntregasCompletas() {
  const data = useEntregas();
  return data.completos;
}

export function useEntregaByVentaId(ventaId?: string | null): Entrega | undefined {
  const data = useEntregas();
  if (!ventaId) return undefined;
  const todas = [...data.conSaldo, ...data.completos];
  return todas.find((e) => e.ventaId === ventaId);
}

export const refreshEntregasState = async (tiendaId?: string, dateFilter?: DateFilterParams): Promise<void> => {
  try {
    const sequence = ++refreshSequence;
    const data = await getEntregas(tiendaId, dateFilter);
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

export const refreshAfterPago = async (entregaId: string, tiendaId?: string): Promise<void> => {
  try {
    const updated = await getEntregaById(entregaId);
    if (updated) {
      // Actualizar en el estado
      const newState = { ...state };
      
      // Buscar en conSaldo
      const indexConSaldo = newState.conSaldo.findIndex(e => e.id === entregaId);
      if (indexConSaldo !== -1) {
        // Si el pago está completo, mover a completos
        if (updated.estadoPago === "Completo") {
          newState.conSaldo.splice(indexConSaldo, 1);
          newState.completos.push(updated);
        } else {
          newState.conSaldo[indexConSaldo] = updated;
        }
      } else {
        // Buscar en completos
        const indexCompletos = newState.completos.findIndex(e => e.id === entregaId);
        if (indexCompletos !== -1) {
          // Si ya no está completo, mover a conSaldo
          if (updated.estadoPago !== "Completo") {
            newState.completos.splice(indexCompletos, 1);
            newState.conSaldo.push(updated);
          } else {
            newState.completos[indexCompletos] = updated;
          }
        } else {
          // No estaba en el estado, agregar
          if (updated.estadoPago === "Completo") {
            newState.completos.push(updated);
          } else {
            newState.conSaldo.push(updated);
          }
        }
      }
      
      state = newState;
      emit();
    } else {
      await refreshEntregasState(tiendaId);
    }
  } catch (error) {
    console.error("Error refreshing after pago:", error);
    await refreshEntregasState(tiendaId);
  }
};