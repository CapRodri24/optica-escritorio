// src/api/HistorialVentasApi.ts
import axios from "axios";
import { socketService } from "../services/socketService";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface LenteVenta {
  id: string;
  tipo: string;
  organico: string;
  frame: string;
  franela: string;
  estuche: string;
  total: number;
}

export interface ProductoAdicionalVenta {
  nombre: string;
  cantidad: number;
  total: number;
}

export interface Venta {
  id: string;
  codigoVenta: string;
  fecha: string;
  usuario: string;
  metodoPago: "efectivo" | "qr" | "mixto";
  subtotal: number;
  descuento: number;
  motivoDescuento: string;
  total: number;
  clientName: string;
  clienteCelular?: string;
  tiendaCelular?: string;
  tiendaId: string;
  pagoEfectivo: number;
  pagoQR: number;
  lentes: LenteVenta[];
  productosAdicionales: ProductoAdicionalVenta[];
  // Para reimprimir igual que al vender:
  tiendaNombre?: string;
  tiendaTelefonoFijo?: string;
  pagadoPedido?: number;
  medidas?: import("@/lib/tickets").MedidasTicket | null;
  intermedio?: boolean;
  observacion?: string;
}

export interface SaleDetailItem {
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  esLente?: boolean;
  grupo?: string;
  esTotal?: boolean;
  esTituloLente?: boolean;
}

export interface SaleDetail {
  id: string;
  codigoVenta: string;
  fecha: string;
  usuario: string;
  subtotal: number;
  descuento: number;
  motivoDescuento: string;
  total: number;
  metodoPago: string;
  items: SaleDetailItem[];
  descripcionDescuento?: string;
  clientName: string;
  clienteCelular?: string;
  tiendaCelular?: string;
  tiendaId: string;
  pagoEfectivo: number;
  pagoQR: number;
}

export interface ClienteResumen {
  nombre: string;
  totalEfectivo: number;
  totalQR: number;
  totalMixto: number;
  totalGeneral: number;
}

export interface ResumenVentas {
  totalVentas: number;
  totalEfectivo: number;
  totalQR: number;
  totalMixto: number;
  cantidadVentas: number;
}

export interface Tienda {
  id: string;
  nombre: string;
  celular?: string;
}

export interface FiltrosVentas {
  dateFilterType?: string;
  specificDate?: string;
  startDate?: string;
  endDate?: string;
  selectedMetodoPago?: string;
  searchTerm?: string;
  tiendaId?: string;
  sortDirection?: "asc" | "desc";
  negocioId?: string;
}

// ============================================
// FUNCIÓN PARA OBTENER HEADERS CON TOKEN
// ============================================

const getHeaders = () => {
  const token = localStorage.getItem("opticavision_token");
  
  return {
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
      "Content-Type": "application/json",
    },
  };
};

// ============================================
// FUNCIÓN PARA OBTENER NEGOCIOID Y TIENDAID DEL STORE
// ============================================

const getStoreInfo = (): { negocioId: string; tiendaId: string } => {
  const negocioId = localStorage.getItem("negocioId") || "1";
  const tiendaId = localStorage.getItem("selected_tienda") || "todas";
  
  try {
    const userStr = localStorage.getItem("opticavision_user");
    if (userStr) {
      const user = JSON.parse(userStr);
      if (user.role === "Vendedor" || user.role === "Medidor") {
        const storeId = user.tiendaIds?.[0] || user.tiendaId;
        if (storeId) {
          return {
            negocioId: negocioId,
            tiendaId: storeId
          };
        }
      }
    }
  } catch (e) {
    // Ignorar error
  }
  
  return {
    negocioId: negocioId,
    tiendaId: tiendaId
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

export const getVentas = async (filtros?: FiltrosVentas): Promise<Venta[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    
    if (filtros?.dateFilterType && filtros.dateFilterType !== 'all') {
      params.append("dateFilterType", filtros.dateFilterType);
    }
    if (filtros?.specificDate) {
      params.append("specificDate", filtros.specificDate);
    }
    if (filtros?.startDate) {
      params.append("startDate", filtros.startDate);
    }
    if (filtros?.endDate) {
      params.append("endDate", filtros.endDate);
    }
    if (filtros?.selectedMetodoPago && filtros.selectedMetodoPago !== 'all') {
      params.append("selectedMetodoPago", filtros.selectedMetodoPago);
    }
    if (filtros?.searchTerm && filtros.searchTerm.trim() !== '') {
      params.append("searchTerm", filtros.searchTerm.trim());
    }
    
    const storeInfo = getStoreInfo();
    const tiendaIdFinal = filtros?.tiendaId || storeInfo.tiendaId;
    
    if (tiendaIdFinal && tiendaIdFinal !== 'todas') {
      params.append("tiendaId", tiendaIdFinal);
    }
    
    params.append("negocioId", storeInfo.negocioId);
    
    if (filtros?.sortDirection) {
      params.append("sortDirection", filtros.sortDirection);
    }

    const url = `${API_URL}/historial-ventas?${params.toString()}`;
    
    const response = await axios.get(url, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener ventas");
    }
  } catch (error: any) {
    console.error("Error fetching ventas:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar las ventas");
  }
};

export const getVentaById = async (id: string): Promise<SaleDetail | null> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    const storeInfo = getStoreInfo();
    params.append("negocioId", storeInfo.negocioId);
    
    if (storeInfo.tiendaId && storeInfo.tiendaId !== 'todas') {
      params.append("tiendaId", storeInfo.tiendaId);
    }
    
    const url = `${API_URL}/historial-ventas/${id}?${params.toString()}`;
    
    const response = await axios.get(url, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener la venta");
    }
  } catch (error: any) {
    console.error("Error fetching venta:", error);
    throw new Error(error.response?.data?.message || "No se pudo cargar la venta");
  }
};

export const getVentasByCodigo = async (codigoVenta: string): Promise<Venta[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    const storeInfo = getStoreInfo();
    params.append("negocioId", storeInfo.negocioId);
    
    if (storeInfo.tiendaId && storeInfo.tiendaId !== 'todas') {
      params.append("tiendaId", storeInfo.tiendaId);
    }
    
    const url = `${API_URL}/historial-ventas/codigo/${encodeURIComponent(codigoVenta)}?${params.toString()}`;
    
    const response = await axios.get(url, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener ventas por código");
    }
  } catch (error: any) {
    console.error("Error fetching ventas by codigo:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar las ventas");
  }
};

export const getVentasByCliente = async (clientName: string): Promise<Venta[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    const storeInfo = getStoreInfo();
    params.append("negocioId", storeInfo.negocioId);
    
    if (storeInfo.tiendaId && storeInfo.tiendaId !== 'todas') {
      params.append("tiendaId", storeInfo.tiendaId);
    }
    
    const url = `${API_URL}/historial-ventas/cliente/${encodeURIComponent(clientName)}?${params.toString()}`;
    
    const response = await axios.get(url, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener ventas del cliente");
    }
  } catch (error: any) {
    console.error("Error fetching ventas by cliente:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar las ventas del cliente");
  }
};

export const getResumenVentas = async (filtros?: FiltrosVentas): Promise<ResumenVentas> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    
    if (filtros?.dateFilterType && filtros.dateFilterType !== 'all') {
      params.append("dateFilterType", filtros.dateFilterType);
    }
    if (filtros?.specificDate) {
      params.append("specificDate", filtros.specificDate);
    }
    if (filtros?.startDate) {
      params.append("startDate", filtros.startDate);
    }
    if (filtros?.endDate) {
      params.append("endDate", filtros.endDate);
    }
    if (filtros?.selectedMetodoPago && filtros.selectedMetodoPago !== 'all') {
      params.append("selectedMetodoPago", filtros.selectedMetodoPago);
    }
    if (filtros?.searchTerm && filtros.searchTerm.trim() !== '') {
      params.append("searchTerm", filtros.searchTerm.trim());
    }
    
    const storeInfo = getStoreInfo();
    const tiendaIdFinal = filtros?.tiendaId || storeInfo.tiendaId;
    
    if (tiendaIdFinal && tiendaIdFinal !== 'todas') {
      params.append("tiendaId", tiendaIdFinal);
    }
    
    params.append("negocioId", storeInfo.negocioId);

    const url = `${API_URL}/historial-ventas/resumen?${params.toString()}`;
    
    const response = await axios.get(url, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener resumen de ventas");
    }
  } catch (error: any) {
    console.error("Error fetching resumen ventas:", error);
    throw new Error(error.response?.data?.message || "No se pudo calcular el resumen de ventas");
  }
};

export const getResumenClientes = async (
  filtros?: FiltrosVentas & { tipoFiltro?: "todos" | "efectivo" | "qr" | "mixto" }
): Promise<ClienteResumen[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    
    if (filtros?.dateFilterType && filtros.dateFilterType !== 'all') {
      params.append("dateFilterType", filtros.dateFilterType);
    }
    if (filtros?.specificDate) {
      params.append("specificDate", filtros.specificDate);
    }
    if (filtros?.startDate) {
      params.append("startDate", filtros.startDate);
    }
    if (filtros?.endDate) {
      params.append("endDate", filtros.endDate);
    }
    if (filtros?.selectedMetodoPago && filtros.selectedMetodoPago !== 'all') {
      params.append("selectedMetodoPago", filtros.selectedMetodoPago);
    }
    if (filtros?.searchTerm && filtros.searchTerm.trim() !== '') {
      params.append("searchTerm", filtros.searchTerm.trim());
    }
    if (filtros?.tipoFiltro) {
      params.append("tipoFiltro", filtros.tipoFiltro);
    }
    
    const storeInfo = getStoreInfo();
    const tiendaIdFinal = filtros?.tiendaId || storeInfo.tiendaId;
    
    if (tiendaIdFinal && tiendaIdFinal !== 'todas') {
      params.append("tiendaId", tiendaIdFinal);
    }
    
    params.append("negocioId", storeInfo.negocioId);

    const url = `${API_URL}/historial-ventas/resumen-clientes?${params.toString()}`;
    
    const response = await axios.get(url, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener resumen por cliente");
    }
  } catch (error: any) {
    console.error("Error fetching resumen clientes:", error);
    throw new Error(error.response?.data?.message || "No se pudo calcular el resumen por cliente");
  }
};

export const getTiendas = async (): Promise<Tienda[]> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    const storeInfo = getStoreInfo();
    params.append("negocioId", storeInfo.negocioId);
    
    const url = `${API_URL}/historial-ventas/tiendas?${params.toString()}`;
    
    const response = await axios.get(url, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener tiendas");
    }
  } catch (error: any) {
    console.error("Error fetching tiendas:", error);
    throw new Error(error.response?.data?.message || "No se pudieron cargar las tiendas");
  }
};

export const getEstadisticasRapidas = async (tiendaId?: string): Promise<{
  totalVentasHoy: number;
  totalVentasMes: number;
  promedioVenta: number;
  cantidadVentasHoy: number;
}> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    const storeInfo = getStoreInfo();
    
    const tiendaIdFinal = tiendaId || storeInfo.tiendaId;
    
    if (tiendaIdFinal && tiendaIdFinal !== 'todas') {
      params.append("tiendaId", tiendaIdFinal);
    }
    
    params.append("negocioId", storeInfo.negocioId);

    const url = `${API_URL}/historial-ventas/estadisticas?${params.toString()}`;
    
    const response = await axios.get(url, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener estadísticas");
    }
  } catch (error: any) {
    console.error("Error fetching estadisticas rapidas:", error);
    return {
      totalVentasHoy: 0,
      totalVentasMes: 0,
      promedioVenta: 0,
      cantidadVentasHoy: 0
    };
  }
};

export const getMetodosPago = async (): Promise<string[]> => {
  try {
    ensureSocketConnection();

    const response = await axios.get(`${API_URL}/historial-ventas/metodos-pago`, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener métodos de pago");
    }
  } catch (error: any) {
    console.error("Error fetching metodos pago:", error);
    return ["all"];
  }
};

export const getTiposFiltroFecha = async (): Promise<string[]> => {
  try {
    ensureSocketConnection();

    const response = await axios.get(`${API_URL}/historial-ventas/tipos-filtro-fecha`, getHeaders());
    
    if (response.data.success) {
      return response.data.data;
    } else {
      throw new Error(response.data.message || "Error al obtener tipos de filtro");
    }
  } catch (error: any) {
    console.error("Error fetching tipos filtro fecha:", error);
    return ["all"];
  }
};

// ============================================
// ANULAR VENTA
// ============================================

export const anularVenta = async (id: string): Promise<{ success: boolean; message: string }> => {
  try {
    ensureSocketConnection();

    const params = new URLSearchParams();
    const storeInfo = getStoreInfo();
    params.append("negocioId", storeInfo.negocioId);
    
    if (storeInfo.tiendaId && storeInfo.tiendaId !== 'todas') {
      params.append("tiendaId", storeInfo.tiendaId);
    }
    
    const url = `${API_URL}/historial-ventas/${id}/anular?${params.toString()}`;
    
    const response = await axios.delete(url, getHeaders());
    
    if (response.data.success) {
      return {
        success: true,
        message: response.data.message || "Venta anulada correctamente"
      };
    } else {
      throw new Error(response.data.message || "Error al anular la venta");
    }
  } catch (error: any) {
    console.error("Error anulando venta:", error);
    throw new Error(error.response?.data?.message || "No se pudo anular la venta");
  }
};