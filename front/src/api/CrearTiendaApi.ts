// src/api/CrearTiendaApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export interface TiendaInfo {
  tiendaId: number;
  tiendaNombre: string;
  estado: string;
  fechaPago: string;
  negocioId: number;
  negocioNombre: string;
}

export interface UsuarioExistente {
  carnet: string;
  name: string;
  lastname: string;
  phoneNumber: string;
  role?: string;
  tiendas?: TiendaInfo[];
  tiendaId?: number;
  tiendaNombre?: string;
  negocioId?: number;
  negocioNombre?: string;
  tieneMultiplesTiendas?: boolean;
}

export interface CrearTiendaData {
  tienda: {
    nombre: string;
    ubicacion: string;
    telefono: string;
    countryCode: string;
  };
  responsable: {
    carnet: string;
    nombres: string;
    apellidos: string;
    telefono: string;
    countryCode: string;
    usuario: string;
    contraseña: string;
  };
}

export const buscarUsuarioPorCarnet = async (carnet: string): Promise<UsuarioExistente | null> => {
  try {
    const response = await axios.post(`${API_URL}/crearTienda/validar-carnet`, { carnet });
    if (response.data.success && response.data.existe) {
      return response.data.usuario;
    }
    return null;
  } catch (error: any) {
    console.error("Error buscando usuario por carnet:", error);
    throw new Error(error.response?.data?.message || "Error al validar el carnet");
  }
};

export const validarUsuario = async (usuario: string): Promise<{ disponible: boolean; mensaje?: string }> => {
  try {
    const response = await axios.post(`${API_URL}/crearTienda/validar-usuario`, { usuario });
    return {
      disponible: response.data.disponible,
      mensaje: response.data.mensaje || undefined
    };
  } catch (error: any) {
    console.error("Error validando usuario:", error);
    throw new Error(error.response?.data?.message || "Error al validar el usuario");
  }
};

export const crearTienda = async (data: CrearTiendaData): Promise<any> => {
  try {
    const response = await axios.post(`${API_URL}/crearTienda/crear`, data);
    return response.data;
  } catch (error: any) {
    console.error("Error creando tienda:", error);
    throw new Error(error.response?.data?.message || "Error al crear la tienda");
  }
};

export const countries = [
  { name: "Bolivia", code: "+591", flag: "🇧🇴", maxDigits: 8 },
  { name: "Argentina", code: "+54", flag: "🇦🇷", maxDigits: 10 },
  { name: "Chile", code: "+56", flag: "🇨🇱", maxDigits: 9 },
  { name: "Colombia", code: "+57", flag: "🇨🇴", maxDigits: 10 },
  { name: "Costa Rica", code: "+506", flag: "🇨🇷", maxDigits: 8 },
  { name: "Ecuador", code: "+593", flag: "🇪🇨", maxDigits: 9 },
  { name: "España", code: "+34", flag: "🇪🇸", maxDigits: 9 },
  { name: "Estados Unidos", code: "+1", flag: "🇺🇸", maxDigits: 10 },
  { name: "México", code: "+52", flag: "🇲🇽", maxDigits: 10 },
  { name: "Perú", code: "+51", flag: "🇵🇪", maxDigits: 9 },
];