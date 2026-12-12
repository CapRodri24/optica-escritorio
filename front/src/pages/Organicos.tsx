// src/pages/Organicos.tsx
import { confirmarSiHayParecidos } from "@/lib/similares";
import { useState, useEffect, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Edit, ArrowUpDown, CheckCircle2, XCircle, Store, AlertTriangle, Eye, EyeOff, ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { useAuth } from "@/context/AuthContext";
import OrganicoFormulario from "./OrganicoFormulario";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  getOrganicos,
  deleteOrganico,
  Organico,
  OrganicoStats,
  createOrganico,
  updateOrganico
} from "@/api/OrganicosApi";
import { getTiendasDisponibles } from "@/api/OrganicoFormularioApi";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ToastState {
  show: boolean;
  message: string;
  type: "success" | "error" | "cancel";
}

interface Tienda {
  id: string;
  nombre: string;
}

const COLORS = [
  "hsl(var(--primary) / 0.35)",
  "hsl(160 60% 45% / 0.35)",
  "hsl(30 80% 55% / 0.35)",
  "hsl(270 60% 55% / 0.35)",
  "hsl(0 70% 55% / 0.35)",
  "hsl(200 70% 50% / 0.35)",
];

const ITEMS_PER_PAGE = 20;

const formatQuarter = (value: number): string => value.toFixed(2);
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

// Función para obtener el color del badge según el tipo
const getTipoBadgeColor = (tipo: string): string => {
  switch (tipo) {
    case 'Monofocal':
      return 'bg-blue-100 text-blue-800 border-blue-300';
    case 'Bifocal':
      return 'bg-purple-100 text-purple-800 border-purple-300';
    case 'Multifocal':
      return 'bg-green-100 text-green-800 border-green-300';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-300';
  }
};

const Organicos = () => {
  const { selectedTienda, tiendaNombre, negocioId, tiendas } = useStore();
  const { user } = useAuth();
  
  const [toast, setToast] = useState<ToastState>({
    show: false,
    message: "",
    type: "success",
  });

  // Estado para el diálogo de confirmación
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    id: string;
    nombre: string;
  }>({
    open: false,
    id: "",
    nombre: "",
  });

  // Estado para controlar qué cards están expandidas
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());

  // Estado para la paginación
  const [currentPage, setCurrentPage] = useState(1);

  const showToast = (message: string, type: "success" | "error" | "cancel") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3000);
  };

  const [organicos, setOrganicos] = useState<Organico[]>([]);
  const [editing, setEditing] = useState(false);
  const [editingOrganico, setEditingOrganico] = useState<Organico | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState<string>("todos");
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'nombre', direction: 'asc' });
  const [tiendasDisponibles, setTiendasDisponibles] = useState<Tienda[]>([]);

  // Cargar tiendas disponibles
  useEffect(() => {
    const loadTiendas = async () => {
      try {
        const data = await getTiendasDisponibles();
        setTiendasDisponibles(data);
      } catch (error) {
        console.error("Error loading tiendas:", error);
      }
    };
    loadTiendas();
  }, []);

  // Cargar orgánicos
  const loadOrganicos = async () => {
    try {
      setLoading(true);
      const data = await getOrganicos(negocioId || undefined);
      setOrganicos(data);
    } catch (error) {
      console.error("Error loading organicos:", error);
      showToast("Error al cargar los orgánicos", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrganicos();
  }, [negocioId]);

  // Filtrar orgánicos
  const filteredOrganicos = useMemo(() => {
    let filtered = [...organicos];

    if (searchTerm) {
      filtered = filtered.filter(o =>
        o.nombre.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (tipoFiltro !== "todos") {
      filtered = filtered.filter(o => (o.tipo || "Monofocal").toUpperCase() === tipoFiltro.toUpperCase());
    }

    filtered.sort((a, b) => {
      if (sortConfig.key === 'nombre') {
        return sortConfig.direction === 'asc' 
          ? a.nombre.localeCompare(b.nombre)
          : b.nombre.localeCompare(a.nombre);
      }
      return 0;
    });

    return filtered;
  }, [organicos, searchTerm, tipoFiltro, sortConfig]);

  // Paginar los resultados filtrados
  const paginatedOrganicos = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredOrganicos.slice(startIndex, endIndex);
  }, [filteredOrganicos, currentPage]);

  // Calcular total de páginas
  const totalPages = Math.ceil(filteredOrganicos.length / ITEMS_PER_PAGE);

  // Resetear a la primera página cuando cambia el filtro o búsqueda
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, tipoFiltro, sortConfig]);

  const handleGuardarOrganico = async (organico: Organico) => {
    try {
      if (editingOrganico) {
        const updated = await updateOrganico({
          id: organico.id,
          nombre: organico.nombre,
          tipo: organico.tipo,
          rangos: organico.rangos
        });
        setOrganicos(prev => prev.map(o => o.id === updated.id ? updated : o));
        showToast(`Orgánico "${organico.nombre}" actualizado exitosamente`, "success");
      } else {
        if (!confirmarSiHayParecidos(organico.nombre, organicos.map((o) => o.nombre), "un orgánico")) return;
        const newOrganico = await createOrganico({
          nombre: organico.nombre,
          tipo: organico.tipo,
          rangos: organico.rangos
        });
        setOrganicos(prev => [...prev, newOrganico]);
        showToast(`Orgánico "${newOrganico.nombre}" creado exitosamente`, "success");
      }
      setEditing(false);
      setEditingOrganico(null);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al guardar el orgánico';
      showToast(errorMessage, "error");
    }
  };

  const handleEditarOrganico = (organico: Organico) => {
    setEditingOrganico(organico);
    setEditing(true);
  };

  const handleCancelarEdicion = () => {
    setEditing(false);
    setEditingOrganico(null);
    showToast("Se canceló la edición del orgánico", "cancel");
  };

  // Abrir diálogo de confirmación para eliminar
  const handleConfirmarEliminar = (id: string, nombre: string) => {
    setConfirmDialog({
      open: true,
      id,
      nombre,
    });
  };

  // Ejecutar eliminación después de confirmar
  const handleEliminarOrganico = async () => {
    const { id, nombre } = confirmDialog;
    
    try {
      await deleteOrganico(id);
      setOrganicos(prev => prev.filter(o => o.id !== id));
      showToast(`Orgánico "${nombre}" eliminado exitosamente`, "success");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al eliminar el orgánico';
      // Mostrar mensaje más amigable si es porque está en uso
      if (errorMessage.includes("está siendo usado en lentes")) {
        showToast("No se puede eliminar el orgánico porque está siendo usado en lentes", "error");
      } else {
        showToast(errorMessage, "error");
      }
    } finally {
      setConfirmDialog({ open: false, id: "", nombre: "" });
    }
  };

  // Cancelar eliminación
  const handleCancelarEliminar = () => {
    setConfirmDialog({ open: false, id: "", nombre: "" });
    showToast("Eliminación cancelada", "cancel");
  };

  // Toggle expandir/contraer card
  const toggleExpand = (id: string) => {
    setExpandedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  // Navegación de páginas
  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      // Cerrar todas las cards expandidas al cambiar de página
      setExpandedCards(new Set());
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

  const getOrganicoStatsLocal = (org: Organico): OrganicoStats => {
    let totalCompra = 0, totalVenta = 0, count = 0, maxMargin = 0, minMargin = Infinity;

    org.rangos.forEach(r => {
      const margin = calculateMargin(r.precioCompra, r.precioVenta);
      totalCompra += r.precioCompra;
      totalVenta += r.precioVenta;
      count++;
      if (margin > maxMargin) maxMargin = margin;
      if (margin < minMargin) minMargin = margin;
    });

    const avgCompra = count > 0 ? totalCompra / count : 0;
    const avgVenta = count > 0 ? totalVenta / count : 0;
    const avgMargin = count > 0 ? calculateMargin(avgCompra, avgVenta) : 0;

    return {
      avgCompra,
      avgVenta,
      avgMargin,
      maxMargin: count > 0 ? maxMargin : 0,
      minMargin: count > 0 ? minMargin : 0,
      totalRangos: count
    };
  };

  // Obtener tiendas del usuario para el formulario
  const tiendasUsuario = useMemo(() => {
    if (!user) return [];
    if (tiendas && tiendas.length > 0) {
      return tiendas;
    }
    return tiendasDisponibles;
  }, [user, tiendas, tiendasDisponibles]);

  if (loading && organicos.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="mt-4 text-muted-foreground">Cargando orgánicos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-4 md:space-y-6 px-2 sm:px-0">
      {/* Toast de notificación */}
      {toast.show && (
        <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top-2">
          <div className={`rounded-lg shadow-lg p-4 flex items-center gap-3 ${
            toast.type === "success" ? "bg-green-500" : 
            toast.type === "cancel" ? "bg-stone-200 text-stone-800" : "bg-red-500"
          } text-white`}>
            {toast.type === "success" ? <CheckCircle2 className="h-5 w-5" /> :
             toast.type === "cancel" ? <XCircle className="h-5 w-5 text-stone-600" /> :
             <XCircle className="h-5 w-5" />}
            <p className={toast.type === "cancel" ? "text-stone-800" : "text-white"}>{toast.message}</p>
          </div>
        </div>
      )}

      {/* Diálogo de confirmación para eliminar */}
      <AlertDialog open={confirmDialog.open} onOpenChange={(open) => {
        if (!open) {
          setConfirmDialog({ open: false, id: "", nombre: "" });
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              ¿Eliminar orgánico?
            </AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar el orgánico <span className="font-semibold text-foreground">"{confirmDialog.nombre}"</span>?
              <br />
              <span className="text-xs text-muted-foreground">Esta acción no se puede deshacer.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancelarEliminar}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleEliminarOrganico}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Orgánicos y más</h1>
          <p className="text-sm text-muted-foreground">
            Gestión de materiales orgánicos y sus rangos de precios
          </p>
        </div>
        {!editing && (
          <Button onClick={() => { setEditing(true); setEditingOrganico(null); }} 
                  size="sm" className="bg-green-500 hover:bg-green-600">
            <Plus className="w-4 h-4 mr-1" /> Nuevo Orgánico
          </Button>
        )}
      </div>

      {/* Mostrar tienda seleccionada */}
      {!editing && (
        <div className="text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
          <Store className="w-4 h-4" />
          <span>Mostrando:</span>
          <span className="font-medium text-foreground">{tiendaNombre || "Sin tienda seleccionada"}</span>
        </div>
      )}

      {/* Buscador */}
      {!editing && (
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Buscar orgánico..."
            className="flex-1 px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {/* Filtro por tipo */}
          <div className="flex rounded-md border p-0.5 text-sm">
            {[["todos", "Todos"], ["Monofocal", "Monofocal"], ["Bifocal", "Bifocal"], ["Multifocal", "Multifocal"]].map(([v, t]) => (
              <button
                key={v}
                type="button"
                onClick={() => setTipoFiltro(v)}
                className={`rounded px-3 py-1.5 transition-colors ${tipoFiltro === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
              >
                {t}
                {v !== "todos" && (
                  <span className="ml-1 text-xs opacity-70">
                    {organicos.filter(o => (o.tipo || "Monofocal").toUpperCase() === v.toUpperCase()).length}
                  </span>
                )}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => setSortConfig(prev => ({
            key: 'nombre',
            direction: prev.key === 'nombre' && prev.direction === 'asc' ? 'desc' : 'asc'
          }))}>
            <ArrowUpDown className="w-4 h-4 mr-1" /> Ordenar por nombre
          </Button>
        </div>
      )}

      {/* Formulario de edición/creación */}
      {editing && (
        <OrganicoFormulario
          organicoInicial={editingOrganico}
          onGuardar={handleGuardarOrganico}
          onCancelar={handleCancelarEdicion}
          showToast={showToast}
          tiendasDisponibles={tiendasDisponibles}
          tiendasUsuario={tiendasUsuario}
        />
      )}

      {/* Lista de orgánicos */}
      {!editing && filteredOrganicos.length > 0 && (
        <div className="space-y-3">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <h2 className="text-sm font-semibold text-muted-foreground">
              Orgánicos Creados ({filteredOrganicos.length})
            </h2>
            <span className="text-xs text-muted-foreground">
              Mostrando {paginatedOrganicos.length > 0 ? ((currentPage - 1) * ITEMS_PER_PAGE) + 1 : 0} - {Math.min(currentPage * ITEMS_PER_PAGE, filteredOrganicos.length)} de {filteredOrganicos.length}
            </span>
          </div>

          {paginatedOrganicos.map((org) => {
            const stats = getOrganicoStatsLocal(org);
            const isExpanded = expandedCards.has(org.id);
            
            return (
              <Card key={org.id} className="p-4 hover:shadow-md transition-shadow">
                {/* Cabecera resumida - siempre visible */}
                <div className="flex justify-between items-center flex-wrap gap-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="font-semibold text-base">{org.nombre}</h3>
                    <Badge variant="outline" className={cn("text-xs", getTipoBadgeColor(org.tipo || 'Monofocal'))}>
                      {org.tipo || 'Monofocal'}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {stats.totalRangos} {stats.totalRangos === 1 ? 'rango' : 'rangos'}
                    </Badge>
                    {stats.avgMargin > 0 && (
                      <Badge variant="outline" className={cn(
                        "text-xs",
                        stats.avgMargin >= 50 ? "bg-green-100 text-green-800 border-green-300" :
                        stats.avgMargin >= 30 ? "bg-yellow-100 text-yellow-800 border-yellow-300" :
                        "bg-orange-100 text-orange-800 border-orange-300"
                      )}>
                        Margen promedio: {stats.avgMargin.toFixed(1)}%
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => toggleExpand(org.id)} 
                      className="h-8"
                    >
                      {isExpanded ? (
                        <EyeOff className="w-4 h-4 mr-1" />
                      ) : (
                        <Eye className="w-4 h-4 mr-1" />
                      )}
                      {isExpanded ? 'Ocultar' : 'Ver'}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleEditarOrganico(org)} className="h-8">
                      <Edit className="w-4 h-4 mr-1" /> Editar
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => handleConfirmarEliminar(org.id, org.nombre)} 
                      className="h-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <XCircle className="w-4 h-4 mr-1" /> Eliminar
                    </Button>
                  </div>
                </div>

                {/* Detalles - solo visibles cuando está expandido */}
                {isExpanded && (
                  <>
                    {/* Resumen de estadísticas */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 p-3 bg-muted/30 rounded-lg">
                      <div>
                        <p className="text-xs text-muted-foreground">Precio Compra Prom.</p>
                        <p className="font-semibold text-sm">Bs. {formatCurrency(stats.avgCompra)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Precio Venta Prom.</p>
                        <p className="font-semibold text-sm text-primary">Bs. {formatCurrency(stats.avgVenta)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Margen Promedio</p>
                        <p className={cn("font-semibold text-sm",
                          stats.avgMargin >= 50 ? "text-green-600" :
                          stats.avgMargin >= 30 ? "text-yellow-600" : "text-orange-600"
                        )}>{stats.avgMargin.toFixed(1)}%</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Rango de Margen</p>
                        <p className="font-semibold text-sm">
                          {stats.minMargin === Infinity ? '—' : `${stats.minMargin.toFixed(1)}% - ${stats.maxMargin.toFixed(1)}%`}
                        </p>
                      </div>
                    </div>

                    {/* Detalle de rangos */}
                    <div className="space-y-2 mt-3">
                      {org.rangos.map((r, idx) => {
                        const ganancia = r.precioVenta - r.precioCompra;
                        const margen = calculateMargin(r.precioCompra, r.precioVenta);
                        
                        return (
                          <div key={r.id} className="border rounded-lg p-3 hover:bg-muted/10 transition-colors">
                            <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                              <div className="flex items-center gap-2 flex-1 flex-wrap">
                                <div className="w-3 h-3 rounded-sm flex-shrink-0" 
                                     style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                                <span className="font-medium">
                                  Esf: {formatQuarter(r.esferaInicio)} – {formatQuarter(r.esferaFin)}
                                </span>
                                <span className="text-muted-foreground">
                                  Cil: {formatQuarter(r.cilindroInicio)} – {formatQuarter(r.cilindroFin)}
                                </span>
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 pt-2 border-t">
                              <div>
                                <p className="text-[10px] text-muted-foreground">Compra</p>
                                <p className="font-medium text-xs">Bs. {formatCurrency(r.precioCompra)}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Venta</p>
                                <p className="font-medium text-xs text-primary">Bs. {formatCurrency(r.precioVenta)}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Ganancia</p>
                                <p className={cn("font-medium text-xs", ganancia > 0 ? "text-green-600" : "text-muted-foreground")}>
                                  Bs. {formatCurrency(ganancia)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] text-muted-foreground">Margen</p>
                                <p className={cn("font-medium text-xs",
                                  margen >= 50 ? "text-green-600" :
                                  margen >= 30 ? "text-yellow-600" : "text-orange-600"
                                )}>{margen.toFixed(1)}%</p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </Card>
            );
          })}

          {/* Paginación */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between flex-wrap gap-4 pt-4 border-t">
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
        </div>
      )}

      {!editing && filteredOrganicos.length === 0 && (
        <div className="text-center py-12 text-muted-foreground text-sm">
          No hay orgánicos creados. Presione "Nuevo Orgánico" para comenzar.
        </div>
      )}
    </div>
  );
};

export default Organicos;