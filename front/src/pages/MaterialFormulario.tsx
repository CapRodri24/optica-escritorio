// src/components/MaterialFormulario.tsx
import { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Store, Tag, PlusCircle, ChevronsUpDown, Pencil, Trash2, Search, X, Lock, Package, AlertTriangle, Ban } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import {
  createMaterialType,
  updateMaterialType,
  deleteMaterialType,
  getMaterialTypes,
  Tienda,
  MaterialType,
} from '@/api/MaterialesApi';

interface MaterialFormularioProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialData?: any;
  materialTypes: MaterialType[];
  tiendasUsuario: Tienda[];
  showStoreSelector: boolean;
  isStoreAdmin: boolean;
  onSave: (data: any) => void;
  onCancel: () => void;
  onUpdateTypes?: (types: MaterialType[]) => void;
}

interface FormData {
  nombre: string;
  tipo: string;
  codigo: string;
  precioCompra: string;
  precioVenta: string;
  tiendasSeleccionadas: string[];
  stockPorTienda: { [key: string]: string };
  stockMinimoPorTienda: { [key: string]: string };
  // true = la tienda NO controla stock (no hay registro en material_tienda)
  sinControlStockPorTienda: { [key: string]: boolean };
}

const MaterialFormulario = ({
  open,
  onOpenChange,
  mode,
  initialData,
  materialTypes,
  tiendasUsuario,
  showStoreSelector,
  isStoreAdmin,
  onSave,
  onCancel,
  onUpdateTypes
}: MaterialFormularioProps) => {
  const [formData, setFormData] = useState<FormData>({
    nombre: "",
    tipo: "",
    codigo: "",
    precioCompra: "",
    precioVenta: "",
    tiendasSeleccionadas: [],
    stockPorTienda: {},
    stockMinimoPorTienda: {},
    sinControlStockPorTienda: {},
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isTypeSelectorOpen, setIsTypeSelectorOpen] = useState(false);
  const [typeSearchTerm, setTypeSearchTerm] = useState("");
  const [isNewTypeOpen, setIsNewTypeOpen] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [localMaterialTypes, setLocalMaterialTypes] = useState<MaterialType[]>([]);
  const [editingType, setEditingType] = useState<string | null>(null);
  const [editTypeName, setEditTypeName] = useState("");
  const { toast } = useToast();

  // Actualizar tipos locales cuando cambian los props
  useEffect(() => {
    setLocalMaterialTypes(materialTypes || []);
  }, [materialTypes]);

  // Inicializar formulario (también cada vez que se abre)
  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialData) {
      const stockOriginal: { [key: string]: any } = initialData.stockPorTienda || {};
      const stockMinimoOriginal: { [key: string]: any } = initialData.stockMinimo || {};

      // Tiendas que tienen registro en material_tienda (aunque stock sea 0)
      const tiendasConRegistro = Object.keys(stockOriginal).map(id => String(id));

      const tiendasSeleccionadas = tiendasConRegistro;

      const stockPorTiendaStr: { [key: string]: string } = {};
      const stockMinimoStr: { [key: string]: string } = {};
      const sinControlStock: { [key: string]: boolean } = {};

      tiendasSeleccionadas.forEach(tiendaId => {
        const stockValue = stockOriginal[tiendaId];
        const stockNum = Number(stockValue);

        if (stockValue === null || stockValue === undefined || isNaN(stockNum)) {
          // Sin registro → sin control de stock
          sinControlStock[tiendaId] = true;
          stockPorTiendaStr[tiendaId] = "";
        } else {
          // Tiene registro (incluye stock = 0)
          sinControlStock[tiendaId] = false;
          stockPorTiendaStr[tiendaId] = String(stockNum);
        }

        const minimoValue = stockMinimoOriginal[tiendaId];
        const minimoNum = Number(minimoValue);
        stockMinimoStr[tiendaId] =
          minimoValue === null || minimoValue === undefined || isNaN(minimoNum)
            ? ""
            : String(minimoNum);
      });

      const newFormData = {
        nombre: initialData.nombre || "",
        tipo: initialData.tipo || "",
        codigo: initialData.codigo || "",
        precioCompra: initialData.precioCompra?.toString() || "",
        precioVenta: initialData.precioVenta?.toString() || "",
        tiendasSeleccionadas,
        stockPorTienda: stockPorTiendaStr,
        stockMinimoPorTienda: stockMinimoStr,
        sinControlStockPorTienda: sinControlStock,
      };
      setFormData(newFormData);
    } else if (mode === 'create') {
      const tiendasPorDefecto = tiendasUsuario.map(t => String(t.id));
      const stockPorDefecto = tiendasUsuario.reduce((acc, t) => ({ ...acc, [String(t.id)]: "" }), {});
      const stockMinimoPorDefecto = tiendasUsuario.reduce((acc, t) => ({ ...acc, [String(t.id)]: "" }), {});
      const sinControlPorDefecto = tiendasUsuario.reduce(
        (acc, t) => ({ ...acc, [String(t.id)]: false }),
        {}
      );
      setFormData({
        nombre: "",
        tipo: "",
        codigo: "",
        precioCompra: "",
        precioVenta: "",
        tiendasSeleccionadas: tiendasPorDefecto,
        stockPorTienda: stockPorDefecto,
        stockMinimoPorTienda: stockMinimoPorDefecto,
        sinControlStockPorTienda: sinControlPorDefecto,
      });
    }
  }, [mode, initialData, tiendasUsuario, open]);

  const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    e.currentTarget.blur();
  };

  const handleCreateType = async () => {
    if (!newTypeName.trim()) return;
    const trimmedName = newTypeName.trim();
    
    if (localMaterialTypes.some(t => t.nombre_tipo_material === trimmedName)) {
      toast({
        title: "Error",
        description: "Este tipo ya existe",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    try {
      const newTypes = await createMaterialType(trimmedName);
      setLocalMaterialTypes(newTypes);
      setFormData(prev => ({ ...prev, tipo: trimmedName }));
      setIsNewTypeOpen(false);
      setNewTypeName("");
      if (onUpdateTypes) onUpdateTypes(newTypes);
      toast({
        title: "Tipo creado",
        description: `"${trimmedName}" ha sido agregado`
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al crear tipo';
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditType = (typeName: string) => {
    setEditingType(typeName);
    setEditTypeName(typeName);
  };

  const handleSaveEditType = async () => {
    if (!editingType || !editTypeName.trim()) return;
    const trimmedName = editTypeName.trim();
    
    if (trimmedName !== editingType && localMaterialTypes.some(t => t.nombre_tipo_material === trimmedName)) {
      toast({
        title: "Error",
        description: "Este tipo ya existe",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    try {
      const newTypes = await updateMaterialType(editingType, trimmedName);
      setLocalMaterialTypes(newTypes);
      
      if (formData.tipo === editingType) {
        setFormData(prev => ({ ...prev, tipo: trimmedName }));
      }
      
      setEditingType(null);
      setEditTypeName("");
      if (onUpdateTypes) onUpdateTypes(newTypes);
      toast({
        title: "Tipo actualizado",
        description: `"${editingType}" → "${trimmedName}"`
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al actualizar tipo';
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteType = async (typeName: string) => {
    setIsLoading(true);
    try {
      const newTypes = await deleteMaterialType(typeName);
      setLocalMaterialTypes(newTypes);
      
      if (formData.tipo === typeName) {
        setFormData(prev => ({ ...prev, tipo: "" }));
      }
      
      if (onUpdateTypes) onUpdateTypes(newTypes);
      toast({
        title: "Tipo eliminado",
        description: `"${typeName}" ha sido eliminado`,
        variant: "destructive"
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al eliminar tipo';
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const cancelEditType = () => {
    setEditingType(null);
    setEditTypeName("");
  };

  const handleSubmit = () => {
    if (!formData.nombre.trim()) {
      toast({
        title: "Error",
        description: "El nombre es obligatorio",
        variant: "destructive"
      });
      return;
    }
    if (!formData.tipo) {
      toast({
        title: "Error",
        description: "Debe seleccionar un tipo",
        variant: "destructive"
      });
      return;
    }
    if (!formData.precioVenta || parseFloat(formData.precioVenta) <= 0) {
      toast({
        title: "Error",
        description: "El precio de venta es obligatorio",
        variant: "destructive"
      });
      return;
    }
    if (formData.tiendasSeleccionadas.length === 0) {
      toast({
        title: "Error",
        description: "Debe seleccionar al menos una tienda",
        variant: "destructive"
      });
      return;
    }

    // Construir stockPorTienda final:
    //   - número → controla stock con ese valor (0 permitido)
    //   - null   → NO controla stock (el padre debe eliminar el registro de material_tienda)
    const stockPorTiendaFinal: { [key: string]: number | null } = {};
    const stockMinimoPorTiendaFinal: { [key: string]: number } = {};

    formData.tiendasSeleccionadas.forEach(tiendaId => {
      const sinControl = formData.sinControlStockPorTienda[tiendaId] === true;

      if (sinControl) {
        stockPorTiendaFinal[tiendaId] = null;
      } else {
        const stockValue = formData.stockPorTienda[tiendaId];
        stockPorTiendaFinal[tiendaId] =
          stockValue && stockValue !== "" ? parseInt(stockValue) || 0 : 0;
      }

      const stockMinimoValue = formData.stockMinimoPorTienda[tiendaId];
      stockMinimoPorTiendaFinal[tiendaId] =
        stockMinimoValue && stockMinimoValue !== "" ? parseInt(stockMinimoValue) || 0 : 0;
    });

    onSave({
      nombre: formData.nombre.trim(),
      tipo: formData.tipo,
      codigo: formData.codigo?.trim() || null,
      precioCompra: isStoreAdmin && formData.precioCompra ? parseFloat(formData.precioCompra) : 0,
      precioVenta: parseFloat(formData.precioVenta),
      stockPorTienda: stockPorTiendaFinal,
      stockMinimoPorTienda: stockMinimoPorTiendaFinal,
      tiendasSeleccionadas: formData.tiendasSeleccionadas
    });
  };

  const isTiendaSelected = (tiendaId: string | number): boolean => {
    const idStr = String(tiendaId);
    return formData.tiendasSeleccionadas.some(id => String(id) === idStr);
  };

  const handleTiendaToggle = (tiendaId: string | number, checked: boolean) => {
    const idStr = String(tiendaId);
    
    if (checked) {
      setFormData(prev => ({
        ...prev,
        tiendasSeleccionadas: [...prev.tiendasSeleccionadas, idStr],
        stockPorTienda: { ...prev.stockPorTienda, [idStr]: "" },
        stockMinimoPorTienda: { ...prev.stockMinimoPorTienda, [idStr]: "" },
        sinControlStockPorTienda: { ...prev.sinControlStockPorTienda, [idStr]: false },
      }));
    } else {
      const newSelected = formData.tiendasSeleccionadas.filter(id => String(id) !== idStr);
      const newStockPorTienda = { ...formData.stockPorTienda };
      const newStockMinimoPorTienda = { ...formData.stockMinimoPorTienda };
      const newSinControl = { ...formData.sinControlStockPorTienda };
      delete newStockPorTienda[idStr];
      delete newStockMinimoPorTienda[idStr];
      delete newSinControl[idStr];
      setFormData(prev => ({
        ...prev,
        tiendasSeleccionadas: newSelected,
        stockPorTienda: newStockPorTienda,
        stockMinimoPorTienda: newStockMinimoPorTienda,
        sinControlStockPorTienda: newSinControl,
      }));
    }
  };

  const handleSinControlToggle = (tiendaId: string, checked: boolean) => {
    setFormData(prev => {
      const newSinControl = { ...prev.sinControlStockPorTienda, [tiendaId]: checked };
      const newStock = { ...prev.stockPorTienda };

      if (checked) {
        // Al marcar "sin control", limpiamos el stock para que no se envíe un número
        newStock[tiendaId] = "";
      } else {
        // Al desmarcar, dejamos vacío → se interpretará como 0 (controla stock con 0)
        newStock[tiendaId] = "";
      }

      return {
        ...prev,
        sinControlStockPorTienda: newSinControl,
        stockPorTienda: newStock,
      };
    });
  };

  const getTiendaNombre = (tiendaId: string | number): string => {
    const idStr = String(tiendaId);
    const tienda = tiendasUsuario.find(t => String(t.id) === idStr);
    return tienda?.nombre || `Tienda ${idStr}`;
  };

  const filteredTypes = localMaterialTypes.filter(type =>
    type.nombre_tipo_material.toLowerCase().includes(typeSearchTerm.toLowerCase())
  );

  const closeTypeSelector = () => {
    setIsTypeSelectorOpen(false);
    setTypeSearchTerm("");
    setEditingType(null);
    setEditTypeName("");
  };

  const isTypeSystem = (typeName: string): boolean => {
    const type = localMaterialTypes.find(t => t.nombre_tipo_material === typeName);
    return type?.es_sistema || false;
  };

  // ¿Mostrar el bloque de stock por tienda?
  // - Multi-tienda (showStoreSelector): solo si hay tiendas seleccionadas.
  // - Una sola tienda: SIEMPRE mostrar el bloque (con la única tienda).
  const tiendasParaStock = showStoreSelector
    ? formData.tiendasSeleccionadas
    : tiendasUsuario.map(t => String(t.id));

  const mostrarBloqueStock = tiendasParaStock.length > 0;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {mode === 'create' ? 'Nuevo Producto' : 'Editar Producto'}
            </DialogTitle>
            <DialogDescription>
              {mode === 'create'
                ? 'Monturas, franelas, estuches, líquidos y todo lo que vendes. Las lunas se registran en Orgánicos.'
                : 'Modifica los datos del producto'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Nombre */}
            <div className="space-y-2">
              <Label>Nombre <span className="text-red-500">*</span></Label>
              <Input
                value={formData.nombre}
                onChange={(e) => setFormData(prev => ({ ...prev, nombre: e.target.value }))}
                placeholder={formData.tipo?.toUpperCase() === "MONTURA" ? "Ej: RAY-BAN RB3016 NEGRA" : "Ej: FRANELA MICROFIBRA"}
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">Como lo buscarás al vender. Se guarda en mayúsculas.</p>
            </div>

            {/* Tipo */}
            <div className="space-y-2">
              <Label>Tipo <span className="text-red-500">*</span></Label>
              
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1 justify-between"
                  onClick={() => setIsTypeSelectorOpen(!isTypeSelectorOpen)}
                  disabled={isLoading}
                >
                  <span className="truncate">
                    {formData.tipo
                      ? localMaterialTypes.find((type) => type.nombre_tipo_material === formData.tipo)?.nombre_tipo_material || formData.tipo
                      : "Seleccionar tipo..."}
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  onClick={() => setIsNewTypeOpen(true)}
                  disabled={isLoading}
                  title="Crear nuevo tipo"
                >
                  <PlusCircle className="h-4 w-4" />
                </Button>
              </div>

              {/* Lista de tipos desplegable */}
              {isTypeSelectorOpen && (
                <div className="border rounded-md mt-2 overflow-hidden">
                  <div className="relative p-2 border-b">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar tipo..."
                      value={typeSearchTerm}
                      onChange={(e) => setTypeSearchTerm(e.target.value)}
                      className="pl-8 pr-8 h-8"
                      autoFocus
                      disabled={isLoading}
                    />
                    {typeSearchTerm && (
                      <button
                        onClick={() => setTypeSearchTerm("")}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-48 overflow-y-auto p-1">
                    {filteredTypes.length === 0 ? (
                      <div className="text-center py-4 text-sm text-muted-foreground">
                        No se encontró el tipo.
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="ml-2 h-auto p-0"
                          onClick={() => {
                            closeTypeSelector();
                            setIsNewTypeOpen(true);
                          }}
                        >
                          Crear nuevo
                        </Button>
                      </div>
                    ) : (
                      filteredTypes.map((type) => {
                        const isEditing = editingType === type.nombre_tipo_material;
                        const isSystem = type.es_sistema;
                        
                        if (isEditing) {
                          return (
                            <div key={type.id_tipo_material} className="flex items-center gap-1 px-2 py-1">
                              <Input
                                value={editTypeName}
                                onChange={(e) => setEditTypeName(e.target.value)}
                                className="h-7 text-sm flex-1"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleSaveEditType();
                                  if (e.key === "Escape") cancelEditType();
                                }}
                              />
                              <Button
                                type="button"
                                size="sm"
                                className="h-7 px-2 text-xs bg-primary hover:bg-primary/90"
                                onClick={handleSaveEditType}
                              >
                                Guardar
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={cancelEditType}
                              >
                                Cancelar
                              </Button>
                            </div>
                          );
                        }
                        
                        return (
                          <div
                            key={type.id_tipo_material}
                            className={cn(
                              "flex items-center justify-between px-2 py-1.5 rounded-sm cursor-pointer hover:bg-accent hover:text-accent-foreground",
                              formData.tipo === type.nombre_tipo_material && "bg-accent"
                            )}
                            onClick={() => {
                              setFormData(prev => ({ ...prev, tipo: type.nombre_tipo_material }));
                              closeTypeSelector();
                            }}
                          >
                            <span className="flex items-center text-sm">
                              <Tag className="mr-2 h-4 w-4" />
                              {type.nombre_tipo_material}
                              {isSystem && (
                                <span className="ml-2 text-xs text-muted-foreground flex items-center gap-1">
                                  <Lock className="h-3 w-3" />
                                  (sistema)
                                </span>
                              )}
                              {formData.tipo === type.nombre_tipo_material && (
                                <span className="ml-2 text-xs text-muted-foreground">✓ seleccionado</span>
                              )}
                            </span>
                            <div className="flex items-center gap-0.5">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className={cn(
                                  "h-6 w-6 p-0",
                                  isSystem && "opacity-50 cursor-not-allowed"
                                )}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isSystem) handleEditType(type.nombre_tipo_material);
                                }}
                                title={isSystem ? "Los tipos de sistema no se pueden editar" : "Editar"}
                                disabled={isSystem}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className={cn(
                                      "h-6 w-6 p-0",
                                      isSystem ? "opacity-50 cursor-not-allowed" : "text-destructive hover:text-destructive"
                                    )}
                                    onClick={(e) => {
                                      if (isSystem) e.preventDefault();
                                      e.stopPropagation();
                                    }}
                                    title={isSystem ? "Los tipos de sistema no se pueden eliminar" : "Eliminar"}
                                    disabled={isSystem}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </AlertDialogTrigger>
                                {!isSystem && (
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>¿Eliminar tipo?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        ¿Estás seguro de eliminar "{type.nombre_tipo_material}"?
                                        {formData.tipo === type.nombre_tipo_material && (
                                          <span className="block mt-2 text-destructive font-medium">
                                            ⚠️ Este tipo está seleccionado y será removido.
                                          </span>
                                        )}
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => handleDeleteType(type.nombre_tipo_material)}
                                        className="bg-destructive hover:bg-destructive/90"
                                      >
                                        Eliminar
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                )}
                              </AlertDialog>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="-mt-2 rounded-md bg-muted/40 p-2 text-xs text-muted-foreground space-y-0.5">
              <p><b>MONTURA</b>: aparece al vender lentes.</p>
              <p><b>FRANELA</b> o <b>ESTUCHE</b>: se eligen al entregar el pedido.</p>
              <p>Cualquier otro tipo (líquido, cordón…): se vende en <b>Venta directa</b>.</p>
            </div>

            {/* Código */}
            <div className="space-y-2">
              <Label>Código (opcional)</Label>
              <Input
                value={formData.codigo}
                onChange={(e) => setFormData(prev => ({ ...prev, codigo: e.target.value }))}
                placeholder="Ej: RB-3016"
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">El de la etiqueta. Sirve para encontrarlo rápido.</p>
            </div>

            {/* Precios */}
            <div className="grid grid-cols-2 gap-4">
              {isStoreAdmin && (
                <div className="space-y-2">
                  <Label>Precio Compra (Bs)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.precioCompra}
                    onChange={(e) => setFormData(prev => ({ ...prev, precioCompra: e.target.value }))}
                    placeholder="0.00"
                    onWheel={handleWheel}
                    className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    disabled={isLoading}
                  />
                </div>
              )}
              <div className={`space-y-2 ${!isStoreAdmin ? "col-span-2" : ""}`}>
                <Label>
                  Precio Venta (Bs) <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.precioVenta}
                  onChange={(e) => setFormData(prev => ({ ...prev, precioVenta: e.target.value }))}
                  placeholder="0.00"
                  onWheel={handleWheel}
                  className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  disabled={isLoading}
                />
              </div>
            </div>

            {/* Selección de tiendas (solo multi-tienda) */}
            {showStoreSelector && tiendasUsuario.length > 0 && (
              <div>
                <Label className="text-xs font-semibold">Disponible en:</Label>
                <div className="flex flex-wrap gap-4 mt-1">
                  {tiendasUsuario.map(t => {
                    const tiendaId = String(t.id);
                    const isSelected = isTiendaSelected(tiendaId);
                    return (
                      <div key={tiendaId} className="flex items-center gap-2">
                        <Checkbox
                          id={`tienda-${tiendaId}`}
                          checked={isSelected}
                          onCheckedChange={(checked: boolean) => {
                            handleTiendaToggle(tiendaId, checked);
                          }}
                        />
                        <label 
                          htmlFor={`tienda-${tiendaId}`}
                          className="flex items-center gap-1 text-sm cursor-pointer select-none"
                        >
                          <Store className="w-3.5 h-3.5 text-muted-foreground" />
                          {t.nombre}
                          {isSelected && (
                            <span className="text-xs text-green-600 ml-0.5">✓</span>
                          )}
                        </label>
                      </div>
                    );
                  })}
                </div>
                {formData.tiendasSeleccionadas.length === 0 && (
                  <p className="text-xs text-destructive mt-1">Seleccione al menos una tienda</p>
                )}
              </div>
            )}

            {/* Stock y Stock Mínimo por tienda */}
            {mostrarBloqueStock && (
              <div className="space-y-3 border-t pt-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">Stock por tienda</Label>
                </div>
                <p className="text-xs text-muted-foreground"><b>Stock</b>: cuántos tienes ahora. <b>Mínimo</b>: te avisa cuando queden pocos. Marca <b>Sin control</b> si no quieres contarlos (se vende sin límite).</p>
                
                {tiendasParaStock.map(tiendaId => {
                  const tiendaNombre = getTiendaNombre(tiendaId);
                  const stockValue = formData.stockPorTienda[tiendaId] || "";
                  const stockMinimoValue = formData.stockMinimoPorTienda[tiendaId] || "";
                  const sinControl = formData.sinControlStockPorTienda[tiendaId] === true;
                  
                  return (
                    <div key={tiendaId} className="space-y-2 p-2 border rounded-md bg-muted/20">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium flex items-center gap-1 min-w-0 truncate">
                          <Store className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                          <span className="truncate">{tiendaNombre}</span>
                        </span>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <Checkbox
                            id={`sin-control-${tiendaId}`}
                            checked={sinControl}
                            onCheckedChange={(checked: boolean) => {
                              handleSinControlToggle(tiendaId, checked === true);
                            }}
                            disabled={isLoading}
                          />
                          <label
                            htmlFor={`sin-control-${tiendaId}`}
                            className="text-xs text-muted-foreground cursor-pointer select-none flex items-center gap-1"
                            title="Si está marcado, esta tienda no controla stock (se puede vender sin límite)"
                          >
                            <Ban className="h-3 w-3" />
                            Sin control
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <Package className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                          <Input
                            type="number"
                            value={stockValue}
                            onChange={(e) => {
                              setFormData(prev => ({
                                ...prev,
                                stockPorTienda: { ...prev.stockPorTienda, [tiendaId]: e.target.value }
                              }));
                            }}
                            placeholder={sinControl ? "Sin control" : "Stock"}
                            className="w-full pl-8"
                            min="0"
                            onWheel={handleWheel}
                            disabled={isLoading || sinControl}
                          />
                        </div>
                        <div className="relative">
                          <AlertTriangle className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                          <Input
                            type="number"
                            value={stockMinimoValue}
                            onChange={(e) => {
                              setFormData(prev => ({
                                ...prev,
                                stockMinimoPorTienda: { ...prev.stockMinimoPorTienda, [tiendaId]: e.target.value }
                              }));
                            }}
                            placeholder="Mínimo"
                            className="w-full pl-8"
                            min="0"
                            onWheel={handleWheel}
                            disabled={isLoading || sinControl}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                
                <p className="text-xs text-muted-foreground mt-1">
                  <span className="inline-flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    El stock mínimo es el nivel de alerta para reposición.
                  </span>
                  <br />
                  <span className="inline-flex items-center gap-1 mt-1">
                    <Ban className="h-3 w-3" />
                    "Sin control" elimina el registro de stock (no se descuenta al vender).
                  </span>
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="destructive" onClick={onCancel} disabled={isLoading}>
              Cancelar
            </Button>
            <Button variant="default" onClick={handleSubmit} disabled={isLoading} className="bg-green-500 hover:bg-green-600">
              {mode === 'create' ? 'Crear Producto' : 'Guardar Cambios'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Nuevo Tipo Dialog */}
      <Dialog open={isNewTypeOpen} onOpenChange={setIsNewTypeOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Crear Nuevo Tipo</DialogTitle>
            <DialogDescription>
              Agrega un nuevo tipo de material o categoría
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nombre del Tipo <span className="text-red-500">*</span></Label>
              <Input
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder="Ej: Lente Fotocromático"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateType();
                }}
                disabled={isLoading}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsNewTypeOpen(false);
              setNewTypeName("");
            }} disabled={isLoading}>
              Cancelar
            </Button>
            <Button variant="default" onClick={handleCreateType} disabled={isLoading} className="bg-green-500 hover:bg-green-600">
              {isLoading ? "Creando..." : "Crear Tipo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default MaterialFormulario;