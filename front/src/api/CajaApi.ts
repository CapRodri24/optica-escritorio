// src/api/CajaApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface Movement {
  idmovimiento_caja: string;
  tipo: 'ingreso' | 'egreso' | 'apertura' | 'cierre';
  monto: number;
  monto_anterior?: number;
  monto_nuevo?: number;
  descripcion: string;
  fecha: string;
  usuario_username: string;
  ventaId?: string | null;
  codigo_pedido?: string | null;
}

export interface CashBox {
  idcaja: string;
  total: number;
  estado: 'abierta' | 'cerrada';
}

export interface TodayTotals {
  ingresos: number;
  egresos: number;
  total_movimientos: number;
}

export interface CashStats {
  totalCaja: number;
  ingresosHoy: number;
  egresosHoy: number;
  movimientosHoy: number;
  estado: 'abierta' | 'cerrada';
}

export interface RegisterMovementData {
  tipo: 'ingreso' | 'egreso';
  monto: number;
  descripcion: string;
  tiendaId?: string;
  usuario_username?: string;
  ventaId?: string;
}

export interface OpenCashData {
  monto: number;
  tiendaId?: string;
  usuario_username?: string;
}

export interface CloseCashData {
  monto: number;
  tiendaId?: string;
  usuario_username?: string;
  /** Cierre del día: se guarda el arqueo con el efectivo contado. */
  cierreDelDia?: boolean;
  efectivoEntregado?: number;
  motivoDiferencia?: string;
}

export interface Arqueo {
  id?: string;
  fecha: string;
  ingresos: { concepto: string; monto: number }[];
  egresos: { concepto: string; monto: number }[];
  totalIngresos: number;
  totalEgresos: number;
  saldoTotal: number;
  qr: number;
  detalleQr: { codigo: string; monto: number }[];
  efectivoEntregado?: number;
  totalEntregado?: number;
  diferencia?: number;
  motivoDiferencia?: string;
  usuario?: string;
  estado?: "VIGENTE" | "ANULADO";
}

export interface FiltrosMovimientos {
  filterType?: 'today' | 'yesterday' | 'week' | 'month' | 'specific' | 'range';
  specificDate?: string;
  startDate?: string;
  endDate?: string;
  tiendaId?: string;
  sortOrder?: 'asc' | 'desc';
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

// ============================================
// API FUNCTIONS
// ============================================

export const getCashBox = async (tiendaId?: string): Promise<CashBox> => {
  try {
    const params = new URLSearchParams();
    if (tiendaId) params.append('tiendaId', tiendaId);
    
    const response = await axios.get(
      `${API_URL}/caja/estado?${params.toString()}`,
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return {
        idcaja: response.data.idcaja,
        total: response.data.total,
        estado: response.data.estado
      };
    }
    throw new Error(response.data.message || "Error al obtener la caja");
  } catch (error: any) {
    console.error("Error fetching cash box:", error);
    throw new Error(error.response?.data?.message || "No se pudo obtener el estado de la caja");
  }
};

export const getMovimientos = async (filtros: FiltrosMovimientos): Promise<Movement[]> => {
  try {
    const params = new URLSearchParams();
    if (filtros.tiendaId) params.append('tiendaId', filtros.tiendaId);
    if (filtros.filterType) params.append('filterType', filtros.filterType);
    if (filtros.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros.startDate) params.append('startDate', filtros.startDate);
    if (filtros.endDate) params.append('endDate', filtros.endDate);
    if (filtros.sortOrder) params.append('sortOrder', filtros.sortOrder);

    const response = await axios.get(
      `${API_URL}/caja/movimientos?${params.toString()}`,
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return response.data.movimientos || [];
    }
    throw new Error(response.data.message || "Error al obtener movimientos");
  } catch (error: any) {
    console.error("Error fetching movements:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los movimientos");
  }
};

export const getTodayTotals = async (tiendaId?: string): Promise<TodayTotals> => {
  try {
    const params = new URLSearchParams();
    if (tiendaId) params.append('tiendaId', tiendaId);
    
    const response = await axios.get(
      `${API_URL}/caja/totales-hoy?${params.toString()}`,
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return {
        ingresos: response.data.ingresos || 0,
        egresos: response.data.egresos || 0,
        total_movimientos: response.data.total_movimientos || 0
      };
    }
    throw new Error(response.data.message || "Error al obtener totales");
  } catch (error: any) {
    console.error("Error fetching today totals:", error);
    throw new Error(error.response?.data?.message || "No se pudieron calcular los totales del día");
  }
};

export const getCashStats = async (tiendaId?: string): Promise<CashStats> => {
  try {
    const params = new URLSearchParams();
    if (tiendaId) params.append('tiendaId', tiendaId);
    
    const response = await axios.get(
      `${API_URL}/caja/stats?${params.toString()}`,
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return {
        totalCaja: response.data.totalCaja || 0,
        ingresosHoy: response.data.ingresosHoy || 0,
        egresosHoy: response.data.egresosHoy || 0,
        movimientosHoy: response.data.movimientosHoy || 0,
        estado: response.data.estado || 'cerrada'
      };
    }
    throw new Error(response.data.message || "Error al obtener estadísticas");
  } catch (error: any) {
    console.error("Error fetching cash stats:", error);
    throw new Error(error.response?.data?.message || "No se pudieron obtener las estadísticas de caja");
  }
};

export const registerMovement = async (data: RegisterMovementData): Promise<Movement> => {
  try {
    const response = await axios.post(
      `${API_URL}/caja/movimiento`,
      data,
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return response.data.movimiento;
    }
    throw new Error(response.data.message || "Error al registrar movimiento");
  } catch (error: any) {
    console.error("Error registering movement:", error);
    throw new Error(error.response?.data?.message || "No se pudo registrar el movimiento");
  }
};

export const openCash = async (data: OpenCashData): Promise<{ caja: CashBox; movimiento: Movement }> => {
  try {
    const response = await axios.post(
      `${API_URL}/caja/abrir`,
      {
        monto: data.monto ?? 0,
        tiendaId: data.tiendaId
      },
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return {
        caja: {
          idcaja: response.data.caja.id_caja,
          total: response.data.caja.total,
          estado: response.data.caja.estado
        },
        movimiento: response.data.movimiento
      };
    }
    throw new Error(response.data.message || "Error al abrir la caja");
  } catch (error: any) {
    console.error("Error opening cash:", error);
    throw new Error(error.response?.data?.message || "No se pudo abrir la caja");
  }
};

export const closeCash = async (data: CloseCashData): Promise<{ caja: CashBox; movimiento: Movement; arqueo?: Arqueo | null }> => {
  try {
    const response = await axios.post(
      `${API_URL}/caja/cerrar`,
      {
        monto: data.monto ?? 0,
        tiendaId: data.tiendaId,
        cierreDelDia: !!data.cierreDelDia,
        efectivoEntregado: data.efectivoEntregado,
        motivoDiferencia: data.motivoDiferencia,
      },
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return {
        caja: {
          idcaja: response.data.caja.id_caja,
          total: response.data.caja.total,
          estado: response.data.caja.estado
        },
        movimiento: response.data.movimiento,
        arqueo: response.data.arqueo || null,
      };
    }
    throw new Error(response.data.message || "Error al cerrar la caja");
  } catch (error: any) {
    console.error("Error closing cash:", error);
    throw new Error(error.response?.data?.message || "No se pudo cerrar la caja");
  }
};

export const getMovementTypes = async (): Promise<{ value: string; label: string }[]> => {
  try {
    const response = await axios.get(
      `${API_URL}/caja/tipos-movimiento`,
      getAuthHeaders()
    );
    
    if (response.data.success) {
      return response.data.tipos || [];
    }
    return [];
  } catch (error) {
    console.error("Error fetching movement types:", error);
    return [
      { value: 'ingreso', label: 'Ingreso' },
      { value: 'egreso', label: 'Egreso' }
    ];
  }
};
/** Arqueo del día (guardado si ya se hizo; si no, el cálculo). Otros días: solo administrador. */
export const getArqueo = async (tiendaId: string, fecha?: string): Promise<{ hecho: boolean; arqueo: Arqueo }> => {
  try {
    const response = await axios.get(`${API_URL}/caja/arqueo`, {
      ...getAuthHeaders(),
      params: { tiendaId, fecha },
    });
    return response.data.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.message || "No se pudo obtener el arqueo");
  }
};

/** El administrador anula un arqueo hecho por error; ese día vuelve a quedar sin arqueo. */
export const anularArqueo = async (id: string, motivo: string): Promise<void> => {
  try {
    await axios.post(`${API_URL}/caja/arqueo/${id}/anular`, { motivo }, getAuthHeaders());
  } catch (error: any) {
    throw new Error(error.response?.data?.message || "No se pudo anular el arqueo");
  }
};
