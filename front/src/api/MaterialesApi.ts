// src/api/MaterialesApi.ts
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ============================================
// INTERFACES
// ============================================

export interface Material {
  id: number;
  nombre: string;
  tipo: string;
  precioCompra: number;
  precioVenta: number;
  stockMinimo: { [key: string]: number };
  codigo: string | null;
  stockPorTienda: { [key: string]: number };
}

export interface Tienda {
  id: string;
  nombre: string;
}

export interface MaterialType {
  id_tipo_material: number;
  nombre_tipo_material: string;
  id_negocio: number | null;
  es_sistema: boolean;
}

export interface CreateMaterialData {
  nombre: string;
  tipo: string;
  codigo: string | null;
  precioCompra: number;
  precioVenta: number;
  // null = sin control de stock para esa tienda
  stockPorTienda: { [key: string]: number | null };
  stockMinimoPorTienda: { [key: string]: number };
  tiendasSeleccionadas: string[];
  negocioId?: string;
}

export interface UpdateMaterialData extends Partial<CreateMaterialData> {
  id: number;
}

export interface TransferStockData {
  materialId: number;
  tiendaOrigen: string;
  tiendaDestino: string;
  cantidad: number;
  negocioId?: string;
  userId?: number | string;
}

export interface AddStockData {
  materialId: number;
  tiendaId: string;
  cantidad: number;
  negocioId?: string;
  userId?: number | string;
}

export interface FiltrosMateriales {
  searchTerm?: string;
  tipo?: string;
  showLowStock?: boolean;
  tiendaId?: string;
  sortKey?: string;
  sortDirection?: 'asc' | 'desc';
  negocioId?: string;
}

export interface LowStockAlert {
  materialId: number;
  nombre: string;
  tipo: string;
  tiendaId: string;
  tiendaNombre: string;
  stockActual: number;
  stockMinimo: number;
}

// ============================================
// FUNCIONES DE UTILIDAD
// ============================================

const getNegocioId = (): string | null => {
  try {
    const userStr = localStorage.getItem("opticavision_user");
    if (!userStr) {
      return null;
    }
    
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
    
    if (!negocioId) {
      return null;
    }
    
    return String(negocioId);
  } catch (error) {
    console.error("Error getting negocioId:", error);
    return null;
  }
};

const getUserId = (): string | null => {
  try {
    const userStr = localStorage.getItem("opticavision_user");
    if (!userStr) {
      return null;
    }
    
    const user = JSON.parse(userStr);
    
    let userId = user?.id || user?.id_usuario || null;
    
    if (!userId) {
      return null;
    }
    
    return String(userId);
  } catch (error) {
    console.error("Error getting userId:", error);
    return null;
  }
};

const getToken = (): string | null => {
  return localStorage.getItem("opticavision_token");
};

// ============================================
// API FUNCTIONS
// ============================================

export const getMateriales = async (filtros?: FiltrosMateriales): Promise<Material[]> => {
  try {
    const token = getToken();
    const negocioId = filtros?.negocioId || getNegocioId();
    
    if (!negocioId) {
      return [];
    }
    
    const params = new URLSearchParams();
    if (filtros?.searchTerm) params.append('searchTerm', filtros.searchTerm);
    if (filtros?.tipo) params.append('tipo', filtros.tipo);
    if (filtros?.showLowStock) params.append('showLowStock', 'true');
    if (filtros?.tiendaId) params.append('tiendaId', filtros.tiendaId);
    if (filtros?.sortKey) params.append('sortKey', filtros.sortKey);
    if (filtros?.sortDirection) params.append('sortDirection', filtros.sortDirection);
    params.append('negocioId', negocioId);

    const response = await axios.get(`${API_URL}/materiales?${params.toString()}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });
    
    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching materiales:", error);
    return [];
  }
};

export const getMaterialById = async (id: number): Promise<Material | null> => {
  try {
    if (!id || isNaN(Number(id))) {
      return null;
    }
    
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      return null;
    }
    
    const response = await axios.get(`${API_URL}/materiales/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });
    
    return response.data?.data || null;
  } catch (error) {
    console.error("Error fetching material:", error);
    return null;
  }
};

export const createMaterial = async (data: CreateMaterialData): Promise<Material> => {
  try {
    const token = getToken();
    const negocioId = data.negocioId || getNegocioId();
    
    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }
    
    const response = await axios.post(
      `${API_URL}/materiales`,
      { ...data, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );
    
    return response.data.data;
  } catch (error: any) {
    console.error("Error creating material:", error);
    throw new Error(error.response?.data?.message || "No se pudo crear el material");
  }
};

export const updateMaterial = async (id: number, data: UpdateMaterialData): Promise<Material> => {
  try {
    if (!id || isNaN(Number(id))) {
      throw new Error("ID de material inválido");
    }
    
    const token = getToken();
    const negocioId = data.negocioId || getNegocioId();
    const userId = getUserId();
    
    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }
    
    const response = await axios.put(
      `${API_URL}/materiales/${id}`,
      { ...data, negocioId, userId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );
    
    return response.data.data;
  } catch (error: any) {
    console.error("Error updating material:", error);
    throw new Error(error.response?.data?.message || "No se pudo actualizar el material");
  }
};

export const deleteMaterial = async (id: number): Promise<void> => {
  try {
    if (!id || isNaN(Number(id))) {
      throw new Error("ID de material inválido");
    }
    
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }
    
    await axios.delete(`${API_URL}/materiales/${id}?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });
  } catch (error: any) {
    console.error("Error deleting material:", error);
    throw new Error(error.response?.data?.message || "No se pudo eliminar el material");
  }
};

export const addStock = async (data: AddStockData): Promise<Material> => {
  try {
    const token = getToken();
    const negocioId = data.negocioId || getNegocioId();
    const userId = data.userId || getUserId();
    
    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }
    
    if (!userId) {
      throw new Error("ID de usuario requerido");
    }
    
    const response = await axios.post(
      `${API_URL}/materiales/add-stock`,
      { ...data, negocioId, userId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );
    
    return response.data.data;
  } catch (error: any) {
    console.error("Error adding stock:", error);
    throw new Error(error.response?.data?.message || "No se pudo agregar stock");
  }
};

export const transferStock = async (data: TransferStockData): Promise<Material> => {
  try {
    const token = getToken();
    const negocioId = data.negocioId || getNegocioId();
    const userId = getUserId();
    
    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }
    
    if (!userId) {
      throw new Error("ID de usuario requerido");
    }
    
    const response = await axios.post(
      `${API_URL}/materiales/transfer-stock`,
      { ...data, negocioId, userId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );
    
    return response.data.data;
  } catch (error: any) {
    console.error("Error transferring stock:", error);
    throw new Error(error.response?.data?.message || "No se pudo transferir el stock");
  }
};

export const getMaterialTypes = async (): Promise<MaterialType[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      return [];
    }
    
    const response = await axios.get(`${API_URL}/materiales/types?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });
    
    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching material types:", error);
    return [];
  }
};

export const createMaterialType = async (nombre: string): Promise<MaterialType[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }
    
    const response = await axios.post(
      `${API_URL}/materiales/types`,
      { nombre, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );
    
    return response.data.data || [];
  } catch (error: any) {
    console.error("Error creating material type:", error);
    throw new Error(error.response?.data?.message || "No se pudo crear el tipo de material");
  }
};

export const updateMaterialType = async (oldName: string, newName: string): Promise<MaterialType[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }
    
    const response = await axios.put(
      `${API_URL}/materiales/types/${encodeURIComponent(oldName)}`,
      { nombre: newName, negocioId },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );
    
    return response.data.data || [];
  } catch (error: any) {
    console.error("Error updating material type:", error);
    throw new Error(error.response?.data?.message || "No se pudo actualizar el tipo");
  }
};

export const deleteMaterialType = async (nombre: string): Promise<MaterialType[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      throw new Error("ID de negocio requerido");
    }
    
    const response = await axios.delete(
      `${API_URL}/materiales/types/${encodeURIComponent(nombre)}?negocioId=${negocioId}`,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : ''
        }
      }
    );
    
    return response.data.data || [];
  } catch (error: any) {
    console.error("Error deleting material type:", error);
    throw new Error(error.response?.data?.message || "No se pudo eliminar el tipo");
  }
};

export const getLowStockAlerts = async (): Promise<LowStockAlert[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      return [];
    }
    
    const response = await axios.get(`${API_URL}/materiales/low-stock?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });
    
    return response.data?.data || [];
  } catch (error) {
    console.error("Error fetching low stock alerts:", error);
    return [];
  }
};

export const getMaterialStats = async (): Promise<{
  totalMateriales: number;
  totalMonturas: number;
  totalStock: number;
  lowStockCount: number;
  tiposCount: { [key: string]: number };
}> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      return {
        totalMateriales: 0,
        totalMonturas: 0,
        totalStock: 0,
        lowStockCount: 0,
        tiposCount: {}
      };
    }
    
    const response = await axios.get(`${API_URL}/materiales/stats?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });
    
    return response.data?.data || {
      totalMateriales: 0,
      totalMonturas: 0,
      totalStock: 0,
      lowStockCount: 0,
      tiposCount: {}
    };
  } catch (error) {
    console.error("Error fetching material stats:", error);
    return {
      totalMateriales: 0,
      totalMonturas: 0,
      totalStock: 0,
      lowStockCount: 0,
      tiposCount: {}
    };
  }
};

export const getTiendas = async (): Promise<Tienda[]> => {
  try {
    const token = getToken();
    const negocioId = getNegocioId();
    
    if (!negocioId) {
      return [];
    }
    
    const response = await axios.get(`${API_URL}/materiales/tiendas?negocioId=${negocioId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : ''
      }
    });
    
    return response.data?.data || [];
  } catch (error: any) {
    console.error("Error fetching tiendas:", error.response?.data || error.message);
    return [];
  }
};

export const getStockByMaterial = async (materialId: number): Promise<{ [key: string]: number }> => {
  try {
    const material = await getMaterialById(materialId);
    return material?.stockPorTienda || {};
  } catch (error) {
    console.error("Error fetching stock by material:", error);
    return {};
  }
};