// src/api/MedidorApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface EyeMeasurement {
  esfera: string;
  cilindro: string;
  eje: string;
  av: string;
}

export interface MedidasOftalmicasData {
  clientId: string;
  /** ID de la medida a actualizar (si se cargó una anterior). Si es null/undefined, se crea una nueva */
  medidaId?: string | null;
  lejosDerecho: EyeMeasurement;
  lejosIzquierdo: EyeMeasurement;
  cercaDerecho: EyeMeasurement;
  cercaIzquierdo: EyeMeasurement;
  dip: string;
  add: string;
  /** Nota opcional de la medida */
  nota?: string;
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

export interface Client {
  id: string;
  nombre: string;
  apellidos: string;
  carnet: string;
  celular: string;
  fechaNacimiento?: string;
  tipoCliente?: string;
  createdAt?: string;
  updatedAt?: string;
  tiendaId?: string;
  creadoPor?: string;
}

export interface SearchClientsParams {
  searchTerm?: string;
  tiendaId?: string;
  limit?: number;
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
  // Esfera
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

const getToken = (): string | null => {
  return localStorage.getItem("opticavision_token");
};

// ============================================
// API FUNCTIONS - CLIENTES
// ============================================

export const searchClients = async (params: SearchClientsParams): Promise<Client[]> => {
  try {
    const token = getToken();
    const queryParams = new URLSearchParams();

    if (params.searchTerm) queryParams.append("searchTerm", params.searchTerm);
    if (params.tiendaId) queryParams.append("tiendaId", params.tiendaId);
    if (params.limit) queryParams.append("limit", params.limit.toString());

    const response = await axios.get(`${API_URL}/medidor/clientes?${queryParams.toString()}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    return response.data?.data || [];
  } catch (error) {
    console.error("Error searching clients:", error);
    return [];
  }
};

export const getClientById = async (clientId: string): Promise<Client | null> => {
  try {
    const token = getToken();
    const response = await axios.get(`${API_URL}/medidor/clientes/${clientId}`, {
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

export const createClient = async (data: any): Promise<Client> => {
  try {
    const token = getToken();
    const response = await axios.post(`${API_URL}/medidor/clientes`, data, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
        "Content-Type": "application/json",
      },
    });

    if (!response.data?.success) {
      throw new Error(response.data?.message || "Error al crear el cliente");
    }

    return response.data.data;
  } catch (error: any) {
    console.error("Error creating client:", error);
    throw new Error(error.response?.data?.message || "Error al crear el cliente");
  }
};

export const updateClient = async (clientId: string, data: any): Promise<Client> => {
  try {
    const token = getToken();
    const response = await axios.put(`${API_URL}/medidor/clientes/${clientId}`, data, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
        "Content-Type": "application/json",
      },
    });

    if (!response.data?.success) {
      throw new Error(response.data?.message || "Error al actualizar el cliente");
    }

    return response.data.data;
  } catch (error: any) {
    console.error("Error updating client:", error);
    throw new Error(error.response?.data?.message || "Error al actualizar el cliente");
  }
};

export const deleteClient = async (clientId: string): Promise<void> => {
  try {
    const token = getToken();
    const response = await axios.delete(`${API_URL}/medidor/clientes/${clientId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    if (!response.data?.success) {
      throw new Error(response.data?.message || "Error al eliminar el cliente");
    }
  } catch (error: any) {
    console.error("Error deleting client:", error);
    throw new Error(error.response?.data?.message || "Error al eliminar el cliente");
  }
};

// ============================================
// API FUNCTIONS - MEDIDAS OFTÁLMICAS
// ============================================

/**
 * Obtener la medida MÁS RECIENTE de un cliente
 */
export const getClientMeasurements = async (
  clientId: string
): Promise<MedidaGuardada | null> => {
  try {
    const token = getToken();
    const response = await axios.get(`${API_URL}/medidas-oftalmicas/${clientId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    if (response.data?.success) {
      return response.data.data || null;
    }

    return null;
  } catch (error: any) {
    console.error("Error fetching client measurements:", error);
    if (error.response?.status === 404) {
      return null;
    }
    throw new Error(error.response?.data?.message || "Error al obtener las medidas");
  }
};

/**
 * Obtener el HISTORIAL COMPLETO de medidas de un cliente
 */
export const getClientMeasurementsHistory = async (
  clientId: string
): Promise<MedidaGuardada[]> => {
  try {
    const token = getToken();
    const response = await axios.get(
      `${API_URL}/medidas-oftalmicas/${clientId}/historial`,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      }
    );

    if (response.data?.success && Array.isArray(response.data?.data)) {
      return response.data.data;
    }

    return [];
  } catch (error: any) {
    console.error("Error fetching measurements history:", error);
    throw new Error(error.response?.data?.message || "Error al obtener el historial de medidas");
  }
};

/**
 * Obtener una medida por su ID
 */
export const getMeasurementById = async (
  medidaId: string
): Promise<MedidaGuardada | null> => {
  try {
    const token = getToken();
    const response = await axios.get(`${API_URL}/medidas-oftalmicas/medida/${medidaId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    if (response.data?.success) {
      return response.data.data || null;
    }

    return null;
  } catch (error: any) {
    console.error("Error fetching measurement by id:", error);
    if (error.response?.status === 404) {
      return null;
    }
    throw new Error(error.response?.data?.message || "Error al obtener la medida");
  }
};

/**
 * Guardar o actualizar medidas de un cliente
 * - Si `medidaId` viene: ACTUALIZA esa medida (y su fecha pasa a la actual)
 * - Si no viene: CREA una nueva medida
 */
export const saveClientMeasurements = async (
  data: MedidasOftalmicasData
): Promise<MedidaGuardada> => {
  try {
    const token = getToken();

    // ✅ Validar que ADD esté presente antes de enviar
    if (!data.add || data.add === "+" || data.add === "-") {
      throw new Error("El campo ADD es obligatorio para guardar las medidas");
    }

    console.log("📤 Enviando medidas al servidor:", {
      clientId: data.clientId,
      medidaId: data.medidaId,
      add: data.add,
      nota: data.nota,
      lejosDerecho: data.lejosDerecho,
      lejosIzquierdo: data.lejosIzquierdo,
    });

    const response = await axios.post(`${API_URL}/medidas-oftalmicas`, data, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
        "Content-Type": "application/json",
      },
    });

    if (!response.data?.success) {
      throw new Error(response.data?.message || "Error al guardar las medidas");
    }

    return response.data.data;
  } catch (error: any) {
    console.error("Error saving client measurements:", error);
    throw new Error(
      error.response?.data?.message || error.message || "Error al guardar las medidas"
    );
  }
};

/**
 * Eliminar una medida específica o todas las de un cliente
 */
export const deleteClientMeasurements = async (
  clientId: string,
  medidaId?: string
): Promise<void> => {
  try {
    const token = getToken();
    const url = medidaId
      ? `${API_URL}/medidas-oftalmicas/${clientId}?medidaId=${medidaId}`
      : `${API_URL}/medidas-oftalmicas/${clientId}`;

    const response = await axios.delete(url, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    if (!response.data?.success) {
      throw new Error(response.data?.message || "Error al eliminar las medidas");
    }
  } catch (error: any) {
    console.error("Error deleting client measurements:", error);
    throw new Error(error.response?.data?.message || "Error al eliminar las medidas");
  }
};