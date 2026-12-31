// src/components/MedidasOftalmicas.tsx
import React, { useState, useCallback, memo, useMemo, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Eye,
  Check,
  X,
  ChevronDown,
  Maximize2,
  Minimize2,
  AlertCircle,
  History,
  Calendar,
  Calculator,
  Plus,
  FileText,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { completarMedidas, expandirMedida } from "@/lib/medidas";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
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

// ============================================
// IMPORTACIÓN DE APIs Y TIPOS
// ============================================

import {
  Client,
  EyeMeasurement,
  emptyEye,
  formatOpticalValue,
  isEyeMeasurementComplete,
  searchClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient,
} from "@/api/ClientesApi";

import {
  getClientMeasurements,
  getClientMeasurementsHistory,
  getMeasurementById,
  saveClientMeasurements,
  deleteClientMeasurements,
  MedidasOftalmicasData,
  MedidaGuardada,
} from "@/api/MedidorApi";

// ============================================
// EXPORTACIÓN
// ============================================

export type { Client, EyeMeasurement, MedidaGuardada, MedidasOftalmicasData };
export { emptyEye, formatOpticalValue, isEyeMeasurementComplete };
export { searchClients, getClientById, createClient, updateClient, deleteClient };
export {
  getClientMeasurements,
  getClientMeasurementsHistory,
  getMeasurementById,
  saveClientMeasurements,
  deleteClientMeasurements,
};

// ============================================
// HELPERS DE BÚSQUEDA ESTRICTA (COMPARTIDOS)
// ============================================

export const normalizeText = (s: string): string =>
  (s || "")
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

export const normalizeDigits = (s: string): string =>
  (s || "").toString().replace(/\D/g, "");

export const matchClient = (client: Client, term: string): boolean => {
  const rawTerm = term.trim();
  if (!rawTerm) return true;

  const isNumericTerm = /^[\d\s+()-]+$/.test(rawTerm);

  if (isNumericTerm) {
    const termDigits = normalizeDigits(rawTerm);
    if (!termDigits) return true;

    const carnetDigits = normalizeDigits(client.carnet || "");
    const celularDigits = normalizeDigits(client.celular || "");

    return (
      carnetDigits === termDigits ||
      celularDigits === termDigits ||
      carnetDigits.startsWith(termDigits) ||
      celularDigits.startsWith(termDigits)
    );
  }

  const words = normalizeText(rawTerm).split(/\s+/).filter(Boolean);
  const fullName = normalizeText(`${client.nombre || ""} ${client.apellidos || ""}`);
  const nameWords = fullName.split(/\s+/).filter(Boolean);

  return words.every((w) => nameWords.some((nw) => nw.startsWith(w)));
};

export const filterClientsStrict = (clients: Client[], term: string): Client[] => {
  const uniqueMap = new Map<string, Client>();
  for (const c of clients) {
    if (!uniqueMap.has(c.id)) uniqueMap.set(c.id, c);
  }
  const unique = Array.from(uniqueMap.values());

  const trimmed = (term || "").trim();
  if (!trimmed) return unique;

  return unique
    .filter((c) => matchClient(c, trimmed))
    .sort((a, b) => {
      const na = `${a.nombre || ""} ${a.apellidos || ""}`.toLowerCase();
      const nb = `${b.nombre || ""} ${b.apellidos || ""}`.toLowerCase();
      return na.localeCompare(nb);
    });
};

// ============================================
// HELPERS DE FORMATO
// ============================================

const formatFecha = (fechaStr: string | null | undefined): string => {
  if (!fechaStr) return "Sin fecha";
  try {
    const date = new Date(fechaStr);
    if (isNaN(date.getTime())) return "Sin fecha";
    const dia = date.getDate().toString().padStart(2, "0");
    const mes = (date.getMonth() + 1).toString().padStart(2, "0");
    const anio = date.getFullYear();
    const horas = date.getHours().toString().padStart(2, "0");
    const minutos = date.getMinutes().toString().padStart(2, "0");
    return `${dia}/${mes}/${anio} ${horas}:${minutos}`;
  } catch {
    return "Sin fecha";
  }
};

// ============================================
// HELPER: VALIDAR SI EL ADD ES VÁLIDO (> 0)
// ============================================
const isAddPositive = (add: string | null | undefined): boolean => {
  if (!add) return false;
  const cleaned = add.toString().trim().replace(",", ".");
  if (!cleaned || cleaned === "+" || cleaned === "-" || cleaned === ".") return false;
  const num = parseFloat(cleaned);
  return !isNaN(num) && num > 0;
};

// Devuelve el valor numérico del ADD para enviar al backend (0 si está vacío).
// NO se usa para mostrar en el input.
export const getAddValue = (add: string | null | undefined): number => {
  if (!add) return 0;
  const cleaned = add.toString().trim().replace(",", ".");
  if (!cleaned || cleaned === "+" || cleaned === "-" || cleaned === ".") return 0;
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
};

// ============================================
// NUMERIC INPUT FIELD
// ============================================

const NumericInputField = memo(
  ({
    value: externalValue,
    onChange: externalOnChange,
    onBlur: externalOnBlur,
    placeholder,
    className = "h-9 w-20 lg:w-24 text-sm",
    fieldName,
    allowSign = true,
    allowDecimal = true,
    maxValue = 15,
    minValue = -15,
    forceNegative = false,
    integerOnly = false,
    fullWidth = false,
    disabled = false,
    readOnly = false,
  }: {
    value: string;
    onChange: (value: string) => void;
    onBlur: (value: string) => void;
    placeholder: string;
    className?: string;
    fieldName: string;
    allowSign?: boolean;
    allowDecimal?: boolean;
    maxValue?: number;
    minValue?: number;
    forceNegative?: boolean;
    integerOnly?: boolean;
    fullWidth?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
  }) => {
    const [localValue, setLocalValue] = useState(externalValue);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
      setLocalValue(externalValue);
    }, [externalValue]);

    const handleChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        if (readOnly || disabled) return;

        let newValue = e.target.value;

        if (newValue === "") {
          setLocalValue("");
          externalOnChange("");
          return;
        }

        let cleaned = newValue;

        if (integerOnly) {
          cleaned = cleaned.replace(/[^0-9]/g, "");
          if (cleaned) {
            const num = parseInt(cleaned);
            if (!isNaN(num) && num > maxValue) return;
          }
          setLocalValue(cleaned);
          externalOnChange(cleaned);
          return;
        }

        if (forceNegative) {
          cleaned = cleaned.replace(/[^0-9.]/g, "");
          const parts = cleaned.split(".");
          if (parts.length > 2) return;
          if (cleaned === "." || cleaned === "-.") {
            setLocalValue(cleaned);
            externalOnChange(cleaned);
            return;
          }
          if (cleaned && !/^\d*\.?\d*$/.test(cleaned)) return;
          if (parts.length === 2 && parts[1] && parts[1].length > 2) return;
          setLocalValue(cleaned);
          externalOnChange(cleaned);
          return;
        }

        if (allowSign && (newValue === "-" || newValue === "+")) {
          setLocalValue(newValue);
          externalOnChange(newValue);
          return;
        }

        cleaned = cleaned.replace(/[^0-9.-]/g, "");
        const signMatch = cleaned.match(/^[+-]/);
        const sign = signMatch ? signMatch[0] : "";
        let numberPart = cleaned.replace(/^[+-]/, "");
        const parts = numberPart.split(".");
        if (parts.length > 2) return;
        if (numberPart === "." || numberPart === "-.") {
          setLocalValue(numberPart);
          externalOnChange(numberPart);
          return;
        }
        if (numberPart && !/^\d*\.?\d*$/.test(numberPart)) return;
        if (parts.length === 2 && parts[1] && parts[1].length > 2) return;

        const finalValue = sign + numberPart;
        setLocalValue(finalValue);
        externalOnChange(finalValue);
      },
      [externalOnChange, allowSign, forceNegative, integerOnly, maxValue, disabled, readOnly]
    );

    const handleBlur = useCallback(
      (e: React.FocusEvent<HTMLInputElement>) => {
        if (readOnly || disabled) return;

        const value = e.target.value;

        if (integerOnly) {
          if (value) {
            const num = parseInt(value);
            if (!isNaN(num)) {
              const clamped = Math.min(maxValue, Math.max(minValue, num));
              const formatted = clamped.toString();
              setLocalValue(formatted);
              externalOnBlur(formatted);
              return;
            }
          }
          externalOnBlur(value);
          return;
        }

        if (forceNegative) {
          if (value) {
            let num = parseFloat(expandirMedida(value));
            if (!isNaN(num)) {
              if (num > 0) num = -num;
              num = Math.max(-15, Math.min(0, num));
              const rounded = Math.round(num * 4) / 4;
              const formatted = rounded.toFixed(2);
              setLocalValue(formatted);
              externalOnBlur(formatted);
              return;
            }
          }
          externalOnBlur(value);
          return;
        }

        if (value && value !== "-" && value !== "+") {
          const num = parseFloat(expandirMedida(value));
          if (!isNaN(num)) {
            const clamped = Math.min(maxValue, Math.max(minValue, num));
            const rounded = Math.round(clamped * 4) / 4;
            const formatted = rounded.toFixed(2);
            setLocalValue(formatted);
            externalOnBlur(formatted);
            return;
          }
        }
        externalOnBlur(value);
      },
      [externalOnBlur, maxValue, minValue, forceNegative, integerOnly, disabled, readOnly]
    );

    const handleWheel = useCallback((e: React.WheelEvent<HTMLInputElement>) => {
      e.stopPropagation();
    }, []);

    return (
      <Input
        ref={inputRef}
        className={`${className} ${fullWidth ? "w-full" : ""} ${
          readOnly ? "bg-muted/50 cursor-default" : ""
        }`}
        placeholder={placeholder}
        value={localValue}
        onChange={handleChange}
        onBlur={handleBlur}
        onWheel={handleWheel}
        type="text"
        inputMode={integerOnly ? "numeric" : "decimal"}
        autoComplete="off"
        disabled={disabled || readOnly}
        readOnly={readOnly}
      />
    );
  }
);

NumericInputField.displayName = "NumericInputField";

// ============================================
// MEDIDAS OFTÁLMICAS COMPONENT
// ============================================

interface MedidasOftalmicasProps {
  lejosDerecho: EyeMeasurement;
  setLejosDerecho: React.Dispatch<React.SetStateAction<EyeMeasurement>>;
  lejosIzquierdo: EyeMeasurement;
  setLejosIzquierdo: React.Dispatch<React.SetStateAction<EyeMeasurement>>;
  cercaDerecho: EyeMeasurement;
  setCercaDerecho: React.Dispatch<React.SetStateAction<EyeMeasurement>>;
  cercaIzquierdo: EyeMeasurement;
  setCercaIzquierdo: React.Dispatch<React.SetStateAction<EyeMeasurement>>;
  dip: string;
  setDip: React.Dispatch<React.SetStateAction<string>>;
  add: string;
  setAdd: React.Dispatch<React.SetStateAction<string>>;
  tieneMedidasLejos: boolean;
  tieneMedidasCerca: boolean;
  showMeasurementsModal: boolean;
  setShowMeasurementsModal: React.Dispatch<React.SetStateAction<boolean>>;
  clientId?: string | null;
  nota?: string;
  setNota?: React.Dispatch<React.SetStateAction<string>>;
  medidaIdActual?: string | null;
  setMedidaIdActual?: React.Dispatch<React.SetStateAction<string | null>>;
  onLoadMedida?: (medida: MedidaGuardada) => void;
  /** Medida tomada solo de cerca: se escribe a mano, sin lejos ni ADD. */
  soloCerca: boolean;
  setSoloCerca: (v: boolean) => void;
  /** Intermedio (ESF + ADD/2): se muestra en la tabla solo si se activa. */
  intermedio?: boolean;
  setIntermedio?: (v: boolean) => void;
  /** Botón "Agregar lente" al pie de la tabla. */
  onAgregarLente?: () => void;
  /** Lo que va debajo del botón (los lentes agregados). */
  children?: React.ReactNode;
}

export const MedidasOftalmicas: React.FC<MedidasOftalmicasProps> = ({
  lejosDerecho,
  setLejosDerecho,
  lejosIzquierdo,
  setLejosIzquierdo,
  cercaDerecho,
  setCercaDerecho,
  cercaIzquierdo,
  setCercaIzquierdo,
  dip,
  setDip,
  add,
  setAdd,
  tieneMedidasLejos,
  tieneMedidasCerca,
  showMeasurementsModal,
  setShowMeasurementsModal,
  clientId = null,
  nota = "",
  setNota,
  medidaIdActual = null,
  setMedidaIdActual,
  onLoadMedida,
  soloCerca,
  setSoloCerca,
  intermedio = false,
  setIntermedio,
  onAgregarLente,
  children,
}) => {
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [addError, setAddError] = useState(false);
  const { toast } = useToast();

  const [historialOpen, setHistorialOpen] = useState(false);
  const [historialLoading, setHistorialLoading] = useState(false);
  const [historial, setHistorial] = useState<MedidaGuardada[]>([]);
  const [medidaAEliminar, setMedidaAEliminar] = useState<MedidaGuardada | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [notaAbierta, setNotaAbierta] = useState(false);

  // ==================================================
  // calculateNearMeasures: SOLO suma el ADD a la esfera
  // de cerca (y copia cilindro/eje de lejos si están
  // vacíos). No toca nada más.
  // ==================================================
  const calculateNearMeasures = useCallback(() => {
    if (!add || add === "+" || add === "-") return;

    const addNum = parseFloat(expandirMedida(add));
    if (isNaN(addNum)) return;

    if (lejosDerecho.esfera) {
      const farNum = parseFloat(expandirMedida(lejosDerecho.esfera));
      if (!isNaN(farNum)) {
        const nearSphere = (farNum + addNum).toFixed(2);
        setCercaDerecho((prev) => ({
          ...prev,
          esfera: nearSphere,
          cilindro: lejosDerecho.cilindro || prev.cilindro,
          eje: lejosDerecho.eje || prev.eje,
        }));
      }
    }

    if (lejosIzquierdo.esfera) {
      const farNum = parseFloat(expandirMedida(lejosIzquierdo.esfera));
      if (!isNaN(farNum)) {
        const nearSphere = (farNum + addNum).toFixed(2);
        setCercaIzquierdo((prev) => ({
          ...prev,
          esfera: nearSphere,
          cilindro: lejosIzquierdo.cilindro || prev.cilindro,
          eje: lejosIzquierdo.eje || prev.eje,
        }));
      }
    }

    setAddError(false);
  }, [
    add,
    lejosDerecho.esfera,
    lejosIzquierdo.esfera,
    lejosDerecho.cilindro,
    lejosIzquierdo.cilindro,
    lejosDerecho.eje,
    lejosIzquierdo.eje,
    setCercaDerecho,
    setCercaIzquierdo,
  ]);

  useEffect(() => {
    calculateNearMeasures();
  }, [calculateNearMeasures]);

  // Al salir del input ADD:
  //  - si está vacío, NO se escribe "0" (se deja vacío)
  //  - si tiene valor, se formatea como esfera
  //  - ya NO se marca addError (ADD es opcional)
  const handleAddBlur = useCallback(() => {
    const trimmed = (add || "").toString().trim();
    if (!trimmed || trimmed === "+" || trimmed === "-") {
      setAdd("");
      return;
    }
    const formatted = formatOpticalValue(add, "esfera");
    setAdd(formatted);
  }, [add, setAdd]);

  const handleLejosDerechoChange = useCallback(
    (field: keyof EyeMeasurement) => (value: string) => {
      setLejosDerecho((prev) => ({ ...prev, [field]: value }));
    },
    [setLejosDerecho]
  );

  const handleLejosDerechoBlur = useCallback(
    (field: keyof EyeMeasurement) => (value: string) => {
      if (value && value !== "-" && value !== "+") {
        const formatted = formatOpticalValue(value, field);
        setLejosDerecho((prev) => ({ ...prev, [field]: formatted }));
      }
    },
    [setLejosDerecho]
  );

  const handleLejosIzquierdoChange = useCallback(
    (field: keyof EyeMeasurement) => (value: string) => {
      setLejosIzquierdo((prev) => ({ ...prev, [field]: value }));
    },
    [setLejosIzquierdo]
  );

  const handleLejosIzquierdoBlur = useCallback(
    (field: keyof EyeMeasurement) => (value: string) => {
      if (value && value !== "-" && value !== "+") {
        const formatted = formatOpticalValue(value, field);
        setLejosIzquierdo((prev) => ({ ...prev, [field]: formatted }));
      }
    },
    [setLejosIzquierdo]
  );

  // Cerca solo se escribe a mano con "Solo cerca"; si no, sale de lejos + ADD.
  const cambiarCerca = useCallback(
    (ojo: "derecho" | "izquierdo", field: keyof EyeMeasurement) => (value: string) =>
      (ojo === "derecho" ? setCercaDerecho : setCercaIzquierdo)((prev) => ({ ...prev, [field]: value })),
    [setCercaDerecho, setCercaIzquierdo]
  );
  const salirCerca = useCallback(
    (ojo: "derecho" | "izquierdo", field: keyof EyeMeasurement) => (value: string) => {
      if (value && value !== "-" && value !== "+") cambiarCerca(ojo, field)(formatOpticalValue(value, field));
    },
    [cambiarCerca]
  );

  // Lo que había antes de activar "Solo cerca", para recuperarlo si se desactiva.
  const antesDeSoloCerca = useRef<{
    ld: EyeMeasurement; li: EyeMeasurement; cd: EyeMeasurement; ci: EyeMeasurement; add: string;
  } | null>(null);
  useEffect(() => { antesDeSoloCerca.current = null; }, [clientId, medidaIdActual]);

  const cambiarSoloCerca = (activar: boolean) => {
    if (activar) {
      antesDeSoloCerca.current = { ld: lejosDerecho, li: lejosIzquierdo, cd: cercaDerecho, ci: cercaIzquierdo, add };
      setLejosDerecho({ ...emptyEye });
      setLejosIzquierdo({ ...emptyEye });
      // Si ya había cerca calculada con ADD, queda como punto de partida editable.
      if (!isAddPositive(add)) {
        setCercaDerecho({ ...emptyEye });
        setCercaIzquierdo({ ...emptyEye });
      }
      setAdd("");
    } else {
      const antes = antesDeSoloCerca.current;
      setLejosDerecho(antes?.ld ?? { ...emptyEye });
      setLejosIzquierdo(antes?.li ?? { ...emptyEye });
      setCercaDerecho(antes?.cd ?? { ...emptyEye });
      setCercaIzquierdo(antes?.ci ?? { ...emptyEye });
      setAdd(antes?.add ?? "");
      antesDeSoloCerca.current = null;
    }
    setSoloCerca(activar);
  };

  // Los campos vacíos valen 0: se llenan solos al continuar.
  const completarVacios = () => {
    const m = completarMedidas({ lejosDerecho, lejosIzquierdo, cercaDerecho, cercaIzquierdo, add, soloCerca });
    setLejosDerecho(m.lejosDerecho);
    setLejosIzquierdo(m.lejosIzquierdo);
    setCercaDerecho(m.cercaDerecho);
    setCercaIzquierdo(m.cercaIzquierdo);
  };

  const interruptorSoloCerca = (
    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer whitespace-nowrap">
      <Switch checked={soloCerca} onCheckedChange={cambiarSoloCerca} aria-label="Solo cerca" />
      Solo cerca
    </label>
  );

  const getCompletadoStatus = useCallback(() => {
    const lejosCompleto =
      lejosDerecho.esfera &&
      lejosDerecho.cilindro &&
      lejosDerecho.eje &&
      lejosIzquierdo.esfera &&
      lejosIzquierdo.cilindro &&
      lejosIzquierdo.eje;
    const cercaCompleto =
      cercaDerecho.esfera &&
      cercaDerecho.cilindro &&
      cercaDerecho.eje &&
      cercaIzquierdo.esfera &&
      cercaIzquierdo.cilindro &&
      cercaIzquierdo.eje;
    return { lejosCompleto, cercaCompleto };
  }, [lejosDerecho, lejosIzquierdo, cercaDerecho, cercaIzquierdo]);

  const { lejosCompleto, cercaCompleto } = getCompletadoStatus();

  // ==================================================
  // CERCA visible cuando ADD > 0 o con "Solo cerca"
  // ==================================================
  const hasValidAdd = isAddPositive(add);
  const cercaVisible = soloCerca || hasValidAdd;

  const cargarHistorial = useCallback(async () => {
    if (!clientId) {
      toast({
        title: "Sin cliente",
        description: "Selecciona un cliente para ver su historial",
        variant: "destructive",
      });
      return;
    }

    setHistorialLoading(true);
    try {
      const data = await getClientMeasurementsHistory(clientId);
      setHistorial(data);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo cargar el historial",
        variant: "destructive",
      });
    } finally {
      setHistorialLoading(false);
    }
  }, [clientId, toast]);

  const handleOpenHistorial = useCallback(() => {
    setHistorialOpen(true);
    cargarHistorial();
  }, [cargarHistorial]);

  const handleCargarMedidaAnterior = useCallback(
    (medida: MedidaGuardada) => {
      if (onLoadMedida) {
        onLoadMedida(medida);
      } else {
        setLejosDerecho(medida.lejosDerecho);
        setLejosIzquierdo(medida.lejosIzquierdo);
        setCercaDerecho(medida.cercaDerecho);
        setCercaIzquierdo(medida.cercaIzquierdo);
        setDip(medida.dip);
        setAdd(medida.add);
        if (setNota) setNota(medida.nota || "");
        if (setMedidaIdActual) setMedidaIdActual(medida.id);
      }

      setHistorialOpen(false);
      toast({
        title: "Medida cargada",
        description: `Se cargó la medida del ${formatFecha(
          medida.fecha
        )}. Al guardar, su fecha se actualizará a hoy.`,
      });
    },
    [
      onLoadMedida,
      setLejosDerecho,
      setLejosIzquierdo,
      setCercaDerecho,
      setCercaIzquierdo,
      setDip,
      setAdd,
      setNota,
      setMedidaIdActual,
      toast,
    ]
  );

  const handleEliminarMedida = useCallback(async () => {
    if (!medidaAEliminar || !clientId) return;

    setEliminando(true);
    try {
      await deleteClientMeasurements(clientId, medidaAEliminar.id);
      toast({
        title: "Medida eliminada",
        description: "La medida se eliminó correctamente",
      });
      setMedidaAEliminar(null);
      await cargarHistorial();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudo eliminar la medida",
        variant: "destructive",
      });
    } finally {
      setEliminando(false);
    }
  }, [medidaAEliminar, clientId, cargarHistorial, toast]);

  const NotaField = useMemo(
    () => !notaAbierta ? (
      <button
        type="button"
        className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        onClick={() => setNotaAbierta(true)}
      >
        <FileText className="w-3.5 h-3.5" />
        {nota ? "Ver nota" : "Agregar nota (opcional)"}
        {nota && <span className="ml-1 max-w-[220px] truncate font-normal">· {nota}</span>}
      </button>
    ) : (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-medium flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            Nota (opcional)
          </Label>
          <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setNotaAbierta(false)}>
            Ocultar
          </button>
        </div>
        <textarea
          className="w-full min-h-[60px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          placeholder="Ej: Paciente presenta astigmatismo leve, recomendar control en 6 meses..."
          value={nota}
          onChange={(e) => setNota?.(e.target.value)}
          onWheel={(e) => e.stopPropagation()}
          rows={2}
          autoFocus={!nota}
        />
      </div>
    ),
    [nota, setNota, notaAbierta]
  );

  const HistorialModal = useMemo(
    () => (
      <Dialog open={historialOpen} onOpenChange={setHistorialOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] p-0 gap-0">
          <DialogHeader className="p-4 border-b">
            <DialogTitle className="flex items-center gap-2 text-base">
              <History className="w-5 h-5 text-primary" />
              Historial de Medidas
            </DialogTitle>
            <DialogDescription className="text-xs">
              Medidas anteriores del cliente. Haz clic en "Cargar" para usar una medida como
              base. Al guardar, su fecha se actualizará a la actual.
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh] p-4">
            {historialLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : historial.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <History className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Este cliente no tiene medidas registradas</p>
              </div>
            ) : (
              <div className="space-y-3">
                {historial.map((medida, idx) => (
                  <Card key={medida.id} className="border shadow-sm">
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={idx === 0 ? "default" : "outline"}
                            className="text-[10px]"
                          >
                            {idx === 0 ? "Más reciente" : `#${historial.length - idx}`}
                          </Badge>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatFecha(medida.fecha)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => handleCargarMedidaAnterior(medida)}
                          >
                            Cargar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                            onClick={() => setMedidaAEliminar(medida)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded p-2 space-y-0.5">
                          <p className="font-semibold text-blue-600 dark:text-blue-400 text-[10px]">
                            LEJOS OD
                          </p>
                          <p className="font-mono">
                            ESF: {medida.lejosDerecho.esfera || "-"} | CIL:{" "}
                            {medida.lejosDerecho.cilindro || "-"} | EJE:{" "}
                            {medida.lejosDerecho.eje || "-"}
                          </p>
                        </div>
                        <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded p-2 space-y-0.5">
                          <p className="font-semibold text-blue-600 dark:text-blue-400 text-[10px]">
                            LEJOS OI
                          </p>
                          <p className="font-mono">
                            ESF: {medida.lejosIzquierdo.esfera || "-"} | CIL:{" "}
                            {medida.lejosIzquierdo.cilindro || "-"} | EJE:{" "}
                            {medida.lejosIzquierdo.eje || "-"}
                          </p>
                        </div>
                        <div className="bg-green-50/50 dark:bg-green-950/20 rounded p-2 space-y-0.5">
                          <p className="font-semibold text-green-600 dark:text-green-400 text-[10px]">
                            CERCA OD
                          </p>
                          <p className="font-mono">
                            ESF: {medida.cercaDerecho.esfera || "-"} | CIL:{" "}
                            {medida.cercaDerecho.cilindro || "-"} | EJE:{" "}
                            {medida.cercaDerecho.eje || "-"}
                          </p>
                        </div>
                        <div className="bg-green-50/50 dark:bg-green-950/20 rounded p-2 space-y-0.5">
                          <p className="font-semibold text-green-600 dark:text-green-400 text-[10px]">
                            CERCA OI
                          </p>
                          <p className="font-mono">
                            ESF: {medida.cercaIzquierdo.esfera || "-"} | CIL:{" "}
                            {medida.cercaIzquierdo.cilindro || "-"} | EJE:{" "}
                            {medida.cercaIzquierdo.eje || "-"}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-between text-[10px] text-muted-foreground mt-2 pt-2 border-t">
                        <span>
                          DIP:{" "}
                          <span className="font-mono text-foreground">{medida.dip || "-"}</span>
                        </span>
                        <span>
                          ADD:{" "}
                          <span className="font-mono text-foreground">{medida.add || "-"}</span>
                        </span>
                      </div>

                      {medida.nota && (
                        <div className="mt-2 pt-2 border-t">
                          <p className="text-[10px] text-muted-foreground mb-0.5">Nota:</p>
                          <p className="text-xs italic">{medida.nota}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    ),
    [
      historialOpen,
      historialLoading,
      historial,
      handleCargarMedidaAnterior,
      setMedidaAEliminar,
    ]
  );

  const DeleteAlert = useMemo(
    () => (
      <AlertDialog
        open={!!medidaAEliminar}
        onOpenChange={(open) => !open && setMedidaAEliminar(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar medida?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará la medida del{" "}
              <strong>{medidaAEliminar ? formatFecha(medidaAEliminar.fecha) : ""}</strong>. Esta
              acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleEliminarMedida}
              disabled={eliminando}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {eliminando ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Eliminando...
                </>
              ) : (
                "Eliminar"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    ),
    [medidaAEliminar, eliminando, handleEliminarMedida]
  );

  const MobileSheet = useMemo(
    () => (
      <Sheet open={showMeasurementsModal} onOpenChange={setShowMeasurementsModal}>
        <SheetContent
          side="bottom"
          className={`${
            isFullScreen ? "h-[98vh]" : "h-[85vh]"
          } p-0 rounded-t-2xl transition-all duration-300`}
        >
          <SheetHeader className="p-3 border-b sticky top-0 bg-background z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-primary" />
                <SheetTitle className="text-base">Medidas Oftálmicas</SheetTitle>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setIsFullScreen(!isFullScreen)}
                >
                  {isFullScreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setShowMeasurementsModal(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {!soloCerca && (
                <Badge variant={lejosCompleto ? "default" : "outline"} className="text-[10px]">
                  {lejosCompleto ? "✓ Lejos" : "Lejos"}
                </Badge>
              )}
              {cercaVisible && (
                <Badge variant={cercaCompleto ? "default" : "outline"} className="text-[10px]">
                  {cercaCompleto ? "✓ Cerca" : "Cerca"}
                </Badge>
              )}
              {lejosCompleto && cercaCompleto && hasValidAdd && (
                <Badge variant="secondary" className="text-[10px] bg-green-100 text-green-700">
                  Completo
                </Badge>
              )}
              {medidaIdActual && (
                <Badge variant="secondary" className="text-[10px] bg-amber-100 text-amber-700">
                  Editando anterior
                </Badge>
              )}
            </div>
          </SheetHeader>

          <ScrollArea
            className={`${
              isFullScreen ? "h-[calc(98vh-110px)]" : "h-[calc(85vh-110px)]"
            } pb-4`}
          >
            <div className="p-4 space-y-4">
              {interruptorSoloCerca}
              {!soloCerca && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-2">
                  <Badge
                    variant={lejosCompleto ? "default" : "secondary"}
                    className="font-semibold text-xs"
                  >
                    LEJOS                  </Badge>
                  {lejosCompleto && <Check className="w-4 h-4 text-green-500" />}
                  <span className="text-[10px] text-muted-foreground ml-auto">
                    {lejosCompleto ? "Completo" : "Incompleto"}
                  </span>
                </div>

                <div className="space-y-3 pl-1">
                  <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded-lg p-3 space-y-2 border border-blue-100 dark:border-blue-900/30">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Ojo Derecho (OD)
                      </Label>
                      <Badge variant="outline" className="text-[9px] h-4">
                        OD
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[9px] text-muted-foreground">Esfera</Label>
                        <NumericInputField
                          value={lejosDerecho.esfera}
                          onChange={handleLejosDerechoChange("esfera")}
                          onBlur={handleLejosDerechoBlur("esfera")}
                          placeholder="±0.00"
                          fieldName="mobile-lejos-derecho-esfera"
                          allowSign={true}
                          allowDecimal={true}
                          maxValue={15}
                          minValue={-15}
                          className="h-10 text-sm"
                          fullWidth={true}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[9px] text-muted-foreground">Cilindro</Label>
                        <NumericInputField
                          value={lejosDerecho.cilindro}
                          onChange={handleLejosDerechoChange("cilindro")}
                          onBlur={handleLejosDerechoBlur("cilindro")}
                          placeholder="0.00"
                          fieldName="mobile-lejos-derecho-cilindro"
                          allowSign={false}
                          allowDecimal={true}
                          maxValue={15}
                          minValue={-15}
                          forceNegative={true}
                          className="h-10 text-sm"
                          fullWidth={true}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[9px] text-muted-foreground">Eje</Label>
                        <NumericInputField
                          value={lejosDerecho.eje}
                          onChange={handleLejosDerechoChange("eje")}
                          onBlur={handleLejosDerechoBlur("eje")}
                          placeholder="0-180"
                          fieldName="mobile-lejos-derecho-eje"
                          allowSign={false}
                          allowDecimal={false}
                          maxValue={180}
                          minValue={0}
                          integerOnly={true}
                          className="h-10 text-sm"
                          fullWidth={true}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded-lg p-3 space-y-2 border border-blue-100 dark:border-blue-900/30">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Ojo Izquierdo (OI)
                      </Label>
                      <Badge variant="outline" className="text-[9px] h-4">
                        OI
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[9px] text-muted-foreground">Esfera</Label>
                        <NumericInputField
                          value={lejosIzquierdo.esfera}
                          onChange={handleLejosIzquierdoChange("esfera")}
                          onBlur={handleLejosIzquierdoBlur("esfera")}
                          placeholder="±0.00"
                          fieldName="mobile-lejos-izquierdo-esfera"
                          allowSign={true}
                          allowDecimal={true}
                          maxValue={15}
                          minValue={-15}
                          className="h-10 text-sm"
                          fullWidth={true}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[9px] text-muted-foreground">Cilindro</Label>
                        <NumericInputField
                          value={lejosIzquierdo.cilindro}
                          onChange={handleLejosIzquierdoChange("cilindro")}
                          onBlur={handleLejosIzquierdoBlur("cilindro")}
                          placeholder="0.00"
                          fieldName="mobile-lejos-izquierdo-cilindro"
                          allowSign={false}
                          allowDecimal={true}
                          maxValue={15}
                          minValue={-15}
                          forceNegative={true}
                          className="h-10 text-sm"
                          fullWidth={true}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[9px] text-muted-foreground">Eje</Label>
                        <NumericInputField
                          value={lejosIzquierdo.eje}
                          onChange={handleLejosIzquierdoChange("eje")}
                          onBlur={handleLejosIzquierdoBlur("eje")}
                          placeholder="0-180"
                          fieldName="mobile-lejos-izquierdo-eje"
                          allowSign={false}
                          allowDecimal={false}
                          maxValue={180}
                          minValue={0}
                          integerOnly={true}
                          className="h-10 text-sm"
                          fullWidth={true}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              )}

              <Separator />

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">DIP</Label>
                    <div className="relative">
                      <Input
                        className="h-10 pr-10 text-sm"
                        placeholder="63"
                        value={dip}
                        onChange={(e) => {
                          if (/^\d*$/.test(e.target.value)) setDip(e.target.value);
                        }}
                        onWheel={(e) => e.stopPropagation()}
                        type="text"
                        inputMode="numeric"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                        mm
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">ADD</Label>
                    <Input
                      className="h-10 text-sm"
                      placeholder={soloCerca ? "No se usa" : "+2.00"}
                      value={soloCerca ? "" : add}
                      disabled={soloCerca}
                      onChange={(e) => {
                        setAdd(e.target.value);
                        setAddError(false);
                      }}
                      onBlur={handleAddBlur}
                      onWheel={(e) => e.stopPropagation()}
                      type="text"
                      inputMode="decimal"
                    />
                  </div>
                </div>

                {NotaField}
              </div>

              {cercaVisible && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 p-2">
                      <Badge
                        variant={cercaCompleto ? "default" : "secondary"}
                        className="font-semibold text-xs"
                      >
                        CERCA
                      </Badge>
                      {cercaCompleto && <Check className="w-4 h-4 text-green-500" />}
                      <span className="text-[10px] text-muted-foreground ml-auto">
                        {cercaCompleto ? "Completo" : "Incompleto"}
                      </span>
                    </div>

                    <div className="space-y-3 pl-1">
                      <div className="bg-green-50/50 dark:bg-green-950/20 rounded-lg p-3 space-y-2 border border-green-100 dark:border-green-900/30">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-green-600 dark:text-green-400">
                            Ojo Derecho (OD)
                          </Label>
                          <Badge variant="outline" className="text-[9px] h-4">
                            OD
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="space-y-1">
                            <Label className="text-[9px] text-muted-foreground">Esfera</Label>
                            <NumericInputField
                              value={cercaDerecho.esfera}
                              onChange={cambiarCerca("derecho", "esfera")}
                              onBlur={salirCerca("derecho", "esfera")}
                              placeholder="±0.00"
                              fieldName="mobile-cerca-derecho-esfera"
                              allowSign={true}
                              allowDecimal={true}
                              maxValue={15}
                              minValue={-15}
                              className="h-10 text-sm"
                              fullWidth={true}
                              readOnly={!soloCerca}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[9px] text-muted-foreground">Cilindro</Label>
                            <NumericInputField
                              value={cercaDerecho.cilindro}
                              onChange={cambiarCerca("derecho", "cilindro")}
                              onBlur={salirCerca("derecho", "cilindro")}
                              placeholder="0.00"
                              fieldName="mobile-cerca-derecho-cilindro"
                              allowSign={false}
                              allowDecimal={true}
                              maxValue={15}
                              minValue={-15}
                              forceNegative={true}
                              className="h-10 text-sm"
                              fullWidth={true}
                              readOnly={!soloCerca}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[9px] text-muted-foreground">Eje</Label>
                            <NumericInputField
                              value={cercaDerecho.eje}
                              onChange={cambiarCerca("derecho", "eje")}
                              onBlur={salirCerca("derecho", "eje")}
                              placeholder="0-180"
                              fieldName="mobile-cerca-derecho-eje"
                              allowSign={false}
                              allowDecimal={false}
                              maxValue={180}
                              minValue={0}
                              integerOnly={true}
                              className="h-10 text-sm"
                              fullWidth={true}
                              readOnly={!soloCerca}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="bg-green-50/50 dark:bg-green-950/20 rounded-lg p-3 space-y-2 border border-green-100 dark:border-green-900/30">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-green-600 dark:text-green-400">
                            Ojo Izquierdo (OI)
                          </Label>
                          <Badge variant="outline" className="text-[9px] h-4">
                            OI
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="space-y-1">
                            <Label className="text-[9px] text-muted-foreground">Esfera</Label>
                            <NumericInputField
                              value={cercaIzquierdo.esfera}
                              onChange={cambiarCerca("izquierdo", "esfera")}
                              onBlur={salirCerca("izquierdo", "esfera")}
                              placeholder="±0.00"
                              fieldName="mobile-cerca-izquierdo-esfera"
                              allowSign={true}
                              allowDecimal={true}
                              maxValue={15}
                              minValue={-15}
                              className="h-10 text-sm"
                              fullWidth={true}
                              readOnly={!soloCerca}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[9px] text-muted-foreground">Cilindro</Label>
                            <NumericInputField
                              value={cercaIzquierdo.cilindro}
                              onChange={cambiarCerca("izquierdo", "cilindro")}
                              onBlur={salirCerca("izquierdo", "cilindro")}
                              placeholder="0.00"
                              fieldName="mobile-cerca-izquierdo-cilindro"
                              allowSign={false}
                              allowDecimal={true}
                              maxValue={15}
                              minValue={-15}
                              forceNegative={true}
                              className="h-10 text-sm"
                              fullWidth={true}
                              readOnly={!soloCerca}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[9px] text-muted-foreground">Eje</Label>
                            <NumericInputField
                              value={cercaIzquierdo.eje}
                              onChange={cambiarCerca("izquierdo", "eje")}
                              onBlur={salirCerca("izquierdo", "eje")}
                              placeholder="0-180"
                              fieldName="mobile-cerca-izquierdo-eje"
                              allowSign={false}
                              allowDecimal={false}
                              maxValue={180}
                              minValue={0}
                              integerOnly={true}
                              className="h-10 text-sm"
                              fullWidth={true}
                              readOnly={!soloCerca}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex gap-2 pt-2 sticky bottom-0 bg-background pb-2 flex-wrap">
                {clientId && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={handleOpenHistorial}
                  >
                    <History className="w-3.5 h-3.5 mr-1" />
                    Historial
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="flex-1 text-sm"
                  onClick={() => setShowMeasurementsModal(false)}
                >
                  Cancelar
                </Button>
                <Button
                  className="flex-1 text-sm"
                  onClick={() => {
                    completarVacios();
                    setShowMeasurementsModal(false);
                  }}
                >
                  <Check className="w-4 h-4 mr-2" />
                  Guardar
                </Button>
              </div>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    ),
    [
      showMeasurementsModal,
      setShowMeasurementsModal,
      lejosDerecho,
      lejosIzquierdo,
      cercaDerecho,
      cercaIzquierdo,
      dip,
      add,
      nota,
      lejosCompleto,
      cercaCompleto,
      isFullScreen,
      addError,
      hasValidAdd,
      soloCerca,
      medidaIdActual,
      clientId,
      NotaField,
      handleAddBlur,
      handleLejosDerechoChange,
      handleLejosDerechoBlur,
      handleLejosIzquierdoChange,
      handleLejosIzquierdoBlur,
      handleOpenHistorial,
      cambiarCerca,
      salirCerca,
      setDip,
      setAdd,
      setNota,
    ]
  );

  const DesktopTable = useMemo(
    () => (
      <Card className="border shadow-sm overflow-hidden hidden lg:block">
        <CardHeader className="py-3 px-4 bg-gradient-to-r from-primary/5 to-transparent border-b">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Eye className="w-4 h-4 text-primary" />
              Medidas Oftálmicas
              {medidaIdActual && (
                <Badge variant="secondary" className="text-[10px] bg-amber-100 text-amber-700">
                  Editando anterior
                </Badge>
              )}
            </CardTitle>
            <div className="flex items-center gap-3">
              {interruptorSoloCerca}
              {setIntermedio && hasValidAdd && (
                <Button
                  variant={intermedio ? "default" : "outline"}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setIntermedio(!intermedio)}
                  title="ESF de lejos + ADD/2, con el mismo cilindro y eje"
                >
                  <Calculator className="w-3.5 h-3.5 mr-1" />
                  {intermedio ? "Quitar intermedio" : "Calcular intermedio"}
                </Button>
              )}
              {clientId && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleOpenHistorial}
                >
                  <History className="w-3.5 h-3.5 mr-1" />
                  Ver medidas anteriores
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] lg:min-w-full border-collapse">
              <thead>
                <tr className="bg-muted/30 border-b">
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground">
                    TIPO
                  </th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground">
                    OJO
                  </th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground">
                    ESFERA
                  </th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground">
                    CILINDRO
                  </th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-muted-foreground">
                    EJE
                  </th>
                </tr>
              </thead>
              <tbody>
                {!soloCerca && (
                <>
                <tr className="border-b hover:bg-muted/5">
                  <td
                    className="py-3 px-4 font-medium align-middle bg-muted/10"
                    rowSpan={2}
                  >
                    <Badge
                      variant={lejosCompleto ? "default" : "secondary"}
                      className="font-semibold"
                    >
                      LEJOS {lejosCompleto && "✓"}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 font-medium">Derecho (OD)</td>
                  <td className="py-3 px-4">
                    <NumericInputField
                      value={lejosDerecho.esfera}
                      onChange={handleLejosDerechoChange("esfera")}
                      onBlur={handleLejosDerechoBlur("esfera")}
                      placeholder="±0.00"
                      fieldName="lejos-derecho-esfera"
                      allowSign={true}
                      allowDecimal={true}
                      maxValue={15}
                      minValue={-15}
                    />
                  </td>
                  <td className="py-3 px-4">
                    <NumericInputField
                      value={lejosDerecho.cilindro}
                      onChange={handleLejosDerechoChange("cilindro")}
                      onBlur={handleLejosDerechoBlur("cilindro")}
                      placeholder="0.00"
                      fieldName="lejos-derecho-cilindro"
                      allowSign={false}
                      allowDecimal={true}
                      maxValue={15}
                      minValue={-15}
                      forceNegative={true}
                    />
                  </td>
                  <td className="py-3 px-4">
                    <NumericInputField
                      value={lejosDerecho.eje}
                      onChange={handleLejosDerechoChange("eje")}
                      onBlur={handleLejosDerechoBlur("eje")}
                      placeholder="0-180"
                      fieldName="lejos-derecho-eje"
                      allowSign={false}
                      allowDecimal={false}
                      maxValue={180}
                      minValue={0}
                      integerOnly={true}
                    />
                  </td>
                </tr>
                <tr className="border-b hover:bg-muted/5">
                  <td className="py-3 px-4 font-medium">Izquierdo (OI)</td>
                  <td className="py-3 px-4">
                    <NumericInputField
                      value={lejosIzquierdo.esfera}
                      onChange={handleLejosIzquierdoChange("esfera")}
                      onBlur={handleLejosIzquierdoBlur("esfera")}
                      placeholder="±0.00"
                      fieldName="lejos-izquierdo-esfera"
                      allowSign={true}
                      allowDecimal={true}
                      maxValue={15}
                      minValue={-15}
                    />
                  </td>
                  <td className="py-3 px-4">
                    <NumericInputField
                      value={lejosIzquierdo.cilindro}
                      onChange={handleLejosIzquierdoChange("cilindro")}
                      onBlur={handleLejosIzquierdoBlur("cilindro")}
                      placeholder="0.00"
                      fieldName="lejos-izquierdo-cilindro"
                      allowSign={false}
                      allowDecimal={true}
                      maxValue={15}
                      minValue={-15}
                      forceNegative={true}
                    />
                  </td>
                  <td className="py-3 px-4">
                    <NumericInputField
                      value={lejosIzquierdo.eje}
                      onChange={handleLejosIzquierdoChange("eje")}
                      onBlur={handleLejosIzquierdoBlur("eje")}
                      placeholder="0-180"
                      fieldName="lejos-izquierdo-eje"
                      allowSign={false}
                      allowDecimal={false}
                      maxValue={180}
                      minValue={0}
                      integerOnly={true}
                    />
                  </td>
                </tr>
                </>
                )}
                {cercaVisible && (
                  <>
                    {intermedio && hasValidAdd && [["Derecho (OD)", lejosDerecho, "der"], ["Izquierdo (OI)", lejosIzquierdo, "izq"]].map(([ojo, o, k], i) => {
                      const ojoM = o as EyeMeasurement;
                      const e = parseFloat(String(ojoM.esfera).replace(",", "."));
                      const a = parseFloat(String(add).replace(",", "."));
                      const esf = Number.isFinite(e) && Number.isFinite(a) ? e + a / 2 : null;
                      const esfTexto = esf === null ? "" : `${esf > 0 ? "+" : ""}${esf.toFixed(2)}`;
                      return (
                        <tr key={String(k)} className="border-b hover:bg-muted/5">
                          {i === 0 && (
                            <td className="py-3 px-4 font-medium align-middle bg-muted/10" rowSpan={2}>
                              <Badge variant="default" className="font-semibold">INTERMEDIO</Badge>
                            </td>
                          )}
                          <td className="py-3 px-4 font-medium">{String(ojo)}</td>
                          <td className="py-3 px-4">
                            <NumericInputField
                              value={esfTexto}
                              onChange={() => {}}
                              onBlur={() => {}}
                              placeholder="—"
                              fieldName={`intermedio-${k}-esfera`}
                              allowSign={true}
                              allowDecimal={true}
                              maxValue={180}
                              minValue={-15}
                              readOnly={true}
                            />
                          </td>
                          <td className="py-3 px-4">
                            <NumericInputField
                              value={ojoM.cilindro}
                              onChange={() => {}}
                              onBlur={() => {}}
                              placeholder="—"
                              fieldName={`intermedio-${k}-cilindro`}
                              allowSign={true}
                              allowDecimal={true}
                              maxValue={180}
                              minValue={-15}
                              readOnly={true}
                            />
                          </td>
                          <td className="py-3 px-4">
                            <NumericInputField
                              value={ojoM.eje}
                              onChange={() => {}}
                              onBlur={() => {}}
                              placeholder="—"
                              fieldName={`intermedio-${k}-eje`}
                              allowSign={true}
                              allowDecimal={true}
                              maxValue={180}
                              minValue={-15}
                              readOnly={true}
                            />
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="border-b hover:bg-muted/5">
                      <td
                        className="py-3 px-4 font-medium align-middle bg-muted/10"
                        rowSpan={2}
                      >
                        <Badge
                          variant={cercaCompleto ? "default" : "secondary"}
                          className="font-semibold"
                        >
                          CERCA {cercaCompleto && "✓"}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-medium">Derecho (OD)</td>
                      <td className="py-3 px-4">
                        <NumericInputField
                          value={cercaDerecho.esfera}
                          onChange={cambiarCerca("derecho", "esfera")}
                          onBlur={salirCerca("derecho", "esfera")}
                          placeholder="±0.00"
                          fieldName="cerca-derecho-esfera"
                          allowSign={true}
                          allowDecimal={true}
                          maxValue={15}
                          minValue={-15}
                          readOnly={!soloCerca}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <NumericInputField
                          value={cercaDerecho.cilindro}
                          onChange={cambiarCerca("derecho", "cilindro")}
                          onBlur={salirCerca("derecho", "cilindro")}
                          placeholder="0.00"
                          fieldName="cerca-derecho-cilindro"
                          allowSign={false}
                          allowDecimal={true}
                          maxValue={15}
                          minValue={-15}
                          forceNegative={true}
                          readOnly={!soloCerca}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <NumericInputField
                          value={cercaDerecho.eje}
                          onChange={cambiarCerca("derecho", "eje")}
                          onBlur={salirCerca("derecho", "eje")}
                          placeholder="0-180"
                          fieldName="cerca-derecho-eje"
                          allowSign={false}
                          allowDecimal={false}
                          maxValue={180}
                          minValue={0}
                          integerOnly={true}
                          readOnly={!soloCerca}
                        />
                      </td>
                    </tr>
                    <tr className="border-b hover:bg-muted/5">
                      <td className="py-3 px-4 font-medium">Izquierdo (OI)</td>
                      <td className="py-3 px-4">
                        <NumericInputField
                          value={cercaIzquierdo.esfera}
                          onChange={cambiarCerca("izquierdo", "esfera")}
                          onBlur={salirCerca("izquierdo", "esfera")}
                          placeholder="±0.00"
                          fieldName="cerca-izquierdo-esfera"
                          allowSign={true}
                          allowDecimal={true}
                          maxValue={15}
                          minValue={-15}
                          readOnly={!soloCerca}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <NumericInputField
                          value={cercaIzquierdo.cilindro}
                          onChange={cambiarCerca("izquierdo", "cilindro")}
                          onBlur={salirCerca("izquierdo", "cilindro")}
                          placeholder="0.00"
                          fieldName="cerca-izquierdo-cilindro"
                          allowSign={false}
                          allowDecimal={true}
                          maxValue={15}
                          minValue={-15}
                          forceNegative={true}
                          readOnly={!soloCerca}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <NumericInputField
                          value={cercaIzquierdo.eje}
                          onChange={cambiarCerca("izquierdo", "eje")}
                          onBlur={salirCerca("izquierdo", "eje")}
                          placeholder="0-180"
                          fieldName="cerca-izquierdo-eje"
                          allowSign={false}
                          allowDecimal={false}
                          maxValue={180}
                          minValue={0}
                          integerOnly={true}
                          readOnly={!soloCerca}
                        />
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border p-4 bg-muted/5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">DIP (Distancia Interpupilar)</Label>
                <div className="relative">
                  <Input
                    className="h-11 pr-12"
                    placeholder="63"
                    value={dip}
                    onChange={(e) => {
                      if (/^\d*$/.test(e.target.value)) setDip(e.target.value);
                    }}
                    onWheel={(e) => e.stopPropagation()}
                    type="text"
                    inputMode="numeric"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    mm
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">ADD (Adición)</Label>
                <Input
                  className="h-11"
                  placeholder={soloCerca ? "No se usa en solo cerca" : "+2.00"}
                  value={soloCerca ? "" : add}
                  disabled={soloCerca}
                  onChange={(e) => {
                    setAdd(e.target.value);
                    setAddError(false);
                  }}
                  onBlur={handleAddBlur}
                  onWheel={(e) => e.stopPropagation()}
                  type="text"
                  inputMode="decimal"
                />
              </div>
            </div>
            <div className="mt-4">{NotaField}</div>
            {onAgregarLente && (
              <Button
                className="mt-4 w-full gap-2"
                onClick={() => { completarVacios(); onAgregarLente(); }}
                disabled={soloCerca ? !tieneMedidasCerca : !tieneMedidasLejos && !hasValidAdd}
              >
                <Plus className="w-4 h-4" />
                Agregar lente con estas medidas
              </Button>
            )}
            {children && <div className="mt-4">{children}</div>}
          </div>
        </CardContent>
      </Card>
    ),
    [
      intermedio,
      setIntermedio,
      onAgregarLente,
      children,
      lejosDerecho,
      lejosIzquierdo,
      cercaDerecho,
      cercaIzquierdo,
      dip,
      add,
      nota,
      lejosCompleto,
      cercaCompleto,
      addError,
      hasValidAdd,
      soloCerca,
      medidaIdActual,
      clientId,
      NotaField,
      handleLejosDerechoChange,
      handleLejosDerechoBlur,
      handleLejosIzquierdoChange,
      handleLejosIzquierdoBlur,
      handleOpenHistorial,
      cambiarCerca,
      salirCerca,
      setDip,
      setAdd,
      setNota,
      handleAddBlur,
    ]
  );

  const MobileCard = useMemo(
    () => (
      <div className="lg:hidden">
        <Card
          className="border shadow-sm cursor-pointer hover:border-primary/50 transition-colors"
          onClick={() => setShowMeasurementsModal(true)}
        >
          <CardHeader className="py-2.5 px-3 bg-gradient-to-r from-primary/5 to-transparent border-b">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Eye className="w-4 h-4 text-primary" />
                Medidas Oftálmicas
              </CardTitle>
              <div className="flex items-center gap-1.5">
                <Badge
                  variant={(soloCerca || lejosCompleto) && cercaCompleto ? "default" : "secondary"}
                  className="text-[10px]"
                >
                  {(soloCerca || lejosCompleto) && cercaCompleto
                    ? "✓ Completo"
                    : lejosCompleto || cercaCompleto
                    ? "Parcial"
                    : "Vacío"}
                </Badge>
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              {!soloCerca && (
              <>
              <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded p-2">
                <p className="text-[10px] text-muted-foreground">Lejos OD</p>
                <p className="font-mono text-xs truncate">
                  {lejosDerecho.esfera || "-"} / {lejosDerecho.cilindro || "-"} /{" "}
                  {lejosDerecho.eje || "-"}
                </p>
              </div>
              <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded p-2">
                <p className="text-[10px] text-muted-foreground">Lejos OI</p>
                <p className="font-mono text-xs truncate">
                  {lejosIzquierdo.esfera || "-"} / {lejosIzquierdo.cilindro || "-"} /{" "}
                  {lejosIzquierdo.eje || "-"}
                </p>
              </div>
              </>
              )}
              {cercaVisible && (
                <>
                  <div className="bg-green-50/50 dark:bg-green-950/20 rounded p-2">
                    <p className="text-[10px] text-muted-foreground">Cerca OD</p>
                    <p className="font-mono text-xs truncate">
                      {cercaDerecho.esfera || "-"} / {cercaDerecho.cilindro || "-"} /{" "}
                      {cercaDerecho.eje || "-"}
                    </p>
                  </div>
                  <div className="bg-green-50/50 dark:bg-green-950/20 rounded p-2">
                    <p className="text-[10px] text-muted-foreground">Cerca OI</p>
                    <p className="font-mono text-xs truncate">
                      {cercaIzquierdo.esfera || "-"} / {cercaIzquierdo.cilindro || "-"} /{" "}
                      {cercaIzquierdo.eje || "-"}
                    </p>
                  </div>
                </>
              )}
              <div className="col-span-2 pt-2 border-t flex justify-between text-[10px] text-muted-foreground">
                <span>
                  DIP: <span className="font-mono text-foreground">{dip || "-"} mm</span>
                </span>
                <span>
                  ADD: <span className="font-mono text-foreground">{add || "-"}</span>
                </span>
              </div>
              {nota && (
                <div className="col-span-2 pt-2 border-t">
                  <p className="text-[10px] text-muted-foreground mb-0.5">Nota:</p>
                  <p className="text-xs italic line-clamp-2">{nota}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    ),
    [
      lejosDerecho,
      lejosIzquierdo,
      cercaDerecho,
      cercaIzquierdo,
      dip,
      add,
      nota,
      lejosCompleto,
      cercaCompleto,
      hasValidAdd,
      soloCerca,
      setShowMeasurementsModal,
    ]
  );

  return (
    <>
      {DesktopTable}
      {MobileCard}
      {MobileSheet}
      {HistorialModal}
      {DeleteAlert}
    </>
  );
};

export default MedidasOftalmicas;