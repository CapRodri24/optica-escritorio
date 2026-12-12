// src/pages/OrganicoRangos.tsx
import { useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, ChevronDown, ChevronUp, AlertCircle, Store, Pencil, X, Check } from "lucide-react";

interface RangeEntry {
  id: string;
  esferaInicio: number;
  esferaFin: number;
  cilindroInicio: number;
  cilindroFin: number;
  precioCompra: number;
  precioVenta: number;
}

interface OrganicoRangosProps {
  rangos: RangeEntry[];
  onAgregarRango: (rango: RangeEntry) => void;
  onEliminarRango: (id: string) => void;
  onActualizarRango: (rango: RangeEntry) => void;
  showToast: (message: string, type: "success" | "error" | "cancel") => void;
  tiendasSeleccionadas?: string[];
  tiendasDisponibles?: { id: string; nombre: string }[];
  onPreviewChange?: (esferaInicio: string, esferaFin: string, cilindroInicio: string, cilindroFin: string) => void;
  disabled?: boolean;
}

const COLORS = [
  "hsl(var(--primary) / 0.35)",
  "hsl(160 60% 45% / 0.35)",
  "hsl(30 80% 55% / 0.35)",
  "hsl(270 60% 55% / 0.35)",
  "hsl(0 70% 55% / 0.35)",
  "hsl(200 70% 50% / 0.35)",
];

const formatQuarter = (value: number): string => {
  return value.toFixed(2);
};

const roundToQuarter = (value: number): number => {
  return Math.round(value * 4) / 4;
};

const getAvailableRanges = (existingRanges: RangeEntry[]): { inicio: number; fin: number }[] => {
  if (existingRanges.length === 0) {
    return [{ inicio: 0, fin: 15 }];
  }

  const sortedRanges = [...existingRanges].sort((a, b) => a.esferaInicio - b.esferaInicio);
  const available: { inicio: number; fin: number }[] = [];

  if (sortedRanges[0].esferaInicio > 0) {
    available.push({
      inicio: 0,
      fin: sortedRanges[0].esferaInicio
    });
  }

  for (let i = 0; i < sortedRanges.length - 1; i++) {
    const currentRange = sortedRanges[i];
    const nextRange = sortedRanges[i + 1];
    
    const espacioInicio = currentRange.esferaFin + 0.25;
    const espacioFin = nextRange.esferaInicio - 0.25;
    
    if (espacioInicio < espacioFin) {
      available.push({
        inicio: espacioInicio,
        fin: espacioFin
      });
    }
  }

  const lastRange = sortedRanges[sortedRanges.length - 1];
  if (lastRange.esferaFin < 15) {
    available.push({
      inicio: lastRange.esferaFin + 0.25,
      fin: 15
    });
  }

  return available;
};

const getClosestAvailableRange = (
  value: number,
  availableRanges: { inicio: number; fin: number }[]
): { inicio: number; fin: number } | null => {
  for (const range of availableRanges) {
    if (value >= range.inicio && value <= range.fin) {
      return range;
    }
  }
  return null;
};

const isOverlapping = (
  newInicio: number,
  newFin: number,
  existingRanges: RangeEntry[],
  excludeId?: string
): boolean => {
  return existingRanges.some((range) => {
    if (excludeId && range.id === excludeId) return false;
    return (
      (newInicio >= range.esferaInicio && newInicio <= range.esferaFin) ||
      (newFin >= range.esferaInicio && newFin <= range.esferaFin) ||
      (newInicio <= range.esferaInicio && newFin >= range.esferaFin)
    );
  });
};

const QuarterInput = ({ 
  value, 
  onChange, 
  onBlur,
  min = 0, 
  max = 15, 
  placeholder = "0.00",
  disabled = false,
  showCilindroFormat = false,
  error = false,
  availableRange = null,
  required = false,
  corregir
}: { 
  value: string; 
  onChange: (value: string) => void; 
  onBlur?: () => void;
  min?: number; 
  max?: number; 
  placeholder?: string;
  disabled?: boolean;
  showCilindroFormat?: boolean;
  error?: boolean;
  availableRange?: { inicio: number; fin: number } | null;
  required?: boolean;
  /** Corrige el valor (ya redondeado a 0.25) al salir del campo. */
  corregir?: (n: number) => number;
}) => {
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const increment = () => {
    if (disabled) return;
    
    const current = value === "" ? 0 : Number(value);
    let newValue = current + 0.25;
    
    if (availableRange) {
      newValue = Math.min(newValue, availableRange.fin);
    }
    
    newValue = Math.min(newValue, max);
    const formatted = formatQuarter(newValue);
    onChange(formatted);
    setLocalValue(formatted);
    if (onBlur) onBlur();
  };

  const decrement = () => {
    if (disabled) return;
    
    const current = value === "" ? 0 : Number(value);
    let newValue = current - 0.25;
    
    if (availableRange) {
      newValue = Math.max(newValue, availableRange.inicio);
    }
    
    newValue = Math.max(newValue, min);
    const formatted = formatQuarter(newValue);
    onChange(formatted);
    setLocalValue(formatted);
    if (onBlur) onBlur();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    
    const rawValue = e.target.value;
    
    if (/^-?\d*\.?\d*$/.test(rawValue) || rawValue === "") {
      setLocalValue(rawValue);
      onChange(rawValue);
    }
  };

  const handleBlur = () => {
    if (disabled) return;
    
    if (localValue === "") {
      onChange("");
      if (onBlur) onBlur();
      return;
    }

    const num = Number(localValue);
    if (!isNaN(num)) {
      const rounded = corregir ? corregir(roundToQuarter(num)) : roundToQuarter(num);
      
      if (rounded >= min && rounded <= max) {
        if (availableRange) {
          if (rounded >= availableRange.inicio && rounded <= availableRange.fin) {
            const formatted = formatQuarter(rounded);
            onChange(formatted);
            setLocalValue(formatted);
          } else {
            setLocalValue(value);
          }
        } else {
          const formatted = formatQuarter(rounded);
          onChange(formatted);
          setLocalValue(formatted);
        }
      } else {
        setLocalValue(value);
      }
    } else {
      setLocalValue(value);
    }
    if (onBlur) onBlur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleBlur();
    }
  };

  const displayValue = disabled && showCilindroFormat && localValue !== "" ? 
    (Number(localValue) === 0 ? "0" : `-${formatQuarter(Number(localValue))}`) : 
    localValue;

  return (
    <div className="flex items-center w-full">
      <div className="relative flex-1 min-w-0">
        <Input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*\.?[0-9]*"
          value={displayValue}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className={`rounded-r-none text-sm w-full ${error ? "border-destructive focus-visible:ring-destructive" : ""}`}
        />
        {error && (
          <div className="absolute right-1 top-1/2 -translate-y-1/2">
            <AlertCircle className="h-4 w-4 text-destructive" />
          </div>
        )}
      </div>
      {!disabled && (
        <div className="flex flex-col border border-l-0 border-input rounded-r-md flex-shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-5 w-5 rounded-tl-none rounded-tr-md rounded-br-none rounded-bl-none hover:bg-muted"
            onClick={increment}
            disabled={availableRange ? Number(value) >= availableRange.fin : false}
          >
            <ChevronUp className="h-3 w-3" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-5 w-5 rounded-tr-none rounded-br-md rounded-bl-none rounded-tl-none hover:bg-muted border-t"
            onClick={decrement}
            disabled={availableRange ? Number(value) <= availableRange.inicio : false}
          >
            <ChevronDown className="h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  );
};

const OrganicoRangos = ({ 
  rangos, 
  onAgregarRango, 
  onEliminarRango,
  onActualizarRango,
  showToast,
  tiendasSeleccionadas = [],
  tiendasDisponibles = [],
  onPreviewChange,
  disabled = false
}: OrganicoRangosProps) => {
  // Estados del formulario (se usan tanto para agregar como para editar)
  const [esferaInicio, setEsferaInicio] = useState("");
  const [esferaFin, setEsferaFin] = useState("");
  const [cilindroInicio, setCilindroInicio] = useState("");
  const [cilindroFin, setCilindroFin] = useState("");
  const [precioCompra, setPrecioCompra] = useState("");
  const [precioVenta, setPrecioVenta] = useState("");
  const [availableRanges, setAvailableRanges] = useState<{ inicio: number; fin: number }[]>([]);
  const [currentAvailableRange, setCurrentAvailableRange] = useState<{ inicio: number; fin: number } | null>(null);
  const [validationErrors, setValidationErrors] = useState({
    inicio: false,
    fin: false,
    rango: false,
    precio: false
  });

  const corregirInicio = (n: number): number => {
    if (getClosestAvailableRange(n, availableRanges)) return n;
    const siguiente = availableRanges.find((r) => r.inicio > n) || null;
    if (!siguiente) return n;   // no hay espacio libre después: se muestra el error
    showToast(`Ese grado ya tiene precio. Se corrigió a ${formatQuarter(siguiente.inicio)}.`, "cancel");
    return siguiente.inicio;
  };
  const corregirFin = (n: number): number => {
    const ini = Number(esferaInicio);
    const libre = esferaInicio !== "" && !isNaN(ini) ? getClosestAvailableRange(ini, availableRanges) : null;
    if (libre && n > libre.fin) {
      showToast(`El siguiente rango empieza después de ${formatQuarter(libre.fin)}. Se corrigió a ${formatQuarter(libre.fin)}.`, "cancel");
      return libre.fin;
    }
    return n;
  };

  // ID del rango en edición (null = modo agregar)
  const [editingId, setEditingId] = useState<string | null>(null);

  // Calcular rangos disponibles: si estamos editando, excluimos el rango en edición
  // para que sus valores originales estén disponibles mientras se edita
  useEffect(() => {
    const rangosParaDisponibilidad = editingId 
      ? rangos.filter(r => r.id !== editingId)
      : rangos;
    const ranges = getAvailableRanges(rangosParaDisponibilidad);
    setAvailableRanges(ranges);
  }, [rangos, editingId]);

  useEffect(() => {
    if (esferaInicio !== "") {
      const num = Number(esferaInicio);
      if (!isNaN(num)) {
        const range = getClosestAvailableRange(num, availableRanges);
        setCurrentAvailableRange(range);
        
        if (range && esferaFin !== "") {
          const finNum = Number(esferaFin);
          if (!isNaN(finNum) && finNum > range.fin) {
            setEsferaFin(formatQuarter(range.fin));
            showToast(`El fin se ha ajustado a ${formatQuarter(range.fin)} para estar dentro del rango disponible`, "error");
          }
          if (!isNaN(finNum) && finNum < range.inicio) {
            const nuevoFin = formatQuarter(range.inicio + 0.25);
            setEsferaFin(nuevoFin);
            showToast(`El fin se ha ajustado a ${nuevoFin} para estar dentro del rango disponible`, "error");
          }
        }
      }
    } else {
      setCurrentAvailableRange(null);
    }
  }, [esferaInicio, availableRanges, showToast]);

  useEffect(() => {
    const pC = precioCompra ? Number(precioCompra) : NaN;
    const pV = precioVenta ? Number(precioVenta) : NaN;
    
    if (!isNaN(pC) && !isNaN(pV) && pC > pV) {
      setValidationErrors(prev => ({ ...prev, precio: true }));
    } else {
      setValidationErrors(prev => ({ ...prev, precio: false }));
    }
  }, [precioCompra, precioVenta]);

  useEffect(() => {
    const eI = esferaInicio ? Number(esferaInicio) : NaN;
    const eF = esferaFin ? Number(esferaFin) : NaN;
    
    const errors = {
      ...validationErrors,
      inicio: false,
      fin: false,
      rango: false
    };

    if (!isNaN(eI) && !isNaN(eF)) {
      if (eI >= eF) {
        errors.rango = true;
      }
      
      if (currentAvailableRange) {
        if (eI < currentAvailableRange.inicio || eI > currentAvailableRange.fin) {
          errors.inicio = true;
        }
        if (eF < currentAvailableRange.inicio || eF > currentAvailableRange.fin) {
          errors.fin = true;
        }
      } else if (availableRanges.length > 0) {
        errors.inicio = true;
      }
    }

    setValidationErrors(errors);
  }, [esferaInicio, esferaFin, currentAvailableRange, availableRanges]);

  useEffect(() => {
    if (esferaInicio !== "") {
      setCilindroInicio(esferaInicio);
    } else {
      setCilindroInicio("");
    }
  }, [esferaInicio]);

  useEffect(() => {
    if (esferaFin !== "") {
      setCilindroFin(esferaFin);
    } else {
      setCilindroFin("");
    }
  }, [esferaFin]);

  useEffect(() => {
    if (onPreviewChange) {
      onPreviewChange(esferaInicio, esferaFin, cilindroInicio, cilindroFin);
    }
  }, [esferaInicio, esferaFin, cilindroInicio, cilindroFin]);

  // Limpiar formulario
  const resetForm = () => {
    setEsferaInicio("");
    setEsferaFin("");
    setCilindroInicio("");
    setCilindroFin("");
    setPrecioCompra("");
    setPrecioVenta("");
    setValidationErrors({
      inicio: false,
      fin: false,
      rango: false,
      precio: false
    });
    setEditingId(null);
  };

  // Cambiar a modo edición: cargar valores del rango en el mismo formulario
  const handleStartEdit = (rango: RangeEntry) => {
    if (disabled) return;
    setEditingId(rango.id);
    setEsferaInicio(formatQuarter(rango.esferaInicio));
    setEsferaFin(formatQuarter(rango.esferaFin));
    setPrecioCompra(rango.precioCompra > 0 ? rango.precioCompra.toFixed(2) : "");
    setPrecioVenta(rango.precioVenta.toFixed(2));
    // El cilindro se sincroniza automáticamente por los useEffect
  };

  const handleCancelEdit = () => {
    resetForm();
  };

  // Botón principal: agrega o actualiza según el modo
  const handleSubmit = () => {
    if (disabled) return;

    const eI = Number(esferaInicio);
    const eF = Number(esferaFin);
    const cI = Number(cilindroInicio);
    const cF = Number(cilindroFin);
    const pC = Number(precioCompra);
    const pV = Number(precioVenta);

    if (validationErrors.inicio || validationErrors.fin || validationErrors.rango || validationErrors.precio) {
      showToast(
        validationErrors.precio 
          ? "El precio de compra no puede ser mayor al precio de venta" 
          : "El rango no es válido. Verifique los valores.",
        "error"
      );
      return;
    }

    if ([esferaInicio, esferaFin, precioVenta].some((v) => v === "")) {
      showToast("Complete los campos requeridos (Inicio, Fin, Precio Venta)", "error");
      return;
    }

    if (eI < 0 || eI > 15 || eF < 0 || eF > 15) {
      showToast("Esfera debe estar entre 0 y 15", "error");
      return;
    }
    if (eI >= eF) {
      showToast("El inicio de esfera debe ser menor al fin", "error");
      return;
    }

    if (isOverlapping(eI, eF, rangos, editingId || undefined)) {
      showToast("Este rango se solapa con uno existente. Los rangos no pueden superponerse.", "error");
      return;
    }

    if (cI < 0 || cI > 15 || cF < 0 || cF > 15) {
      showToast("Cilindro debe estar entre 0 y 15", "error");
      return;
    }
    if (cI >= cF) {
      showToast("El inicio de cilindro debe ser menor al fin (ej: 0 a 5)", "error");
      return;
    }

    if (pV <= 0) {
      showToast("El precio de venta debe ser mayor a 0", "error");
      return;
    }

    if (pC > 0 && pC > pV) {
      showToast("El precio de compra no puede ser mayor al precio de venta", "error");
      return;
    }

    const rango: RangeEntry = {
      id: editingId || crypto.randomUUID(),
      esferaInicio: eI,
      esferaFin: eF,
      cilindroInicio: -cI,
      cilindroFin: -cF,
      precioCompra: pC > 0 ? pC : 0,
      precioVenta: pV,
    };

    if (editingId) {
      onActualizarRango(rango);
      showToast(`Rango ${formatQuarter(eI)} - ${formatQuarter(eF)} actualizado correctamente`, "success");
    } else {
      onAgregarRango(rango);
      showToast(`Rango ${formatQuarter(eI)} - ${formatQuarter(eF)} agregado correctamente`, "success");
    }

    resetForm();
  };

  const getTiendaNombre = (tiendaId: string) => {
    const tienda = tiendasDisponibles.find(t => t.id === tiendaId);
    return tienda ? tienda.nombre : "Tienda";
  };

  const isEditing = editingId !== null;

  return (
    <div className="space-y-4">
      <div className={`border rounded-lg p-4 space-y-4 ${isEditing ? "border-primary/50 bg-primary/5" : ""}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">
            {isEditing ? "Editar Rango" : "Agregar Rango"}
          </h3>
          {isEditing && (
            <span className="text-[10px] bg-primary/20 text-primary px-2 py-0.5 rounded">
              Editando
            </span>
          )}
        </div>

        {tiendasSeleccionadas.length > 0 && (
          <div className="text-xs text-muted-foreground flex items-center gap-1 flex-wrap">
            <span>Disponible en:</span>
            {tiendasSeleccionadas.map((id) => (
              <span key={id} className="inline-flex items-center gap-0.5 bg-muted/30 px-1.5 py-0.5 rounded">
                <Store className="w-3 h-3" />
                {getTiendaNombre(id)}
              </span>
            ))}
          </div>
        )}

        {availableRanges.length > 0 && (
          <div className="text-xs text-muted-foreground p-2 bg-muted/30 rounded-md overflow-x-auto">
            <span className="font-semibold">Rangos disponibles:</span>
            <div className="mt-1 flex flex-wrap gap-1">
              {availableRanges.map((range, idx) => (
                <span 
                  key={idx} 
                  className={`inline-block px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap ${
                    currentAvailableRange === range 
                      ? "bg-primary/20 text-primary font-semibold" 
                      : "bg-background"
                  }`}
                >
                  {formatQuarter(range.inicio)} - {formatQuarter(range.fin)}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2">
              <Label className="text-xs font-medium">
                Inicio <span className="text-destructive font-bold">*</span>
              </Label>
              <div className="space-y-2">
                <div>
                  <Label className="text-[10px] text-muted-foreground">Esfera</Label>
                  <QuarterInput
                    value={esferaInicio}
                    onChange={setEsferaInicio}
                    onBlur={() => {}}
                    min={currentAvailableRange?.inicio || 0}
                    max={currentAvailableRange?.fin || 15}
                    placeholder="0.00"
                    corregir={corregirInicio}
                    error={validationErrors.inicio}
                    availableRange={currentAvailableRange}
                    disabled={disabled}
                  />
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">Cilindro</Label>
                  <QuarterInput
                    value={cilindroInicio}
                    onChange={() => {}}
                    onBlur={() => {}}
                    min={0}
                    max={15}
                    placeholder="0.00"
                    disabled={true}
                    showCilindroFormat={true}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-medium">
                Fin <span className="text-destructive font-bold">*</span>
              </Label>
              <div className="space-y-2">
                <div>
                  <Label className="text-[10px] text-muted-foreground">Esfera</Label>
                  <QuarterInput
                    value={esferaFin}
                    onChange={setEsferaFin}
                    onBlur={() => {}}
                    min={currentAvailableRange?.inicio || 0}
                    max={currentAvailableRange?.fin || 15}
                    placeholder="15.00"
                    corregir={corregirFin}
                    error={validationErrors.fin}
                    availableRange={currentAvailableRange}
                    disabled={disabled}
                  />
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">Cilindro</Label>
                  <QuarterInput
                    value={cilindroFin}
                    onChange={() => {}}
                    onBlur={() => {}}
                    min={0}
                    max={15}
                    placeholder="15.00"
                    disabled={true}
                    showCilindroFormat={true}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {validationErrors.rango && (
          <div className="text-xs text-destructive flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            El inicio debe ser menor que el fin
          </div>
        )}
        {validationErrors.inicio && !validationErrors.rango && (
          <div className="text-xs text-destructive flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            El inicio no está en un rango disponible
          </div>
        )}
        {validationErrors.fin && !validationErrors.rango && (
          <div className="text-xs text-destructive flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            El fin no está en un rango disponible
          </div>
        )}

        <div className="flex gap-3">
          <div className="flex-1">
            <Label className="text-[10px]">Precio Compra (Bs.)</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              value={precioCompra}
              onChange={(e) => setPrecioCompra(e.target.value)}
              className={validationErrors.precio ? "border-destructive" : ""}
              disabled={disabled}
            />
          </div>
          <div className="flex-1">
            <Label className="text-[10px]">
              Precio Venta (Bs.) <span className="text-destructive font-bold">*</span>
            </Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              value={precioVenta}
              onChange={(e) => setPrecioVenta(e.target.value)}
              className={validationErrors.precio ? "border-destructive" : ""}
              disabled={disabled}
            />
          </div>
        </div>

        {validationErrors.precio && (
          <div className="text-xs text-destructive flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            El precio de compra no puede ser mayor al precio de venta
          </div>
        )}

        {isEditing ? (
          <div className="flex gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={handleSubmit}
              className="flex-1"
              disabled={disabled || validationErrors.inicio || validationErrors.fin || validationErrors.rango || validationErrors.precio}
            >
              <Check className="w-4 h-4 mr-1" /> Guardar Cambios
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCancelEdit}
              className="flex-1"
              disabled={disabled}
            >
              <X className="w-4 h-4 mr-1" /> Cancelar
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={handleSubmit}
            className="w-full"
            disabled={disabled || validationErrors.inicio || validationErrors.fin || validationErrors.rango || validationErrors.precio}
          >
            <Plus className="w-4 h-4 mr-1" /> Añadir Rango
          </Button>
        )}
      </div>

      {rangos.length > 0 && (
        <div className="space-y-4 pt-2">
          <Label className="text-xs font-semibold">
            Rangos añadidos ({rangos.length})
          </Label>
          <div className="space-y-3">
            {rangos.map((r, idx) => (
              <div 
                key={r.id} 
                className={`border rounded-lg overflow-hidden ${editingId === r.id ? "border-primary/50 bg-primary/5" : ""}`}
              >
                <div className="flex items-center gap-2 text-xs p-3">
                  <div
                    className="w-3 h-3 rounded-sm flex-shrink-0"
                    style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                  />
                  <div className="flex-1 min-w-0">
                    <span className="font-medium">
                      Esf: {formatQuarter(r.esferaInicio)}–{formatQuarter(r.esferaFin)}
                    </span>
                    {" | "}
                    <span className="font-medium">
                      Cil: {r.cilindroInicio === 0 ? "0" : r.cilindroInicio.toFixed(2)} a {r.cilindroFin.toFixed(2)}
                    </span>
                    {" | "}
                    <span className="text-muted-foreground">
                      C: Bs.{r.precioCompra.toFixed(2)} · V: Bs.{r.precioVenta.toFixed(2)}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`h-6 w-6 flex-shrink-0 ${editingId === r.id ? "text-primary bg-primary/10" : "text-primary"}`}
                    onClick={() => handleStartEdit(r)}
                    disabled={disabled || (editingId !== null && editingId !== r.id)}
                    title="Editar rango"
                  >
                    <Pencil className="w-3 h-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-destructive flex-shrink-0"
                    onClick={() => onEliminarRango(r.id)}
                    disabled={disabled}
                    title="Eliminar rango"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganicoRangos;