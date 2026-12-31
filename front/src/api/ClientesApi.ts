// src/api/ClientesApi.ts
import axios from "axios";
import { expandirMedida } from "@/lib/medidas";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface Client {
  id: string;
  nombre: string;
  apellidos: string;
  carnet: string;
  celular: string;
  createdAt: string;
  fecha_nacimiento: string;
  tipo_cliente?: string;
  tipo_cliente_id?: number;
  zona_cliente?: string;
  zona_cliente_id?: number;
}

export interface EyeMeasurement {
  esfera: string;
  cilindro: string;
  eje: string;
  av: string;
}

export interface ClientMeasurements {
  lejosDerecho: EyeMeasurement;
  lejosIzquierdo: EyeMeasurement;
  cercaDerecho: EyeMeasurement;
  cercaIzquierdo: EyeMeasurement;
  dip: string;
  add: string;
}

/** Medida guardada con metadatos (fecha, nota, id) */
export interface MedidaGuardada {
  id: string;
  clientId: string;
  fecha: string;
  nota: string;
  lejosDerecho: EyeMeasurement;
  lejosIzquierdo: EyeMeasurement;
  cercaDerecho: EyeMeasurement;
  cercaIzquierdo: EyeMeasurement;
  dip: string;
  add: string;
}

/** Detalle de un lente dentro de un pedido */
export interface PedidoLente {
  id: string;
  tipo: string;
  materialNombre: string;
  frameNombre: string;
  franelaNombre: string;
  estucheNombre: string;
  total: number;
}

/** Detalle de un producto adicional dentro de un pedido */
export interface PedidoProducto {
  id: string;
  nombre: string;
  cantidad: number;
  total: number;
}

/** Pedido completo con lentes y productos */
export interface PedidoCliente {
  id: string;
  codigo: string;
  fecha: string;
  total: number;
  subtotal: number;
  descuento: number;
  motivoDescuento: string;
  estadoPago: string;
  montoPagado: number;
  /** ID de la tienda donde se hizo el pedido */
  tiendaId: string;
  /** Nombre de la tienda donde se hizo el pedido */
  tiendaNombre: string;
  lentes: PedidoLente[];
  productos: PedidoProducto[];
}

export interface ClientType {
  id: number;
  nombre: string;
}

export interface ClientZone {
  id: number;
  nombre: string;
}

// ============================================
// FUNCIONES DE UTILIDAD
// ============================================

export const emptyEye: EyeMeasurement = {
  esfera: "",
  cilindro: "",
  eje: "",
  av: "",
};

export const formatOpticalValue = (value: string, field: string): string => {
  if (value === "" || value === "-" || value === "+") return value;
  if (field === "esfera" || field === "cilindro") value = expandirMedida(value);
  if (field === "eje") {
    const num = parseInt(value);
    if (isNaN(num)) return "";
    return Math.min(180, Math.max(0, num)).toString();
  }
  if (field === "cilindro") {
    let num = parseFloat(value);
    if (isNaN(num)) return value;
    if (num > 0) num = -num;
    num = Math.max(-15, Math.min(0, num));
    num = Math.round(num * 4) / 4;
    return num.toFixed(2);
  }
  if (field === "av") return value;
  const hasMinus = value.startsWith("-");
  const hasPlus = value.startsWith("+");
  const sign = hasMinus ? "-" : hasPlus ? "+" : "";
  let numStr = hasMinus || hasPlus ? value.substring(1) : value;
  if (numStr === "" || numStr === ".") return sign;
  let num = parseFloat(numStr);
  if (isNaN(num)) return value;
  num = Math.min(15, Math.max(-15, num));
  num = Math.round(num * 4) / 4;
  const formatted = num.toFixed(2);
  return sign + formatted;
};

export const isEyeMeasurementComplete = (measurement: EyeMeasurement): boolean => {
  if (!measurement.esfera) return false;
  const esferaNum = parseFloat(measurement.esfera);
  if (isNaN(esferaNum)) return false;
  if (measurement.cilindro) {
    const cilindroNum = parseFloat(measurement.cilindro);
    if (isNaN(cilindroNum)) return false;
    // Cilindro 0 no tiene eje.
    if (cilindroNum !== 0 && !measurement.eje) return false;
  }
  return true;
};

const getNegocioId = (): string | null => {
  try {
    const userStr = localStorage.getItem("opticavision_user");
    if (!userStr) return null;

    const user = JSON.parse(userStr);

    let negocioId = user?.negocioId || null;

    if (!negocioId && user?.stores && user.stores.length > 0) {
      negocioId = user.stores[0]?.id_negocio || null;
    }

    if (!negocioId && user?.tiendaIds && user.tiendaIds.length > 0) {
      if (user?.stores) {
        const store = user.stores.find((s: any) => s.id_tienda === user.tiendaIds[0]);
        negocioId = store?.id_negocio || null;
      }
    }

    if (!negocioId) return null;

    return String(negocioId);
  } catch (error) {
    console.error("Error getting negocioId:", error);
    return null;
  }
};

const getToken = (): string | null => {
  return localStorage.getItem("opticavision_token");
};

// ============================================
// API FUNCTIONS - CLIENTES
// ============================================

export const getClients = async (filtros?: { searchTerm?: string; month?: string }): Promise<Client[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) return [];

    const params = new URLSearchParams();
    params.append("negocioId", negocioId);
    if (filtros?.searchTerm) params.append("searchTerm", filtros.searchTerm);
    if (filtros?.month && filtros.month !== "all") params.append("month", filtros.month);

    const response = await axios.get(`${API_URL}/clientes?${params.toString()}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching clients:", error);
    return [];
  }
};

export const searchClients = async (term: string): Promise<Client[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) return [];

    const response = await axios.get(
      `${API_URL}/clientes/search?term=${encodeURIComponent(term)}&negocioId=${negocioId}`,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data?.data || [];
  } catch (error) {
    console.error("Error searching clients:", error);
    return [];
  }
};

export const getClientById = async (id: string): Promise<Client | null> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) return null;

    const response = await axios.get(`${API_URL}/clientes/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    return response.data?.data || null;
  } catch (error) {
    console.error("Error fetching client:", error);
    return null;
  }
};

export const createClient = async (clientData: Omit<Client, "id" | "createdAt">): Promise<Client> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    const response = await axios.post(
      `${API_URL}/clientes`,
      { ...clientData, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error creating client:", error);
    throw new Error(error.response?.data?.message || "No se pudo crear el cliente");
  }
};

export const updateClient = async (id: string, clientData: Partial<Client>): Promise<Client> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    const response = await axios.put(
      `${API_URL}/clientes/${id}`,
      { ...clientData, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error updating client:", error);
    throw new Error(error.response?.data?.message || "No se pudo actualizar el cliente");
  }
};

export type MotivoSimilar = "nombre" | "carnet" | "carnet igual" | "celular" | "celular igual";
export type ClienteSimilar = Client & { motivos: MotivoSimilar[] };

/** Personas parecidas (nombre, carnet o celular) a los datos de una nueva. */
export const findSimilarClients = async (
  data: { nombre: string; apellidos: string; carnet: string; celular: string },
  excluirId?: string
): Promise<ClienteSimilar[]> => {
  const negocioId = getNegocioId();
  if (!negocioId) throw new Error("ID de negocio requerido");
  const token = getToken();
  const response = await axios.post(
    `${API_URL}/clientes/similares`,
    { ...data, negocioId, excluirId },
    { headers: { Authorization: token ? `Bearer ${token}` : "" } }
  );
  return response.data?.data || [];
};

export const deleteClient = async (id: string): Promise<void> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    await axios.delete(`${API_URL}/clientes/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });
  } catch (error: any) {
    console.error("Error deleting client:", error);
    throw new Error(error.response?.data?.message || "No se pudo eliminar el cliente");
  }
};

// ============================================
// API FUNCTIONS - CLIENT MEASUREMENTS
// ============================================

/** Obtener la medida MÁS RECIENTE del cliente */
export const getClientMeasurements = async (clientId: string): Promise<MedidaGuardada | null> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) return null;

    const response = await axios.get(
      `${API_URL}/clientes/${clientId}/medidas?negocioId=${negocioId}`,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data?.data || null;
  } catch (error) {
    console.error("Error fetching client measurements:", error);
    return null;
  }
};

/** Obtener el HISTORIAL COMPLETO de medidas del cliente */
export const getClientMeasurementsHistory = async (
  clientId: string
): Promise<MedidaGuardada[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) return [];

    const response = await axios.get(
      `${API_URL}/clientes/${clientId}/medidas/historial?negocioId=${negocioId}`,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching measurements history:", error);
    return [];
  }
};

/** Obtener el HISTORIAL DE PEDIDOS del cliente (con lentes y productos) */
export const getClientOrdersHistory = async (
  clientId: string
): Promise<PedidoCliente[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) return [];

    const response = await axios.get(
      `${API_URL}/clientes/${clientId}/pedidos?negocioId=${negocioId}`,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching orders history:", error);
    return [];
  }
};

export const saveClientMeasurements = async (
  clientId: string,
  measurements: ClientMeasurements
): Promise<ClientMeasurements> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    const response = await axios.post(
      `${API_URL}/clientes/${clientId}/medidas`,
      { ...measurements, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error saving client measurements:", error);
    throw new Error(error.response?.data?.message || "No se pudieron guardar las medidas");
  }
};

export const deleteClientMeasurements = async (clientId: string): Promise<void> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    await axios.delete(`${API_URL}/clientes/${clientId}/medidas?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });
  } catch (error: any) {
    console.error("Error deleting client measurements:", error);
    throw new Error(error.response?.data?.message || "No se pudieron eliminar las medidas");
  }
};

// ============================================
// API FUNCTIONS - CLIENT TYPES
// ============================================

export const getClientTypes = async (): Promise<ClientType[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) return [];

    const response = await axios.get(`${API_URL}/clientes/tipos?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching client types:", error);
    return [];
  }
};

export const createClientType = async (nombre: string): Promise<ClientType> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    const response = await axios.post(
      `${API_URL}/clientes/tipos`,
      { nombre, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error creating client type:", error);
    throw new Error(error.response?.data?.message || "No se pudo crear el tipo de cliente");
  }
};

export const updateClientType = async (id: number, nombre: string): Promise<ClientType> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    const response = await axios.put(
      `${API_URL}/clientes/tipos/${id}`,
      { nombre, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error updating client type:", error);
    throw new Error(error.response?.data?.message || "No se pudo actualizar el tipo de cliente");
  }
};

export const deleteClientType = async (id: number): Promise<void> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    await axios.delete(`${API_URL}/clientes/tipos/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });
  } catch (error: any) {
    console.error("Error deleting client type:", error);
    throw new Error(error.response?.data?.message || "No se pudo eliminar el tipo de cliente");
  }
};

// ============================================
// API FUNCTIONS - CLIENT ZONES
// ============================================

export const getClientZones = async (): Promise<ClientZone[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) return [];

    const response = await axios.get(`${API_URL}/clientes/zonas?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching client zones:", error);
    return [];
  }
};

export const createClientZone = async (nombre: string): Promise<ClientZone> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    const response = await axios.post(
      `${API_URL}/clientes/zonas`,
      { nombre, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error creating client zone:", error);
    throw new Error(error.response?.data?.message || "No se pudo crear la zona de cliente");
  }
};

export const updateClientZone = async (id: number, nombre: string): Promise<ClientZone> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    const response = await axios.put(
      `${API_URL}/clientes/zonas/${id}`,
      { nombre, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    return response.data.data;
  } catch (error: any) {
    console.error("Error updating client zone:", error);
    throw new Error(error.response?.data?.message || "No se pudo actualizar la zona de cliente");
  }
};

export const deleteClientZone = async (id: number): Promise<void> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    if (!negocioId) throw new Error("ID de negocio requerido");

    await axios.delete(`${API_URL}/clientes/zonas/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });
  } catch (error: any) {
    console.error("Error deleting client zone:", error);
    throw new Error(error.response?.data?.message || "No se pudo eliminar la zona de cliente");
  }
};