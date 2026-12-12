// src/context/StoreContext.tsx
import { createContext, useContext, useState, ReactNode, useEffect } from "react";
import { useAuth } from "./AuthContext";

export interface Tienda {
  id: string;
  nombre: string;
  negocioId?: string;
  nombreNegocio?: string;
  logo?: string | null;
}

export const TIENDAS: Tienda[] = [];

interface StoreContextType {
  selectedTienda: string;
  setSelectedTienda: (id: string) => void;
  tiendaNombre: string;
  tiendas: Tienda[];
  negocioId: string | null;
  hasMultipleStores: boolean;
  isVendedor: boolean;
  tiendaLogo: string | null;
  updateTiendaLogo: (tiendaId: string, logoBase64: string) => void;
  refreshTiendas: () => Promise<void>;
}

const StoreContext = createContext<StoreContextType | null>(null);

// Normaliza un id de negocio: devuelve null si es inválido
const normalizeNegocioId = (value: any): string | null => {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (str === "" || str === "undefined" || str === "null" || str === "0") return null;
  return str;
};

// Normaliza un id de tienda: devuelve null si es inválido
const normalizeTiendaId = (value: any): string | null => {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (str === "" || str === "undefined" || str === "null") return null;
  return str;
};

// Convierte los stores del backend a la estructura Tienda
const mapStoresToTiendas = (stores: any[] | undefined): Tienda[] => {
  if (!stores || stores.length === 0) return [];
  return stores
    .map((s: any) => {
      const id = normalizeTiendaId(s.id_tienda ?? s.id);
      if (!id) return null;
      return {
        id,
        nombre: s.nombre_tienda || s.nombre || "Sin nombre",
        negocioId: normalizeNegocioId(s.id_negocio ?? s.negocioId) ?? undefined,
        nombreNegocio: s.nombre_negocio || s.nombreNegocio,
        logo: s.logo || null,
      } as Tienda;
    })
    .filter((t): t is Tienda => t !== null);
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, userStores } = useAuth();
  const [selectedTienda, setSelectedTienda] = useState<string>("todas");
  const [tiendas, setTiendas] = useState<Tienda[]>([]);
  const [negocioId, setNegocioId] = useState<string | null>(null);
  const [hasMultipleStores, setHasMultipleStores] = useState<boolean>(false);
  const [isVendedor, setIsVendedor] = useState<boolean>(false);
  const [tiendaLogo, setTiendaLogo] = useState<string | null>(null);
  // Deja el logo listo para la impresora térmica antes de imprimir.
  useEffect(() => {
    // Carga diferida: la librería de PDF no entra en la carga inicial de la página.
    if (tiendaLogo) void import("@/lib/tickets").then((m) => m.prepararLogo(tiendaLogo));
  }, [tiendaLogo]);

  // Función para actualizar el logo de una tienda específica
  const updateTiendaLogo = (tiendaId: string, logoBase64: string) => {
    setTiendas(prev =>
      prev.map(t => (t.id === tiendaId ? { ...t, logo: logoBase64 } : t))
    );

    if (selectedTienda === tiendaId) {
      setTiendaLogo(logoBase64);
    }

    const index = TIENDAS.findIndex(t => t.id === tiendaId);
    if (index !== -1) {
      TIENDAS[index] = { ...TIENDAS[index], logo: logoBase64 };
    }

    try {
      const savedTiendas = localStorage.getItem("tiendas_cache");
      if (savedTiendas) {
        const parsed = JSON.parse(savedTiendas);
        const updated = parsed.map((t: any) =>
          t.id === tiendaId ? { ...t, logo: logoBase64 } : t
        );
        localStorage.setItem("tiendas_cache", JSON.stringify(updated));
      }
    } catch (error) {
      // Ignorar errores de localStorage
    }
  };

  // Función para refrescar las tiendas desde el backend
  const refreshTiendas = async () => {
    if (user && userStores && userStores.length > 0) {
      const storesList = mapStoresToTiendas(userStores);
      setTiendas(storesList);

      localStorage.setItem("tiendas_cache", JSON.stringify(storesList));

      if (selectedTienda !== "todas") {
        const store = storesList.find(s => s.id === selectedTienda);
        setTiendaLogo(store?.logo || null);
      }
    }
  };

  // Sincroniza tiendas, negocioId y tienda seleccionada cuando cambia el usuario
  useEffect(() => {
    if (user && userStores && userStores.length > 0) {
      const storesList = mapStoresToTiendas(userStores);

      setTiendas(storesList);
      localStorage.setItem("tiendas_cache", JSON.stringify(storesList));

      TIENDAS.length = 0;
      TIENDAS.push(...storesList);

      const isAdmin = user.role === "Administrador";
      const isVendedorRole = user.role === "Vendedor" || user.role === "Medidor";
      setIsVendedor(isVendedorRole);

      const hasMultiple = isAdmin && storesList.length > 1;
      setHasMultipleStores(hasMultiple);

      if (storesList.length === 0) {
        setSelectedTienda("todas");
        setNegocioId(null);
        setTiendaLogo(null);
        return;
      }

      // Determina el negocioId de una tienda (con fallback a la primera tienda)
      const resolveNegocioId = (tienda: Tienda | undefined): string | null => {
        const fromStore = tienda?.negocioId ?? null;
        if (fromStore) return fromStore;
        // Fallback: primer negocio disponible en la lista
        for (const t of storesList) {
          if (t.negocioId) return t.negocioId;
        }
        return null;
      };

      // Vendedor con una sola tienda → forzar esa tienda
      if (user.role === "Vendedor" && storesList.length === 1) {
        const tienda = storesList[0];
        setSelectedTienda(tienda.id);
        setNegocioId(resolveNegocioId(tienda));
        setTiendaLogo(tienda.logo || null);
        localStorage.setItem("selected_tienda", tienda.id);
        const neg = resolveNegocioId(tienda);
        if (neg) localStorage.setItem("negocioId", neg);
        return;
      }

      // Medidor con una sola tienda → forzar esa tienda
      if (user.role === "Medidor" && storesList.length === 1) {
        const tienda = storesList[0];
        setSelectedTienda(tienda.id);
        setNegocioId(resolveNegocioId(tienda));
        setTiendaLogo(tienda.logo || null);
        localStorage.setItem("selected_tienda", tienda.id);
        const neg = resolveNegocioId(tienda);
        if (neg) localStorage.setItem("negocioId", neg);
        return;
      }

      // Medidor con múltiples tiendas → respetar selección guardada o "todas"
      if (user.role === "Medidor" && storesList.length > 1) {
        const savedStore = localStorage.getItem("selected_tienda");
        if (savedStore && storesList.some(s => s.id === savedStore)) {
          setSelectedTienda(savedStore);
          const store = storesList.find(s => s.id === savedStore);
          const neg = resolveNegocioId(store);
          setNegocioId(neg);
          setTiendaLogo(store?.logo || null);
          if (neg) localStorage.setItem("negocioId", neg);
        } else {
          setSelectedTienda("todas");
          setNegocioId(resolveNegocioId(storesList[0]));
          setTiendaLogo(null);
          localStorage.setItem("selected_tienda", "todas");
          const neg = resolveNegocioId(storesList[0]);
          if (neg) localStorage.setItem("negocioId", neg);
        }
        return;
      }

      // Administrador (o cualquier otro rol restante)
      const savedStore = localStorage.getItem("selected_tienda");
      if (savedStore && storesList.some(s => s.id === savedStore)) {
        setSelectedTienda(savedStore);
        const store = storesList.find(s => s.id === savedStore);
        const neg = resolveNegocioId(store);
        setNegocioId(neg);
        setTiendaLogo(store?.logo || null);
        if (neg) localStorage.setItem("negocioId", neg);
      } else if (hasMultiple) {
        setSelectedTienda("todas");
        setNegocioId(resolveNegocioId(storesList[0]));
        setTiendaLogo(null);
        localStorage.setItem("selected_tienda", "todas");
        const neg = resolveNegocioId(storesList[0]);
        if (neg) localStorage.setItem("negocioId", neg);
      } else {
        // Una sola tienda: seleccionarla por defecto
        const tienda = storesList[0];
        setSelectedTienda(tienda.id);
        setNegocioId(resolveNegocioId(tienda));
        setTiendaLogo(tienda.logo || null);
        localStorage.setItem("selected_tienda", tienda.id);
        const neg = resolveNegocioId(tienda);
        if (neg) localStorage.setItem("negocioId", neg);
      }
    } else if (user && (!userStores || userStores.length === 0)) {
      setTiendas([]);
      TIENDAS.length = 0;
      setSelectedTienda("todas");
      setNegocioId(null);
      setHasMultipleStores(false);
      setIsVendedor(false);
      setTiendaLogo(null);
      localStorage.removeItem("tiendas_cache");
      localStorage.removeItem("negocioId");
    } else {
      try {
        const cached = localStorage.getItem("tiendas_cache");
        if (cached) {
          const parsed = JSON.parse(cached);
          setTiendas(parsed);
          TIENDAS.length = 0;
          TIENDAS.push(...parsed);
        }
      } catch (error) {
        // Ignorar
      }
      setSelectedTienda("todas");
      setNegocioId(null);
      setHasMultipleStores(false);
      setIsVendedor(false);
      setTiendaLogo(null);
    }
  }, [user, userStores]);

  // Cada vez que cambia la tienda seleccionada, actualiza negocioId y logo
  useEffect(() => {
    if (selectedTienda) {
      localStorage.setItem("selected_tienda", selectedTienda);

      if (selectedTienda !== "todas") {
        const store = tiendas.find(s => s.id === selectedTienda);
        setTiendaLogo(store?.logo || null);

        // Actualizar negocioId según la tienda seleccionada
        const neg =
          store?.negocioId ??
          tiendas.find(t => t.negocioId)?.negocioId ??
          null;

        if (neg) {
          setNegocioId(neg);
          localStorage.setItem("negocioId", neg);
        } else {
          setNegocioId(null);
          localStorage.removeItem("negocioId");
        }
      } else {
        setTiendaLogo(null);
        // En "todas", tomar el negocio de la primera tienda disponible
        const neg = tiendas.find(t => t.negocioId)?.negocioId ?? null;
        if (neg) {
          setNegocioId(neg);
          localStorage.setItem("negocioId", neg);
        } else {
          setNegocioId(null);
          localStorage.removeItem("negocioId");
        }
      }
    }
  }, [selectedTienda, tiendas]);

  const handleSetSelectedTienda = (id: string) => {
    // Solo Vendedor (no Medidor) tiene restricción de cambio
    if (user?.role === "Vendedor") {
      return;
    }

    setSelectedTienda(id);
    localStorage.setItem("selected_tienda", id);

    if (id !== "todas") {
      const store = tiendas.find(s => s.id === id);
      const neg =
        store?.negocioId ??
        tiendas.find(t => t.negocioId)?.negocioId ??
        null;

      setTiendaLogo(store?.logo || null);

      if (neg) {
        setNegocioId(neg);
        localStorage.setItem("negocioId", neg);
      } else {
        setNegocioId(null);
        localStorage.removeItem("negocioId");
      }
    } else {
      const neg = tiendas.find(t => t.negocioId)?.negocioId ?? null;
      setTiendaLogo(null);
      if (neg) {
        setNegocioId(neg);
        localStorage.setItem("negocioId", neg);
      } else {
        setNegocioId(null);
        localStorage.removeItem("negocioId");
      }
    }
  };

  const tiendaNombre =
    selectedTienda === "todas"
      ? "Todas las tiendas"
      : tiendas.find(t => t.id === selectedTienda)?.nombre || "Todas las tiendas";

  return (
    <StoreContext.Provider
      value={{
        selectedTienda,
        setSelectedTienda: handleSetSelectedTienda,
        tiendaNombre,
        tiendas,
        negocioId,
        hasMultipleStores,
        isVendedor,
        tiendaLogo,
        updateTiendaLogo,
        refreshTiendas,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}