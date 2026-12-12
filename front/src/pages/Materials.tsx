// src/pages/Materials.tsx
import { confirmarSiHayParecidos } from "@/lib/similares";
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  Package, Plus, Search, Edit, Trash2, 
  ArrowUpDown, CheckCircle2, XCircle, Loader2, Store, AlertTriangle,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import MaterialFormulario from './MaterialFormulario';
import MaterialTransferencia from './MaterialTransferencia';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  getMateriales,
  getMaterialTypes,
  getTiendas,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  addStock,
  transferStock,
  getMaterialStats,
  Material,
  Tienda,
  FiltrosMateriales,
  CreateMaterialData,
  UpdateMaterialData,
  AddStockData,
  TransferStockData,
  MaterialType,
} from '@/api/MaterialesApi';

const ITEMS_PER_PAGE = 20;

// Función para formatear números
const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

const calculateMargin = (purchasePrice: number, salePrice: number): number => {
  if (purchasePrice === 0) return 0;
  return ((salePrice - purchasePrice) / purchasePrice) * 100;
};

// Función para obtener el stock total de un material
// Si se selecciona una tienda específica, devuelve el stock de esa tienda
// Si está en "todas", devuelve la suma de todas las tiendas
// Si el stock es null (sin control), devuelve null
const getStockTotal = (
  stockPorTienda: { [key: string]: number | null } | null | undefined, 
  tiendaSeleccionada?: string
): number | null => {
  if (!stockPorTienda) return null;
  
  // Si hay una tienda seleccionada y no es "todas", devolver el stock de esa tienda
  if (tiendaSeleccionada && tiendaSeleccionada !== "todas") {
    const stock = stockPorTienda[tiendaSeleccionada];
    return stock === null || stock === undefined ? null : stock;
  }
  
  // Si está en "todas" o no hay tienda seleccionada, sumar todas
  // Pero si alguna tienda tiene null, el total es null (sin control)
  const values = Object.values(stockPorTienda);
  if (values.length === 0) return null;
  if (values.some(v => v === null || v === undefined)) return null;
  return values.reduce((sum, val) => sum + (val as number), 0);
};

// Helper para mostrar el stock formateado
const formatStock = (stock: number | null): string => {
  if (stock === null) return "Sin control";
  return stock.toString();
};

const hasLowStock = (
  stockPorTienda: { [key: string]: number | null } | null | undefined, 
  stockMinimo: { [key: string]: number } | null | undefined
): boolean => {
  if (!stockPorTienda || !stockMinimo) return false;
  for (const tiendaId of Object.keys(stockPorTienda)) {
    const stock = stockPorTienda[tiendaId];
    // Si no hay control de stock, no se considera stock bajo
    if (stock === null || stock === undefined) continue;
    const minimo = stockMinimo[tiendaId] || 0;
    if (stock < minimo) {
      return true;
    }
  }
  return false;
};

export default function MaterialsPage() {
  const { user } = useAuth();
  const { selectedTienda, tiendaNombre, tiendas: storeTiendas } = useStore();
  const isStoreAdmin = user?.role === "Administrador";

  const [materials, setMaterials] = useState<Material[]>([]);
  const [filteredMaterials, setFilteredMaterials] = useState<Material[]>([]);
  const [materialTypes, setMaterialTypes] = useState<MaterialType[]>([]);
  const [tiendasFromApi, setTiendasFromApi] = useState<Tienda[]>([]);

  const [materialTypeFilter, setMaterialTypeFilter] = useState<string>("todos");
  const [searchTerm, setSearchTerm] = useState("");
  const [showLowStock, setShowLowStock] = useState(false);

  const [materialSort, setMaterialSort] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'nombre', direction: 'asc' });

  const [loading, setLoading] = useState(false);
  const [loadingTypes, setLoadingTypes] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);

  const [isNewMaterialOpen, setIsNewMaterialOpen] = useState(false);
  const [isEditMaterialOpen, setIsEditMaterialOpen] = useState(false);
  const [isAddStockOpen, setIsAddStockOpen] = useState(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [isConfirmAddStockOpen, setIsConfirmAddStockOpen] = useState(false);
  const [isTransferStockOpen, setIsTransferStockOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Material | null>(null);
  const [stockToAdd, setStockToAdd] = useState("");
  const [selectedStockTienda, setSelectedStockTienda] = useState<string>("");

  const [editItem, setEditItem] = useState<Material | null>(null);

  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAddingStock, setIsAddingStock] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);

  const [lowStockCount, setLowStockCount] = useState(0);

  // Estado para la paginación
  const [currentPage, setCurrentPage] = useState(1);

  const [toast, setToast] = useState<{
    show: boolean;
    message: string;
    type: "success" | "error" | "cancel";
  }>({
    show: false,
    message: "",
    type: "success",
  });

  const filterTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoadRef = useRef(true);

  // Para Administradores: todas las tiendas del negocio
  // Para Vendedores: solo las tiendas asignadas
  const adminStoreIds = user?.tiendaIds ?? (user?.tiendaId ? [user.tiendaId] : []);
  
  // Determinar si mostrar el selector de tiendas (solo si hay más de una tienda disponible)
  const showStoreSelector = user?.role === "Administrador" 
    ? tiendasFromApi.length > 1  // Admin ve todas las tiendas del negocio
    : adminStoreIds.length > 1;  // Vendedor ve solo las que tiene asignadas

  const tiendasParaMapeo = useMemo(() => {
    if (tiendasFromApi && tiendasFromApi.length > 0) {
      return tiendasFromApi;
    }
    return storeTiendas;
  }, [tiendasFromApi, storeTiendas]);

  // Tiendas a las que el usuario tiene acceso
  const tiendasUsuario = useMemo(() => {
    // Si es Administrador, tiene acceso a TODAS las tiendas del negocio
    if (user?.role === "Administrador") {
      return tiendasParaMapeo;
    }
    
    // Si no es Admin, solo tiene acceso a las tiendas asignadas
    if (!showStoreSelector) {
      return tiendasParaMapeo.filter(t => t.id === user?.tiendaId);
    }
    return tiendasParaMapeo.filter(t => adminStoreIds.includes(t.id));
  }, [user?.role, showStoreSelector, adminStoreIds, user?.tiendaId, tiendasParaMapeo]);

  const getTiendaNombre = (tiendaId: string): string => {
    if (!tiendaId) return "Sin tienda";
    const tiendaIdStr = String(tiendaId);
    const tienda = tiendasParaMapeo.find(t => String(t.id) === tiendaIdStr);
    if (tienda) {
      return tienda.nombre;
    }
    return "Sin tienda";
  };

  // Cargar datos iniciales
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setLoadingTypes(true);
        setLoadingStats(true);

        const userStr = localStorage.getItem("opticavision_user");
        let negocioId = null;
        if (userStr) {
          try {
            const userData = JSON.parse(userStr);
            negocioId = userData?.negocioId || userData?.stores?.[0]?.id_negocio || null;
          } catch (e) {
            console.error("Error parsing user:", e);
          }
        }

        const [materialsData, typesData, tiendasData, statsData] = await Promise.all([
          getMateriales({ negocioId }),
          getMaterialTypes(),
          getTiendas(),
          getMaterialStats()
        ]);

        setMaterials(materialsData);
        setFilteredMaterials(materialsData);
        setMaterialTypes(typesData);
        setTiendasFromApi(tiendasData);
        setLowStockCount(statsData.lowStockCount || 0);
        isInitialLoadRef.current = false;
      } catch (error) {
        console.error("Error loading data:", error);
        showToast("Error al cargar los datos", "error");
      } finally {
        setLoading(false);
        setLoadingTypes(false);
        setLoadingStats(false);
      }
    };
    loadData();
  }, []);

  // Función de filtrado optimizada con debounce
  const filterMaterials = useCallback(async () => {
    if (isInitialLoadRef.current) return;

    try {
      setLoading(true);
      const filtros: FiltrosMateriales = {
        searchTerm: searchTerm || undefined,
        tipo: materialTypeFilter !== "todos" ? materialTypeFilter : undefined,
        showLowStock: showLowStock || undefined,
        sortKey: materialSort.key,
        sortDirection: materialSort.direction,
      };

      if (showStoreSelector && selectedTienda !== "todas") {
        filtros.tiendaId = selectedTienda;
      }

      const hasActiveFilters = searchTerm || (materialTypeFilter !== "todos") || showLowStock || (showStoreSelector && selectedTienda !== "todas");
      
      if (!hasActiveFilters) {
        const sorted = [...materials].sort((a, b) => {
          const key = materialSort.key;
          const direction = materialSort.direction === 'asc' ? 1 : -1;
          
          if (key === 'nombre') {
            return direction * a.nombre.localeCompare(b.nombre);
          } else if (key === 'tipo') {
            return direction * a.tipo.localeCompare(b.tipo);
          } else if (key === 'precioCompra') {
            return direction * (a.precioCompra - b.precioCompra);
          } else if (key === 'precioVenta') {
            return direction * (a.precioVenta - b.precioVenta);
          }
          return 0;
        });
        setFilteredMaterials(sorted);
        setLoading(false);
        return;
      }

      const filtered = await getMateriales(filtros);
      setFilteredMaterials(filtered);
    } catch (error) {
      console.error("Error filtering materials:", error);
    } finally {
      setLoading(false);
    }
  }, [materials, materialTypeFilter, searchTerm, materialSort, showStoreSelector, selectedTienda, showLowStock]);

  // Efecto de filtrado con debounce
  useEffect(() => {
    if (isInitialLoadRef.current) return;
    
    if (filterTimeoutRef.current) {
      clearTimeout(filterTimeoutRef.current);
    }
    
    filterTimeoutRef.current = setTimeout(() => {
      filterMaterials();
    }, 300);
    
    return () => {
      if (filterTimeoutRef.current) {
        clearTimeout(filterTimeoutRef.current);
      }
    };
  }, [filterMaterials]);

  // Actualizar conteo de stock bajo - con debounce (la primera vez ya vino con la carga inicial)
  const statsInicialRef = useRef(true);
  useEffect(() => {
    if (statsInicialRef.current) { if (materials.length > 0) statsInicialRef.current = false; return; }
    const updateLowStockCount = async () => {
      try {
        const stats = await getMaterialStats();
        setLowStockCount(stats.lowStockCount || 0);
      } catch (error) {
        console.error("Error updating low stock count:", error);
      }
    };
    
    const timeoutId = setTimeout(updateLowStockCount, 500);
    return () => clearTimeout(timeoutId);
  }, [materials]);

  // Resetear a la primera página cuando cambian los filtros
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, materialTypeFilter, showLowStock, selectedTienda, materialSort]);

  // Paginar los resultados filtrados
  const paginatedMaterials = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredMaterials.slice(startIndex, endIndex);
  }, [filteredMaterials, currentPage]);

  // Calcular total de páginas
  const totalPages = Math.ceil(filteredMaterials.length / ITEMS_PER_PAGE);

  // Navegación de páginas
  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      goToPage(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      goToPage(currentPage + 1);
    }
  };

  const showToast = (message: string, type: "success" | "error" | "cancel") => {
    setToast({ show: true, message, type });
    setTimeout(
      () => setToast({ show: false, message: "", type: "success" }),
      3000,
    );
  };

  const handleCancelAction = (action: string) => {
    showToast(`Se canceló ${action}`, "cancel");
  };

  const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    e.currentTarget.blur();
  };

  const handleMaterialSort = (key: string) => {
    setMaterialSort(current => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const openDialog = (setter: (value: boolean) => void, value: boolean) => {
    if (value) {
      window.history.pushState({ dialog: true }, '');
    }
    setter(value);
  };

  const handleAddStock = async () => {
    if (!selectedItem || !stockToAdd) return;

    const quantity = parseInt(stockToAdd);
    if (isNaN(quantity) || quantity <= 0) {
      showToast('Debes ingresar una cantidad válida', "error");
      return;
    }

    if (shouldShowStockTiendaSelector() && !selectedStockTienda) {
      showToast('Debes seleccionar una tienda', "error");
      return;
    }

    setIsAddingStock(true);
    try {
      let tiendaId: string;
      
      if (showStoreSelector && selectedTienda !== "todas") {
        tiendaId = selectedTienda;
      } else if (selectedStockTienda) {
        tiendaId = selectedStockTienda;
      } else {
        const tiendasDisponibles = Object.keys(selectedItem.stockPorTienda || {});
        if (tiendasDisponibles.length === 0) {
          showToast('No hay tiendas disponibles para este material', "error");
          return;
        }
        tiendaId = tiendasDisponibles[0];
      }

      // Obtener userId del usuario
      const userStr = localStorage.getItem("opticavision_user");
      let userId = null;
      if (userStr) {
        try {
          const userData = JSON.parse(userStr);
          userId = userData?.id_usuario || userData?.id || null;
        } catch (e) {
          console.error("Error parsing user:", e);
        }
      }

      const data: AddStockData = {
        materialId: selectedItem.id,
        tiendaId: tiendaId,
        cantidad: quantity,
        userId: userId
      };

      const updatedMaterial = await addStock(data);
      
      setMaterials(prev => prev.map(m => 
        m.id === updatedMaterial.id ? updatedMaterial : m
      ));

      showToast(
        `Stock actualizado: Se agregaron ${stockToAdd} unidades a ${selectedItem.nombre} en ${getTiendaNombre(tiendaId)}`,
        "success"
      );
      
      setIsAddStockOpen(false);
      setIsConfirmAddStockOpen(false);
      setSelectedItem(null);
      setStockToAdd("");
      setSelectedStockTienda("");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al agregar stock';
      showToast(errorMessage, "error");
    } finally {
      setIsAddingStock(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem) return;

    setIsDeleting(true);
    try {
      await deleteMaterial(selectedItem.id);
      setMaterials(prev => prev.filter(m => m.id !== selectedItem.id));
      showToast(`${selectedItem.tipo?.toUpperCase() === "MONTURA" ? "Montura" : "Producto"} eliminado: ${selectedItem.nombre}`, "error");

      setIsConfirmDeleteOpen(false);
      setSelectedItem(null);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al eliminar';
      showToast(errorMessage, "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleTransferStock = async (tiendaOrigen: string, tiendaDestino: string, cantidad: number) => {
    if (!selectedItem) return;

    setIsTransferring(true);
    try {
      // Obtener userId del usuario
      const userStr = localStorage.getItem("opticavision_user");
      let userId = null;
      if (userStr) {
        try {
          const userData = JSON.parse(userStr);
          userId = userData?.id_usuario || userData?.id || null;
        } catch (e) {
          console.error("Error parsing user:", e);
        }
      }

      const data: TransferStockData = {
        materialId: selectedItem.id,
        tiendaOrigen: tiendaOrigen,
        tiendaDestino: tiendaDestino,
        cantidad: cantidad,
        userId: userId
      };

      const updatedMaterial = await transferStock(data);
      
      setMaterials(prev => prev.map(m => 
        m.id === updatedMaterial.id ? updatedMaterial : m
      ));

      showToast(
        `Stock transferido: ${cantidad} unidades de ${getTiendaNombre(tiendaOrigen)} a ${getTiendaNombre(tiendaDestino)}`,
        "success"
      );
      setIsTransferStockOpen(false);
      setSelectedItem(null);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al transferir stock';
      showToast(errorMessage, "error");
    } finally {
      setIsTransferring(false);
    }
  };

  const openAddStock = (item: Material) => {
    setSelectedItem(item);
    
    const tiendasDelMaterial = Object.keys(item.stockPorTienda || {});
    
    // Si solo hay una tienda en el material, seleccionarla automáticamente
    if (tiendasDelMaterial.length === 1) {
      setSelectedStockTienda(tiendasDelMaterial[0]);
    } 
    // Si el Admin tiene seleccionada "todas" o una tienda específica
    else if (showStoreSelector && selectedTienda !== "todas") {
      setSelectedStockTienda(selectedTienda);
    } 
    // Si el Admin tiene seleccionada "todas", dejar vacío para que elija
    else {
      setSelectedStockTienda("");
    }
    
    openDialog(setIsAddStockOpen, true);
  };

  const confirmAddStock = () => {
    if (!selectedItem || !stockToAdd) {
      showToast('Debes ingresar una cantidad', "error");
      return;
    }

    const quantity = parseInt(stockToAdd);
    if (isNaN(quantity) || quantity <= 0) {
      showToast('Debes ingresar una cantidad válida', "error");
      return;
    }

    if (shouldShowStockTiendaSelector() && !selectedStockTienda) {
      showToast('Debes seleccionar una tienda', "error");
      return;
    }

    openDialog(setIsConfirmAddStockOpen, true);
  };

  const confirmDelete = (item: Material) => {
    setSelectedItem(item);
    openDialog(setIsConfirmDeleteOpen, true);
  };

  const openTransferStock = (item: Material) => {
    setSelectedItem(item);
    openDialog(setIsTransferStockOpen, true);
  };

  // Extraer nombres de tipos para el filtro
  const uniqueTypeNames = useMemo(() => {
    const names = materialTypes.map(t => t.nombre_tipo_material);
    return [...new Set(names)];
  }, [materialTypes]);

  // Función para determinar si debe mostrar el selector de tienda para stock
  const shouldShowStockTiendaSelector = (): boolean => {
    if (!selectedItem) return false;
    
    const tiendasDelMaterial = Object.keys(selectedItem.stockPorTienda || {});
    
    // Si el material solo está en una tienda, no mostrar selector
    if (tiendasDelMaterial.length <= 1) {
      return false;
    }
    
    // Si es Administrador y está en "todas", mostrar selector para elegir
    if (user?.role === "Administrador" && selectedTienda === "todas") {
      return true;
    }
    
    // Si es Administrador y tiene más de una tienda disponible, mostrar selector
    if (user?.role === "Administrador" && tiendasUsuario.length > 1) {
      return true;
    }
    
    // Si es Vendedor y tiene más de una tienda asignada, mostrar selector
    if (user?.role !== "Administrador" && tiendasUsuario.length > 1) {
      return true;
    }
    
    // En cualquier otro caso, no mostrar selector
    return false;
  };

  const getTiendaDestino = () => {
    if (!selectedItem) return "";
    
    const tiendasDelMaterial = Object.keys(selectedItem.stockPorTienda || {});
    
    // Si solo hay una tienda en el material, usarla
    if (tiendasDelMaterial.length === 1) {
      return tiendasDelMaterial[0];
    }
    
    // Si el Admin tiene seleccionada una tienda específica (no "todas")
    if (user?.role === "Administrador" && selectedTienda !== "todas") {
      return selectedTienda;
    }
    
    // Si el Vendedor tiene seleccionada una tienda específica
    if (user?.role !== "Administrador" && selectedTienda !== "todas") {
      return selectedTienda;
    }
    
    // Si hay una tienda seleccionada en el estado
    if (selectedStockTienda) {
      return selectedStockTienda;
    }
    
    // Si solo hay una tienda disponible para el usuario
    if (tiendasUsuario.length === 1) {
      return tiendasUsuario[0].id;
    }
    
    return "";
  };

  if (loading && materials.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Cargando materiales...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Toast Notification */}
      {toast.show && (
        <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top-2">
          <div
            className={`rounded-lg shadow-lg p-4 flex items-center gap-3 ${
              toast.type === "success" 
                ? "bg-green-500" 
                : toast.type === "cancel" 
                  ? "bg-stone-200 text-stone-800" 
                  : "bg-red-500"
            } text-white`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : toast.type === "cancel" ? (
              <XCircle className="h-5 w-5 text-stone-600" />
            ) : (
              <XCircle className="h-5 w-5" />
            )}
            <p className={toast.type === "cancel" ? "text-stone-800" : "text-white"}>{toast.message}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Productos</h1>
          <p className="text-muted-foreground text-sm md:text-base">
            Monturas, franelas, estuches y productos de venta directa. Las lunas van en Orgánicos.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button 
                variant={showLowStock ? "default" : "outline"} 
                className={cn(
                  "shrink-0",
                  showLowStock && "bg-amber-500 hover:bg-amber-600 text-white border-amber-500"
                )}
              >
                <AlertTriangle className="h-4 w-4 mr-2" />
                Stock Bajo
                {lowStockCount > 0 && (
                  <Badge variant="secondary" className="ml-2 bg-white/20 text-white">
                    {lowStockCount}
                  </Badge>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="font-medium">Filtrar por stock bajo</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowLowStock(!showLowStock)}
                  >
                    {showLowStock ? 'Desactivar' : 'Activar'}
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Muestra solo productos que tienen stock por debajo del mínimo en alguna tienda.
                </p>
                {lowStockCount > 0 && (
                  <div className="text-sm text-amber-600 font-medium">
                    {lowStockCount} productos en alerta
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {isStoreAdmin && (
            <Button 
              variant="default" 
              className="shrink-0 bg-green-500 hover:bg-green-600" 
              onClick={() => {
                openDialog(setIsNewMaterialOpen, true);
              }}
              disabled={isCreating || isUpdating || isDeleting || isAddingStock}
            >
              <Plus className="h-4 w-4 mr-2" />
              Nuevo Producto
            </Button>
          )}
        </div>
      </div>

      <div className="text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
        <span>Mostrando:</span>
        <span className="font-medium text-foreground">
          {showStoreSelector && selectedTienda === "todas" 
            ? "Todas las tiendas" 
            : tiendaNombre || "Sin tienda seleccionada"}
        </span>
        {showStoreSelector && selectedTienda === "todas" && (
          <span className="text-xs text-muted-foreground ml-2">
            ({filteredMaterials.length} productos)
          </span>
        )}
        {showLowStock && (
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Stock bajo
          </Badge>
        )}
        {user?.role === "Administrador" && (
          <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
            Admin - {tiendasUsuario.length} tiendas
          </Badge>
        )}
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-4 md:pt-6">
          <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
            <div className="flex-1 flex gap-2">
              <Input
                placeholder="Buscar por nombre o código..."
                className="flex-1"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <Button variant="outline" className="shrink-0">
                <Search className="h-4 w-4 mr-2" />
                Buscar
              </Button>
            </div>
            <Select value={materialTypeFilter} onValueChange={setMaterialTypeFilter}>
              <SelectTrigger className="w-full sm:w-[200px] shrink-0">
                <SelectValue placeholder="Todos los tipos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los tipos</SelectItem>
                {uniqueTypeNames.map(typeName => (
                  <SelectItem key={typeName} value={typeName}>{typeName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Mobile Cards */}
      <div className="grid gap-3 md:hidden">
        {paginatedMaterials.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              No hay productos para mostrar
            </CardContent>
          </Card>
        ) : (
          paginatedMaterials.map((m) => {
            const stockTotal = getStockTotal(m.stockPorTienda, selectedTienda);
            const hasLow = hasLowStock(m.stockPorTienda, m.stockMinimo);
            const isAllStores = showStoreSelector && selectedTienda === "todas";
            
            return (
              <Card key={m.id} className={cn(hasLow && "border-amber-400 bg-amber-50/30")}>
                <CardContent className="pt-4">
                  <div className="flex justify-between items-start mb-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">{m.nombre}</p>
                        {hasLow && (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                        )}
                      </div>
                      {m.codigo && (
                        <p className="text-xs text-muted-foreground font-mono">{m.codigo}</p>
                      )}
                      <Badge variant="outline" className="mt-1">{m.tipo}</Badge>
                      {/* Solo mostrar el detalle de stock por tienda cuando está en "todas" */}
                      {isAllStores && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {Object.keys(m.stockPorTienda || {}).map(tiendaId => {
                            const stock = m.stockPorTienda?.[tiendaId];
                            const minimo = m.stockMinimo?.[tiendaId] || 0;
                            const isLow = stock !== null && stock !== undefined && stock < minimo;
                            const stockLabel = stock === null || stock === undefined ? "Sin control" : stock;
                            return (
                              <span 
                                key={tiendaId} 
                                className={cn(
                                  "inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded",
                                  isLow ? "bg-amber-200 text-amber-800" : "bg-muted/30"
                                )}
                              >
                                <Store className="w-2.5 h-2.5" />
                                {getTiendaNombre(tiendaId)}: {stockLabel}
                                {isLow && ` (min: ${minimo})`}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "shrink-0 ml-2",
                        hasLow 
                          ? "bg-amber-100 text-amber-800 border-amber-300" 
                          : stockTotal === null
                            ? "bg-gray-100 text-gray-800 border-gray-300"
                            : stockTotal <= 0 
                              ? "bg-red-100 text-red-800 border-red-300"
                              : "bg-green-100 text-green-800 border-green-300"
                      )}
                    >
                      Stock: {formatStock(stockTotal)}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs mt-3">
                    <div>
                      <p className="text-muted-foreground">Venta</p>
                      <p className="font-semibold text-primary">Bs. {formatCurrency(m.precioVenta)}</p>
                    </div>
                    {isStoreAdmin && m.precioCompra > 0 && (
                      <>
                        <div>
                          <p className="text-muted-foreground">Compra</p>
                          <p className="font-semibold">Bs. {formatCurrency(m.precioCompra)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Margen</p>
                          <p className="font-semibold text-green-600">
                            {calculateMargin(m.precioCompra, m.precioVenta).toFixed(1)}%
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex justify-end gap-1 mt-3">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => openAddStock(m)}
                      disabled={isAddingStock || isDeleting}
                    >
                      <Package className="h-4 w-4 mr-1" />
                      Stock
                    </Button>
                    {isStoreAdmin && showStoreSelector && selectedTienda === "todas" && tiendasUsuario.length > 1 && (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => openTransferStock(m)}
                        disabled={isAddingStock || isDeleting || isTransferring}
                        className="text-blue-600 hover:text-blue-700"
                      >
                        <Store className="h-4 w-4 mr-1" />
                        Transferir
                      </Button>
                    )}
                    {isStoreAdmin && (
                      <>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8" 
                          onClick={() => {
                            setEditItem(m);
                            openDialog(setIsEditMaterialOpen, true);
                          }}
                          disabled={isUpdating || isDeleting}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:bg-red-100 hover:text-red-600"
                          onClick={() => confirmDelete(m)}
                          disabled={isDeleting}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block">
        <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
          <CardTitle>Inventario</CardTitle>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              Mostrando {paginatedMaterials.length > 0 ? ((currentPage - 1) * ITEMS_PER_PAGE) + 1 : 0} - {Math.min(currentPage * ITEMS_PER_PAGE, filteredMaterials.length)} de {filteredMaterials.length}
            </span>
            {showLowStock && (
              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                <AlertTriangle className="w-3 h-3 mr-1" />
                Mostrando solo stock bajo
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th 
                    className="text-left py-3 px-2 font-medium text-sm cursor-pointer hover:text-primary"
                    onClick={() => handleMaterialSort('nombre')}
                  >
                    <div className="flex items-center gap-1">
                      Nombre
                      <ArrowUpDown className="h-4 w-4" />
                    </div>
                  </th>
                  <th 
                    className="text-left py-3 px-2 font-medium text-sm cursor-pointer hover:text-primary"
                    onClick={() => handleMaterialSort('tipo')}
                  >
                    <div className="flex items-center gap-1">
                      Tipo
                      <ArrowUpDown className="h-4 w-4" />
                    </div>
                  </th>
                  {isStoreAdmin && (
                    <th 
                      className="text-left py-3 px-2 font-medium text-sm cursor-pointer hover:text-primary"
                      onClick={() => handleMaterialSort('precioCompra')}
                    >
                      <div className="flex items-center gap-1">
                        Precio Compra
                        <ArrowUpDown className="h-4 w-4" />
                      </div>
                    </th>
                  )}
                  <th 
                    className="text-left py-3 px-2 font-medium text-sm cursor-pointer hover:text-primary"
                    onClick={() => handleMaterialSort('precioVenta')}
                  >
                    <div className="flex items-center gap-1">
                      Precio Venta
                      <ArrowUpDown className="h-4 w-4" />
                    </div>
                  </th>
                  {isStoreAdmin && (
                    <th className="text-left py-3 px-2 font-medium text-sm">Margen</th>
                  )}
                  <th className="text-left py-3 px-2 font-medium text-sm">Stock</th>
                  <th className="text-left py-3 px-2 font-medium text-sm">Código</th>
                  <th className="text-right py-3 px-2 font-medium text-sm">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginatedMaterials.length === 0 ? (
                  <tr>
                    <td colSpan={isStoreAdmin ? 8 : 7} className="py-8 text-center text-muted-foreground">
                      No hay productos para mostrar
                    </td>
                  </tr>
                ) : (
                  paginatedMaterials.map((m) => {
                    const stockTotal = getStockTotal(m.stockPorTienda, selectedTienda);
                    const hasLow = hasLowStock(m.stockPorTienda, m.stockMinimo);
                    const isAllStores = showStoreSelector && selectedTienda === "todas";
                    
                    return (
                      <tr key={m.id} className={cn("border-b last:border-0", hasLow && "bg-amber-50/30")}>
                        <td className="py-3 px-2">
                          <div>
                            <div className="flex items-center gap-2 font-medium">
                              {m.nombre}
                              {hasLow && (
                                <AlertTriangle className="w-4 h-4 text-amber-500" />
                              )}
                            </div>
                            {/* Solo mostrar el detalle de stock por tienda cuando está en "todas" */}
                            {isAllStores && (
                              <div className="flex flex-wrap gap-1 mt-0.5">
                                {Object.keys(m.stockPorTienda || {}).map(tiendaId => {
                                  const stock = m.stockPorTienda?.[tiendaId];
                                  const minimo = m.stockMinimo?.[tiendaId] || 0;
                                  const isLow = stock !== null && stock !== undefined && stock < minimo;
                                  const stockLabel = stock === null || stock === undefined ? "Sin control" : stock;
                                  return (
                                    <span 
                                      key={tiendaId} 
                                      className={cn(
                                        "inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded",
                                        isLow ? "bg-amber-200 text-amber-800 font-medium" : "bg-muted/30"
                                      )}
                                    >
                                      <Store className="w-2.5 h-2.5" />
                                      {getTiendaNombre(tiendaId)}: {stockLabel}
                                      {isLow && ` (min: ${minimo})`}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <Badge variant="outline">{m.tipo}</Badge>
                        </td>
                        {isStoreAdmin && (
                          <td className="py-3 px-2">
                            {m.precioCompra > 0 ? `Bs. ${formatCurrency(m.precioCompra)}` : '—'}
                          </td>
                        )}
                        <td className="py-3 px-2 font-semibold text-primary">Bs. {formatCurrency(m.precioVenta)}</td>
                        {isStoreAdmin && (
                          <td className="py-3 px-2 text-green-600 font-semibold">
                            {m.precioCompra > 0 ? `${calculateMargin(m.precioCompra, m.precioVenta).toFixed(1)}%` : '—'}
                          </td>
                        )}
                        <td className="py-3 px-2">
                          <Badge
                            variant="outline"
                            className={cn(
                              hasLow 
                                ? "bg-amber-100 text-amber-800 border-amber-300" 
                                : stockTotal === null
                                  ? "bg-gray-100 text-gray-800 border-gray-300"
                                  : stockTotal <= 0 
                                    ? "bg-red-100 text-red-800 border-red-300"
                                    : "bg-green-100 text-green-800 border-green-300"
                            )}
                          >
                            {formatStock(stockTotal)}
                          </Badge>
                        </td>
                        <td className="py-3 px-2">
                          {m.codigo ? (
                            <span className="font-mono text-xs">{m.codigo}</span>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <div className="flex justify-end gap-1">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => openAddStock(m)}
                              disabled={isAddingStock || isDeleting}
                            >
                              <Package className="h-4 w-4 mr-1" />
                              Stock
                            </Button>
                            {isStoreAdmin && showStoreSelector && selectedTienda === "todas" && tiendasUsuario.length > 1 && (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => openTransferStock(m)}
                                disabled={isAddingStock || isDeleting || isTransferring}
                                className="text-blue-600 hover:text-blue-700"
                              >
                                <Store className="h-4 w-4 mr-1" />
                                Transferir
                              </Button>
                            )}
                            {isStoreAdmin && (
                              <>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  onClick={() => {
                                    setEditItem(m);
                                    openDialog(setIsEditMaterialOpen, true);
                                  }}
                                  disabled={isUpdating || isDeleting}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => confirmDelete(m)}
                                  className="hover:bg-red-100 hover:text-red-600"
                                  disabled={isDeleting}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Paginación */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between flex-wrap gap-4 pt-4 border-t mt-4">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={goToPreviousPage}
                  disabled={currentPage === 1}
                  className="h-8"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </Button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNumber;
                    if (totalPages <= 5) {
                      pageNumber = i + 1;
                    } else if (currentPage <= 3) {
                      pageNumber = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNumber = totalPages - 4 + i;
                    } else {
                      pageNumber = currentPage - 2 + i;
                    }
                    
                    return (
                      <Button
                        key={pageNumber}
                        variant={currentPage === pageNumber ? "default" : "outline"}
                        size="sm"
                        onClick={() => goToPage(pageNumber)}
                        className={cn(
                          "h-8 w-8",
                          currentPage === pageNumber && "pointer-events-none"
                        )}
                      >
                        {pageNumber}
                      </Button>
                    );
                  })}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={goToNextPage}
                  disabled={currentPage === totalPages}
                  className="h-8"
                >
                  Siguiente
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>

              <span className="text-xs text-muted-foreground">
                Página {currentPage} de {totalPages}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Diálogos */}
      <MaterialFormulario
        open={isNewMaterialOpen}
        onOpenChange={(open) => {
          if (!open && !isCreating) {
            handleCancelAction('la creación');
          }
          setIsNewMaterialOpen(open);
        }}
        mode="create"
        materialTypes={materialTypes}
        tiendasUsuario={tiendasUsuario}
        showStoreSelector={showStoreSelector}
        isStoreAdmin={isStoreAdmin}
        onSave={async (data) => {
          setIsCreating(true);
          try {
            const materialData: CreateMaterialData = {
              nombre: data.nombre || "",
              tipo: data.tipo || "",
              codigo: data.codigo || null,
              precioCompra: data.precioCompra || 0,
              precioVenta: data.precioVenta || 0,
              stockPorTienda: data.stockPorTienda || {},
              stockMinimoPorTienda: data.stockMinimoPorTienda || {},
              tiendasSeleccionadas: data.tiendasSeleccionadas || []
            };

            if (!confirmarSiHayParecidos(materialData.nombre, materials.filter((m) => m.tipo?.toUpperCase() === materialData.tipo.toUpperCase()).map((m) => m.nombre), "un producto")) return;
            const newMaterial = await createMaterial(materialData);
            setMaterials(prev => [...prev, newMaterial]);
            
            const newTypes = await getMaterialTypes();
            setMaterialTypes(newTypes);
            
            showToast(
              `${data.tipo?.toUpperCase() === "MONTURA" ? "Montura" : "Producto"} creado: ${data.nombre}`,
              "success"
            );
            setIsNewMaterialOpen(false);
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Error al crear';
            showToast(errorMessage, "error");
          } finally {
            setIsCreating(false);
          }
        }}
        onCancel={() => {
          setIsNewMaterialOpen(false);
          handleCancelAction('la creación');
        }}
        onUpdateTypes={setMaterialTypes}
      />

      <MaterialFormulario
        open={isEditMaterialOpen}
        onOpenChange={(open) => {
          if (!open && !isUpdating) {
            handleCancelAction('la edición');
            setEditItem(null);
          }
          setIsEditMaterialOpen(open);
        }}
        mode="edit"
        initialData={editItem}
        materialTypes={materialTypes}
        tiendasUsuario={tiendasUsuario}
        showStoreSelector={showStoreSelector}
        isStoreAdmin={isStoreAdmin}
        onSave={async (data) => {
          if (!editItem) return;
          setIsUpdating(true);
          try {
            const updateData: UpdateMaterialData = {
              id: editItem.id,
              nombre: data.nombre || editItem.nombre,
              tipo: data.tipo || editItem.tipo,
              codigo: data.codigo !== undefined ? data.codigo : editItem.codigo,
              precioCompra: data.precioCompra !== undefined ? data.precioCompra : editItem.precioCompra,
              precioVenta: data.precioVenta !== undefined ? data.precioVenta : editItem.precioVenta,
              stockPorTienda: data.stockPorTienda || editItem.stockPorTienda,
              stockMinimoPorTienda: data.stockMinimoPorTienda || editItem.stockMinimo,
              tiendasSeleccionadas: data.tiendasSeleccionadas || Object.keys(editItem.stockPorTienda || {})
            };

            const updatedMaterial = await updateMaterial(editItem.id, updateData);
            setMaterials(prev => prev.map(m => m.id === updatedMaterial.id ? updatedMaterial : m));
            
            showToast(
              `${data.tipo?.toUpperCase() === "MONTURA" ? "Montura" : "Producto"} actualizado: ${data.nombre}`,
              "success"
            );
            setIsEditMaterialOpen(false);
            setEditItem(null);
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Error al actualizar';
            showToast(errorMessage, "error");
          } finally {
            setIsUpdating(false);
          }
        }}
        onCancel={() => {
          setIsEditMaterialOpen(false);
          handleCancelAction('la edición');
          setEditItem(null);
        }}
        onUpdateTypes={setMaterialTypes}
      />

      {/* Add Stock Dialog */}
      <Dialog open={isAddStockOpen} onOpenChange={(open) => {
        if (!open && !isAddingStock) {
          handleCancelAction('agregar stock');
          setSelectedItem(null);
          setStockToAdd('');
          setSelectedStockTienda('');
        }
        setIsAddStockOpen(open);
      }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Agregar Stock</DialogTitle>
            <DialogDescription>
              {selectedItem?.nombre}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Stock Actual por Tienda</Label>
              {selectedItem && Object.keys(selectedItem.stockPorTienda || {}).map(tiendaId => {
                const stock = selectedItem.stockPorTienda?.[tiendaId];
                const minimo = selectedItem.stockMinimo?.[tiendaId] || 0;
                const isLow = stock !== null && stock !== undefined && stock < minimo;
                const stockLabel = stock === null || stock === undefined ? "Sin control" : `${stock} unidades`;
                return (
                  <div key={tiendaId} className="flex justify-between text-sm">
                    <span>{getTiendaNombre(tiendaId)}:</span>
                    <span className={cn("font-semibold", isLow && "text-amber-600")}>
                      {stockLabel} {isLow && `(min: ${minimo})`}
                    </span>
                  </div>
                );
              })}
              <div className="flex justify-between text-sm font-medium border-t pt-1">
                <span>Total:</span>
                <span>
                  {formatStock(getStockTotal(selectedItem?.stockPorTienda))}
                  {getStockTotal(selectedItem?.stockPorTienda) !== null ? " unidades" : ""}
                </span>
              </div>
            </div>
            
            {/* Mostrar selector de tienda solo si hay múltiples tiendas y el material está en múltiples tiendas */}
            {shouldShowStockTiendaSelector() && (
              <div className="space-y-2">
                <Label>Seleccionar tienda destino</Label>
                <Select 
                  value={selectedStockTienda} 
                  onValueChange={setSelectedStockTienda}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar tienda" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedItem && Object.keys(selectedItem.stockPorTienda || {}).map(tiendaId => (
                      <SelectItem key={tiendaId} value={tiendaId}>
                        {getTiendaNombre(tiendaId)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!selectedStockTienda && (
                  <p className="text-xs text-amber-600">Debes seleccionar una tienda para agregar stock</p>
                )}
              </div>
            )}
            
            {/* Mostrar la tienda destino automática si solo hay una opción */}
            {!shouldShowStockTiendaSelector() && selectedItem && (() => {
              const tiendaId = getTiendaDestino();
              if (tiendaId) {
                return (
                  <div className="space-y-2">
                    <Label>Tienda destino</Label>
                    <div className="text-sm font-medium bg-muted/30 p-2 rounded-md">
                      {getTiendaNombre(tiendaId)}
                    </div>
                  </div>
                );
              }
              return null;
            })()}
            
            <div className="space-y-2">
              <Label>Cantidad a Agregar</Label>
              <Input
                type="number"
                value={stockToAdd}
                onChange={(e) => setStockToAdd(e.target.value)}
                placeholder="0"
                min="1"
                onWheel={handleWheel}
                className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                disabled={isAddingStock}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsAddStockOpen(false);
                handleCancelAction('agregar stock');
              }}
              disabled={isAddingStock}
            >
              Cancelar
            </Button>
            <Button 
              variant="default" 
              onClick={confirmAddStock} 
              disabled={isAddingStock || (shouldShowStockTiendaSelector() && !selectedStockTienda)} 
              className="bg-green-500 hover:bg-green-600"
            >
              {isAddingStock ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Agregando...
                </>
              ) : (
                'Agregar Stock'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Add Stock Dialog */}
      <Dialog open={isConfirmAddStockOpen} onOpenChange={(open) => {
        if (!open) handleCancelAction('agregar stock');
        setIsConfirmAddStockOpen(open);
      }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirmar Agregar Stock</DialogTitle>
            <DialogDescription>
              ¿Estás seguro de que deseas agregar stock?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground whitespace-pre-line">
              Se agregarán {stockToAdd} unidades a "{selectedItem?.nombre}".
              {"\n\n"}
              {(() => {
                let tiendaId = getTiendaDestino();
                if (!tiendaId && selectedItem) {
                  const tiendas = Object.keys(selectedItem.stockPorTienda || {});
                  tiendaId = tiendas[0] || "";
                }
                return tiendaId ? `Tienda destino: ${getTiendaNombre(tiendaId)}` : "Tienda destino: No seleccionada";
              })()}
              {"\n\n"}
              Stock actual total: {formatStock(getStockTotal(selectedItem?.stockPorTienda))}
              {getStockTotal(selectedItem?.stockPorTienda) !== null ? " unidades" : ""}.
              {"\n"}
              Stock final total: {(() => {
                const current = getStockTotal(selectedItem?.stockPorTienda);
                if (current === null) return "Sin control";
                return `${current + parseInt(stockToAdd || "0")} unidades`;
              })()}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsConfirmAddStockOpen(false);
                handleCancelAction('agregar stock');
              }}
              className="bg-stone-200 text-stone-800 hover:bg-stone-300 border-0"
              disabled={isAddingStock}
            >
              Cancelar
            </Button>
            <Button variant="default" onClick={handleAddStock} disabled={isAddingStock} className="bg-green-500 hover:bg-green-600">
              {isAddingStock ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Agregando...
                </>
              ) : (
                'Confirmar'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Stock Dialog */}
      <MaterialTransferencia
        open={isTransferStockOpen}
        onOpenChange={(open) => {
          if (!open) {
            handleCancelAction('la transferencia de stock');
            setSelectedItem(null);
          }
          setIsTransferStockOpen(open);
        }}
        material={selectedItem as any}
        tiendasDisponibles={tiendasParaMapeo}
        tiendasUsuario={tiendasUsuario}
        getTiendaNombre={getTiendaNombre}
        onTransfer={handleTransferStock}
        onCancel={() => {
          setIsTransferStockOpen(false);
          handleCancelAction('la transferencia de stock');
          setSelectedItem(null);
        }}
        isLoading={isTransferring}
      />

      {/* Confirm Delete Dialog */}
      <Dialog open={isConfirmDeleteOpen} onOpenChange={(open) => {
        if (!open) {
          handleCancelAction('la eliminación');
          setSelectedItem(null);
        }
        setIsConfirmDeleteOpen(open);
      }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirmar Eliminación</DialogTitle>
            <DialogDescription>
              ¿Estás seguro de que deseas eliminar este producto?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Esta acción no se puede deshacer. El producto será eliminado permanentemente.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsConfirmDeleteOpen(false);
                handleCancelAction('la eliminación');
              }}
              className="bg-stone-200 text-stone-800 hover:bg-stone-300 border-0"
              disabled={isDeleting}
            >
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Eliminando...
                </>
              ) : (
                'Eliminar'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}