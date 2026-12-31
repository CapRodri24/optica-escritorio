// src/api/NuevaVentaApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface Material {
  id: string;
  nombre: string;
  categoria: string;
  precioBase: number;
  precioCompra: number;
  precioVenta: number;
  margen: number;
  /** null = no hay registro en material_tienda → no controla stock */
  stock?: number | null;
  /** true = hay registro en material_tienda → controla stock */
  controlaStock?: boolean;
}

export interface Organico {
  id_organico: string;
  nombre_organico: string;
  tipo: string;
  rangos: RangoOrganico[];
}

export interface RangoOrganico {
  id_rango_organico: string;
  precio_compra: number;
  precio_venta: number;
  inicio: number;
  fin: number;
}

export interface Frame {
  id: string;
  codigo: string;
  nombre: string;
  marca: string;
  precio: number;
  stock: number;
}

export interface EyeMeasurement {
  esfera: string;
  cilindro: string;
  eje: string;
  av: string;
}

export interface AccesoriosLente {
  franela: boolean;
  franelaId: string;
  estuche: boolean;
  estucheId: string;
}

export interface LenteAdicional {
  id: string;
  tipo: TipoLente;
  materialId: string;
  frameId: string;
  accesorios: AccesoriosLente;
  precioTotal?: number;
  precioMaterial?: number;
  precioMontura?: number;
  gradoCalculado?: number;
  rangoSeleccionado?: RangoOrganico | null;
}

export interface ProductoAdicional {
  id: string;
  productId: string;
  nombre: string;
  precio: number;
  cantidad?: number;
}

export interface ProductoAdicionalMock {
  id: string;
  nombre: string;
  precio: number;
  tipo: string;
  /** null = no hay registro → no controla stock */
  stock?: number | null;
  /** true = hay registro → controla stock */
  controlaStock?: boolean;
}

export interface AccesorioGratis {
  id: string;
  nombre: string;
}

export type TipoLente = "Cerca" | "Lejos" | "Intermedio" | "Bifocal" | "Multifocal";

export interface VentaData {
  codigoVenta: string;
  clientId: string;
  clientName: string;
  fechaVenta: string;
  sistemaLente: string;
  materialId: string;
  materialName: string;
  frameId: string;
  frameName: string;
  accesorios: {
    franela: string;
    estuche: string;
  };
  total: number;
  montoPagado: number;
  subtotal: number;
  descuento: number;
  motivoDescuento: string;
  tiendaId: string;
  tiendaNombre: string;
  registradoPor: string;
  medidas: {
    lejosDerecho: EyeMeasurement;
    lejosIzquierdo: EyeMeasurement;
    cercaDerecho: EyeMeasurement;
    cercaIzquierdo: EyeMeasurement;
    dip: string;
    add: string;
    nota?: string;
    medidaId?: string | null;
  };
  lentes: any[];
  productos: any[];
  metodoPago: string;
  pagoEfectivo: number;
  pagoQR: number;
  /** Venta directa a cuenta: deja saldo pendiente. */
  pagoACuenta?: boolean;
  /** Imprimir intermedio (ESF + ADD/2). Solo si hay ADD. */
  intermedio?: boolean;
  /** Observación de la venta directa. */
  observacion?: string;
}

export interface RegisterSaleResponse {
  idPedido: number;
  codigoVenta: string;
  estadoPago: string;
  total: number;
  tiendaCelular: string;
}

// ============================================
// FUNCIONES DE UTILIDAD
// ============================================

const getToken = (): string | null => {
  return localStorage.getItem("opticavision_token");
};

const getNegocioId = (): string | null => {
  try {
    const userStr = localStorage.getItem("opticavision_user");
    if (!userStr) return null;
    const user = JSON.parse(userStr);
    return user?.negocioId || user?.stores?.[0]?.id_negocio || null;
  } catch {
    return null;
  }
};

// ============================================
// FUNCIONES DE CÁLCULO DE GRADO PARA ORGÁNICOS
// ============================================

export const parseOpticalValue = (value: string | undefined): number => {
  if (!value || value === "" || value === "-" || value === "+") return 0;
  const num = parseFloat(value);
  return isNaN(num) ? 0 : num;
};

const getMaxAbsForEye = (esfera: string, cilindro: string): number => {
  const esferaNum = Math.abs(parseOpticalValue(esfera));
  const cilindroNum = Math.abs(parseOpticalValue(cilindro));
  return Math.max(esferaNum, cilindroNum);
};

export const calcularGradoMaximo = (
  tipo: TipoLente,
  medidas: {
    lejosDerecho: EyeMeasurement;
    lejosIzquierdo: EyeMeasurement;
    cercaDerecho: EyeMeasurement;
    cercaIzquierdo: EyeMeasurement;
    add: string;
  }
): number => {
  const getMaxAbsForPair = (
    odEsfera: string, odCilindro: string,
    oiEsfera: string, oiCilindro: string
  ): number => {
    const odMax = getMaxAbsForEye(odEsfera, odCilindro);
    const oiMax = getMaxAbsForEye(oiEsfera, oiCilindro);
    return Math.max(odMax, oiMax);
  };

  switch (tipo) {
    case "Lejos":
      return getMaxAbsForPair(
        medidas.lejosDerecho.esfera, medidas.lejosDerecho.cilindro,
        medidas.lejosIzquierdo.esfera, medidas.lejosIzquierdo.cilindro
      );

    case "Cerca":
      return getMaxAbsForPair(
        medidas.cercaDerecho.esfera, medidas.cercaDerecho.cilindro,
        medidas.cercaIzquierdo.esfera, medidas.cercaIzquierdo.cilindro
      );

    case "Intermedio": {
      // Intermedio = esfera de lejos + ADD/2, con el mismo cilindro.
      const mitadAdd = (parseOpticalValue(medidas.add) || 0) / 2;
      const esf = (e: string) => String(parseOpticalValue(e) + mitadAdd);
      return getMaxAbsForPair(
        esf(medidas.lejosDerecho.esfera), medidas.lejosDerecho.cilindro,
        esf(medidas.lejosIzquierdo.esfera), medidas.lejosIzquierdo.cilindro
      );
    }

    case "Bifocal":
    case "Multifocal": {
      const maxLejos = getMaxAbsForPair(
        medidas.lejosDerecho.esfera, medidas.lejosDerecho.cilindro,
        medidas.lejosIzquierdo.esfera, medidas.lejosIzquierdo.cilindro
      );

      const maxCerca = getMaxAbsForPair(
        medidas.cercaDerecho.esfera, medidas.cercaDerecho.cilindro,
        medidas.cercaIzquierdo.esfera, medidas.cercaIzquierdo.cilindro
      );

      return Math.max(maxLejos, maxCerca);
    }

    default:
      return 0;
  }
};

export const encontrarRangoPorGrado = (
  rangos: RangoOrganico[],
  grado: number
): RangoOrganico | null => {
  if (!rangos || rangos.length === 0) return null;

  for (const rango of rangos) {
    if (grado >= rango.inicio && grado <= rango.fin) {
      return rango;
    }
  }

  return null;
};

// ============================================
// API FUNCTIONS - ORGÁNICOS
// ============================================

export type CatalogoVenta = { organicos: number; montura: number; franela: number; estuche: number };

/** Cuántos orgánicos, monturas, franelas y estuches hay registrados. */
export const getCatalogoVenta = async (): Promise<CatalogoVenta | null> => {
  try {
    const response = await axios.get(`${API_URL}/nueva-venta/catalogo`, {
      params: { negocioId: getNegocioId() },
      headers: { Authorization: `Bearer ${getToken() || ""}` },
    });
    return response.data?.data || null;
  } catch (error) {
    console.error("Error getting sale catalog:", error);
    return null;
  }
};

export const searchOrganic = async (
  term: string,
  tipo: string,
  grado: number
): Promise<Organico[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    const response = await axios.get(`${API_URL}/nueva-venta/organicos/search`, {
      params: { term, negocioId, tipo, grado },
      headers: { Authorization: token ? `Bearer ${token}` : "" },
    });

    return response.data?.data || [];
  } catch (error) {
    console.error("Error searching organic:", error);
    return [];
  }
};

export const getOrganicPrice = async (organicoId: string, grado: number): Promise<RangoOrganico | null> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    const response = await axios.get(`${API_URL}/nueva-venta/organicos/${organicoId}/price`, {
      params: { grado, negocioId },
      headers: { Authorization: token ? `Bearer ${token}` : "" },
    });

    return response.data?.data || null;
  } catch (error) {
    console.error("Error getting organic price:", error);
    return null;
  }
};

// ============================================
// API FUNCTIONS - MATERIALES (Montura, Franela, Estuche)
// ============================================

export const searchMaterialsByType = async (
  tipo: string,
  term: string,
  tiendaId?: string
): Promise<Material[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    const response = await axios.get(`${API_URL}/nueva-venta/materiales/search`, {
      params: {
        tipo,
        term,
        negocioId,
        tiendaId: tiendaId || "",
      },
      headers: { Authorization: token ? `Bearer ${token}` : "" },
    });

    return response.data?.data || [];
  } catch (error) {
    console.error("Error searching materials:", error);
    return [];
  }
};

// ============================================
// API FUNCTIONS - PRODUCTOS ADICIONALES
// ============================================

export const searchAdditionalProducts = async (term: string, tiendaId?: string): Promise<ProductoAdicionalMock[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    const response = await axios.get(`${API_URL}/nueva-venta/productos/search`, {
      params: { term, negocioId, tiendaId: tiendaId || "" },
      headers: { Authorization: token ? `Bearer ${token}` : "" },
    });

    return response.data?.data || [];
  } catch (error) {
    console.error("Error searching additional products:", error);
    return [];
  }
};

// ============================================
// API FUNCTIONS - VENTAS
// ============================================

export const registerSale = async (saleData: VentaData): Promise<RegisterSaleResponse> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    const response = await axios.post(
      `${API_URL}/nueva-venta/registrar`,
      { ...saleData, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.data?.success) {
      throw new Error(response.data?.message || "Error al registrar la venta");
    }

    return response.data.data;
  } catch (error: any) {
    console.error("Error registering sale:", error);
    throw new Error(error.response?.data?.message || "No se pudo registrar la venta");
  }
};

export const getSalesByClient = async (clientId: string): Promise<any[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();

    const response = await axios.get(`${API_URL}/nueva-venta/clientes/${clientId}/ventas`, {
      params: { negocioId },
      headers: { Authorization: token ? `Bearer ${token}` : "" },
    });

    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching sales by client:", error);
    return [];
  }
};

// ============================================
// FUNCIONES DE UTILIDAD PARA EL FRONTEND
// ============================================

export const generarCodigoVenta = (): string => {
  const now = new Date();
  const dia = String(now.getDate()).padStart(2, "0");
  const mes = String(now.getMonth() + 1).padStart(2, "0");
  const diaMes = dia + mes;
  return `VTA-${diaMes}-?`;
};

export const isTipoLejos = (tipo: TipoLente): boolean => {
  return tipo === "Lejos" || tipo === "Bifocal" || tipo === "Multifocal";
};

export const getTipoLenteLabel = (tipo: TipoLente): string => {
  return tipo;
};

export const getTipoOrganico = (tipo: TipoLente): string => {
  if (tipo === "Lejos" || tipo === "Cerca" || tipo === "Intermedio") {
    return "Monofocal";
  }
  if (tipo === "Bifocal") {
    return "Bifocal";
  }
  if (tipo === "Multifocal") {
    return "Multifocal";
  }
  return "Monofocal";
};

export const getMaterials = async (): Promise<Material[]> => {
  return [];
};

export const getFrames = async (): Promise<Frame[]> => {
  return [];
};

export const getAdditionalProducts = async (): Promise<ProductoAdicionalMock[]> => {
  return [];
};

export const getEstuchesGratis = async (): Promise<AccesorioGratis[]> => {
  return [];
};

export const getFranelasGratis = async (): Promise<AccesorioGratis[]> => {
  return [];
};

export const getMaterialPrecio = async (materialId: string): Promise<number> => {
  return 0;
};

export const getFrameNombre = async (frameId: string): Promise<{ nombre: string; codigo: string; precio: number }> => {
  return { nombre: "", codigo: "", precio: 0 };
};

export const calcularPrecioLente = async (lente: any): Promise<number> => {
  return 0;
};