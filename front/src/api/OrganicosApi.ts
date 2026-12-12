// src/api/OrganicosApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export interface RangeEntry {
  id: string;
  esferaInicio: number;
  esferaFin: number;
  cilindroInicio: number;
  cilindroFin: number;
  precioCompra: number;
  precioVenta: number;
}

export interface Organico {
  id: string;
  nombre: string;
  tipo: 'Monofocal' | 'Bifocal' | 'Multifocal';
  rangos: RangeEntry[];
  estado?: string;
}

export interface OrganicoStats {
  avgCompra: number;
  avgVenta: number;
  avgMargin: number;
  maxMargin?: number;
  minMargin?: number;
  totalRangos: number;
}

export const getOrganicos = async (negocioId?: string): Promise<Organico[]> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    
    if (!token) {
      throw new Error("No hay sesión activa");
    }

    let url = `${API_URL}/organico`;
    if (negocioId) {
      url += `?negocioId=${negocioId}`;
    }

    const response = await axios.get(url, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    return response.data.data || [];
  } catch (error) {
    console.error("Error en getOrganicos:", error);
    return [];
  }
};

export const createOrganico = async (data: { nombre: string; tipo: 'Monofocal' | 'Bifocal' | 'Multifocal'; rangos: RangeEntry[] }): Promise<Organico> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    
    if (!token) {
      throw new Error("No hay sesión activa");
    }

    const response = await axios.post(`${API_URL}/organico`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data.data;
  } catch (error: any) {
    console.error("Error en createOrganico:", error);
    throw new Error(error.response?.data?.message || "Error al crear el orgánico");
  }
};

export const updateOrganico = async (data: { id: string; nombre: string; tipo: 'Monofocal' | 'Bifocal' | 'Multifocal'; rangos: RangeEntry[] }): Promise<Organico> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    
    if (!token) {
      throw new Error("No hay sesión activa");
    }

    const response = await axios.put(`${API_URL}/organico/${data.id}`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data.data;
  } catch (error: any) {
    console.error("Error en updateOrganico:", error);
    throw new Error(error.response?.data?.message || "Error al actualizar el orgánico");
  }
};

export const deleteOrganico = async (id: string): Promise<void> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    
    if (!token) {
      throw new Error("No hay sesión activa");
    }

    await axios.delete(`${API_URL}/organico/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
  } catch (error: any) {
    console.error("Error en deleteOrganico:", error);
    throw new Error(error.response?.data?.message || "Error al eliminar el orgánico");
  }
};