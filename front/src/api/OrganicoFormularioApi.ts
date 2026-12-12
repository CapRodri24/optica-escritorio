// src/api/OrganicoFormularioApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export interface TiendaDisponible {
  id: string;
  nombre: string;
  id_negocio: string;
}

export const getTiendasDisponibles = async (): Promise<TiendaDisponible[]> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    
    if (!token) {
      console.warn("No hay token para obtener tiendas disponibles");
      return [];
    }

    const response = await axios.get(`${API_URL}/organico-formulario/tiendas`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    return response.data.data || [];
  } catch (error) {
    console.error("Error en getTiendasDisponibles:", error);
    return [];
  }
};