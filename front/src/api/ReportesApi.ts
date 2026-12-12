// src/api/ReportesApi.ts
import axios from "axios";
import { socketService } from "../services/socketService";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface ProductoVenta {
  nombre: string;
  cantidad: number;
  precio: number;
}

export interface Venta {
  id: string;
  fecha: string;
  total: number;
  metodoPago: "qr" | "efectivo" | "mixto";
  cliente: string;
  categoria: string;
  productos: ProductoVenta[];
  tiendaId?: string;
  usuarioId?: string;
}

export interface MovimientoStock {
  id: number;
  fecha: string;
  producto: string;
  cantidad: number;
  stockAnterior: number;
  stockNuevo: number;
  usuario: string;
  sucursal: string;
  tiendaId?: string;
  productoId?: string;
  tipo?: 'ENTRADA' | 'SALIDA';
  /** AJUSTE, INGRESO, VENTA, ENTREGA, ANULACION o TRANSFERENCIA */
  motivo?: string;
  codigoPedido?: string;
}

export interface ResumenReporte {
  total_ventas: number;
  cantidad_ventas: number;
  ganancia_neta: number;
  productos_vendidos: number;
  clientes_atendidos: number;
}

export interface VentasPorMes {
  mes: string;
  ventas: number;
  ganancia: number;
}

export interface VentasPorCategoria {
  nombre_categoria: string;
  total_venta: number;
  porcentaje: number;
}

export interface ProductoVendido {
  id_producto: string;
  nombre: string;
  cantidad_vendida: number;
  ganancia: number;
  total_venta: number;
}

export interface ClienteFrecuente {
  nombre: string;
  visitas: number;
  ultimaCompra: string;
}

export interface MetodoPagoData {
  name: string;
  value: number;
}

export interface FiltrosReportes {
  filterType?: 'today' | 'yesterday' | 'week' | 'month' | 'specific' | 'range';
  specificDate?: string;
  startDate?: string;
  endDate?: string;
  tiendaId?: string;
}

export interface FiltrosMovimientosStock {
  filterType?: 'today' | 'yesterday' | 'week' | 'month' | 'specific' | 'range';
  specificDate?: string;
  startDate?: string;
  endDate?: string;
  producto?: string;
  usuario?: string;
  searchTerm?: string;
  tiendaId?: string;
  tipo?: 'ENTRADA' | 'SALIDA';
}

export interface ReporteCompleto {
  resumen: ResumenReporte;
  ventas_por_mes: VentasPorMes[];
  ventas_por_categoria: VentasPorCategoria[];
  productos_mas_vendidos: ProductoVendido[];
  productos_menos_vendidos: ProductoVendido[];
  clientes_frecuentes: ClienteFrecuente[];
  ventas_por_metodo_pago: MetodoPagoData[];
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
// ASEGURAR CONEXIÓN WEBSOCKET
// ============================================

const ensureSocketConnection = () => {
  if (!socketService.isConnectedToSocket()) {
    socketService.connect();
  }
};

// ============================================
// API FUNCTIONS
// ============================================

/**
 * Obtener reporte completo con todos los datos
 */
export const getReporteCompleto = async (filtros?: FiltrosReportes): Promise<ReporteCompleto> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);

    const response = await axios.get(
      `${API_URL}/reportes/completo?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return {
        resumen: response.data.resumen,
        ventas_por_mes: response.data.ventas_por_mes || [],
        ventas_por_categoria: response.data.ventas_por_categoria || [],
        productos_mas_vendidos: response.data.productos_mas_vendidos || [],
        productos_menos_vendidos: response.data.productos_menos_vendidos || [],
        clientes_frecuentes: response.data.clientes_frecuentes || [],
        ventas_por_metodo_pago: response.data.ventas_por_metodo_pago || []
      };
    }
    throw new Error(response.data.message || "Error al obtener el reporte");
  } catch (error: any) {
    console.error("Error fetching report:", error);
    throw new Error(error.response?.data?.message || "No se pudo cargar el reporte");
  }
};

/**
 * Obtener solo el resumen de ventas
 */
export const getResumenVentas = async (filtros?: FiltrosReportes): Promise<ResumenReporte> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);

    const response = await axios.get(
      `${API_URL}/reportes/resumen?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data;
    }
    throw new Error(response.data.message || "Error al obtener el resumen");
  } catch (error: any) {
    console.error("Error fetching sales summary:", error);
    throw new Error(error.response?.data?.message || "No se pudo cargar el resumen de ventas");
  }
};

/**
 * Obtener ventas por mes
 */
export const getVentasPorMes = async (filtros?: FiltrosReportes): Promise<VentasPorMes[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);

    const response = await axios.get(
      `${API_URL}/reportes/ventas-por-mes?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.ventas_por_mes || [];
    }
    throw new Error(response.data.message || "Error al obtener ventas por mes");
  } catch (error: any) {
    console.error("Error fetching monthly sales:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar las ventas mensuales");
  }
};

/**
 * Obtener ventas por categoría
 */
export const getVentasPorCategoria = async (filtros?: FiltrosReportes): Promise<VentasPorCategoria[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);

    const response = await axios.get(
      `${API_URL}/reportes/ventas-por-categoria?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.ventas_por_categoria || [];
    }
    throw new Error(response.data.message || "Error al obtener ventas por categoría");
  } catch (error: any) {
    console.error("Error fetching category sales:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar las ventas por categoría");
  }
};

/**
 * Obtener productos más vendidos
 */
export const getTopProductos = async (filtros?: FiltrosReportes): Promise<ProductoVendido[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);

    const response = await axios.get(
      `${API_URL}/reportes/top-productos?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.productos_mas_vendidos || [];
    }
    throw new Error(response.data.message || "Error al obtener productos más vendidos");
  } catch (error: any) {
    console.error("Error fetching top products:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los productos más vendidos");
  }
};

/**
 * Obtener productos menos vendidos
 */
export const getBottomProductos = async (filtros?: FiltrosReportes): Promise<ProductoVendido[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);

    const response = await axios.get(
      `${API_URL}/reportes/bottom-productos?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.productos_menos_vendidos || [];
    }
    throw new Error(response.data.message || "Error al obtener productos menos vendidos");
  } catch (error: any) {
    console.error("Error fetching bottom products:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los productos menos vendidos");
  }
};

/**
 * Obtener clientes frecuentes
 */
export const getClientesFrecuentes = async (filtros?: FiltrosReportes): Promise<ClienteFrecuente[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);

    const response = await axios.get(
      `${API_URL}/reportes/clientes-frecuentes?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.clientes_frecuentes || [];
    }
    throw new Error(response.data.message || "Error al obtener clientes frecuentes");
  } catch (error: any) {
    console.error("Error fetching frequent customers:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los clientes frecuentes");
  }
};

/**
 * Obtener métodos de pago
 */
export const getMetodosPago = async (filtros?: FiltrosReportes): Promise<MetodoPagoData[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);

    const response = await axios.get(
      `${API_URL}/reportes/metodos-pago?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.ventas_por_metodo_pago || [];
    }
    throw new Error(response.data.message || "Error al obtener métodos de pago");
  } catch (error: any) {
    console.error("Error fetching payment methods:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los métodos de pago");
  }
};

/**
 * Obtener movimientos de stock con filtros
 */
export const getMovimientosStock = async (filtros?: FiltrosMovimientosStock): Promise<MovimientoStock[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    if (filtros?.filterType) params.append('filterType', filtros.filterType);
    if (filtros?.specificDate) params.append('specificDate', filtros.specificDate);
    if (filtros?.startDate) params.append('startDate', filtros.startDate);
    if (filtros?.endDate) params.append('endDate', filtros.endDate);
    if (filtros?.producto) params.append('producto', filtros.producto);
    if (filtros?.usuario) params.append('usuario', filtros.usuario);
    if (filtros?.searchTerm) params.append('searchTerm', filtros.searchTerm);
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);
    if (filtros?.tipo) params.append('tipo', filtros.tipo);

    const response = await axios.get(
      `${API_URL}/reportes/movimientos-stock?${params.toString()}`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.movimientos || [];
    }
    throw new Error(response.data.message || "Error al obtener movimientos de stock");
  } catch (error: any) {
    console.error("Error fetching stock movements:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar los movimientos de stock");
  }
};

/**
 * Obtener productos únicos para filtros
 */
export const getProductosUnicos = async (): Promise<string[]> => {
  try {
    ensureSocketConnection();

    const response = await axios.get(
      `${API_URL}/reportes/productos-unicos`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.productos || [];
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching unique products:", error);
    return [];
  }
};

/**
 * Obtener usuarios únicos para filtros
 */
export const getUsuariosUnicos = async (): Promise<string[]> => {
  try {
    ensureSocketConnection();

    const response = await axios.get(
      `${API_URL}/reportes/usuarios-unicos`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.usuarios || [];
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching unique users:", error);
    return [];
  }
};

/**
 * Obtener opciones de filtro de fecha
 */
export const getDateFilterOptions = async (): Promise<{ value: string; label: string }[]> => {
  try {
    ensureSocketConnection();

    const response = await axios.get(
      `${API_URL}/reportes/date-filter-options`,
      getAuthHeaders()
    );

    if (response.data.success) {
      return response.data.options || [];
    }
    return [];
  } catch (error: any) {
    console.error("Error fetching date filter options:", error);
    return [
      { value: 'today', label: 'Hoy' },
      { value: 'yesterday', label: 'Ayer' },
      { value: 'week', label: 'Esta semana' },
      { value: 'month', label: 'Este mes' },
      { value: 'specific', label: 'Fecha específica' },
      { value: 'range', label: 'Rango de fechas' }
    ];
  }
};