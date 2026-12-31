// src/pages/salesproducts.tsx
import React, { useState, useEffect, useRef } from "react";
import {
  searchOrganic,
  searchMaterialsByType,
  searchAdditionalProducts,
  Organico,
  Material,
  ProductoAdicionalMock,
  TipoLente,
  getTipoLenteLabel,
  getTipoOrganico,
  calcularGradoMaximo,
  encontrarRangoPorGrado,
  RangoOrganico,
  EyeMeasurement,
} from "@/api/NuevaVentaApi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Eye, Package, Plus, Trash2, ShoppingBag, Search, X, Calculator, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";

// Interfaces exportadas
export interface AccesoriosLente {
  franela: boolean;
  franelaId: string;
  franelaNombre?: string;
  estuche: boolean;
  estucheId: string;
  estucheNombre?: string;
}

export interface LenteAdicional {
  id: string;
  tipo: TipoLente;
  materialId: string;
  materialNombre?: string;
  frameId: string;
  frameNombre?: string;
  frameCodigo?: string;
  accesorios: AccesoriosLente;
  precioTotal?: number;
  precioMaterial?: number;
  precioMontura?: number;
  gradoCalculado?: number;
  rangoSeleccionado?: RangoOrganico | null;
  /** El cliente ya tiene sus orgánicos: solo se vende la montura (obligatoria). */
  soloMontura?: boolean;
}

/** Qué le falta a un lente para poder venderse. */
export const faltaEnLente = (l: Pick<LenteAdicional, "soloMontura" | "materialId" | "frameId">): "Material" | "Montura" | null =>
  l.soloMontura ? (l.frameId ? null : "Montura") : l.materialId ? null : "Material";

export interface ProductoAdicional {
  id: string;
  productId: string;
  nombre: string;
  precio: number;
  cantidad?: number;
}

interface SalesProductsProps {
  tieneMedidasLejos: boolean;
  tieneMedidasCerca: boolean;
  tipoLentePrincipal: TipoLente;
  setTipoLentePrincipal: (tipo: TipoLente) => void;
  materialLejosId: string;
  setMaterialLejosId: (id: string) => void;
  frameLejosId: string;
  setFrameLejosId: (id: string) => void;
  materialCercaId: string;
  setMaterialCercaId: (id: string) => void;
  frameCercaId: string;
  setFrameCercaId: (id: string) => void;
  frameLejosSearch: string;
  setFrameLejosSearch: (search: string) => void;
  frameCercaSearch: string;
  setFrameCercaSearch: (search: string) => void;
  filteredFramesLejos: Material[];
  filteredFramesCerca: Material[];
  selectedFrameLejos: Material | undefined;
  selectedFrameCerca: Material | undefined;
  lentesAdicionales: LenteAdicional[];
  setLentesAdicionales: React.Dispatch<React.SetStateAction<LenteAdicional[]>>;
  productosAdicionales: ProductoAdicional[];
  setProductosAdicionales: React.Dispatch<React.SetStateAction<ProductoAdicional[]>>;
  mostrarLenteLejos: boolean;
  mostrarLenteCerca: boolean;
  setMostrarLenteLejos: (mostrar: boolean) => void;
  setMostrarLenteCerca: (mostrar: boolean) => void;
  accesoriosLejos: AccesoriosLente;
  setAccesoriosLejos: React.Dispatch<React.SetStateAction<AccesoriosLente>>;
  accesoriosCerca: AccesoriosLente;
  setAccesoriosCerca: React.Dispatch<React.SetStateAction<AccesoriosLente>>;
  onAccesoriosChange?: (tipo: 'lejos' | 'cerca', accesorios: AccesoriosLente) => void;
  tiendaId: string;
  /** Observación de la venta directa (p. ej. "SOLO ARREGLO"). */
  observacion?: string;
  setObservacion?: (v: string) => void;
  /** Cada vez que cambia, abre "agregar lente" (botón de la tabla de medidas). */
  pedirLente?: number;
  /** "lentes": tarjetas de lentes (bajo la tabla de medidas). "directa": bloque de venta directa. */
  seccion?: "lentes" | "directa";
  /** Para avisar en el lente que se imprimirá con intermedio. */
  intermedio?: boolean;
  lejosDerecho?: EyeMeasurement;
  lejosIzquierdo?: EyeMeasurement;
  cercaDerecho?: EyeMeasurement;
  cercaIzquierdo?: EyeMeasurement;
  add?: string;
}

// Cache para precios y nombres de orgánicos (para compatibilidad con resumen)
let cachedOrganicPrices: { [key: string]: number } = {};
let cachedOrganicNames: { [key: string]: string } = {};
let cachedMaterialNames: { [key: string]: { nombre: string; precio: number } } = {};

const updateOrganicNamesInResumen = (names: { [key: string]: string }) => {
  cachedOrganicNames = { ...cachedOrganicNames, ...names };
  if (typeof window !== 'undefined') {
    (window as any).__updateOrganicNames?.(names);
  }
};

const updateMaterialNamesInResumen = (names: { [key: string]: { nombre: string; precio: number } }) => {
  cachedMaterialNames = { ...cachedMaterialNames, ...names };
  if (typeof window !== 'undefined') {
    (window as any).__updateMaterialNames?.(names);
  }
};

// Helper: ¿este material puede seleccionarse?
// Regla FINAL:
// - stock === null / undefined → NO hay registro en material_tienda → NO se controla stock → SÍ seleccionable.
// - stock === 0 → hay registro y no hay stock → NO seleccionable.
// - stock > 0 → hay stock → SÍ seleccionable.
const puedeSeleccionarMaterial = (m: { stock?: number | null; controlaStock?: boolean }): boolean => {
  // Si el stock es null o undefined, significa que no hay registro → no se controla → permitir.
  if (m.stock === null || m.stock === undefined) return true;
  
  // Si hay un número, debe ser mayor a 0 para permitir.
  return m.stock > 0;
};

// Texto de stock para mostrar en la lista
const getStockLabel = (m: { stock?: number | null; controlaStock?: boolean }): string => {
  if (m.stock === null || m.stock === undefined) return "Sin control de stock";
  if (m.stock <= 0) return "Sin stock";
  return `Stock: ${m.stock}`;
};

/** Desliza hasta el lente recién agregado para que se vea lo que falta llenar. */
const mostrarLente = (id: string) =>
  setTimeout(() => {
    const tarjeta = Array.from(document.querySelectorAll<HTMLElement>(`[data-lente="${id}"]`)).find((e) => e.offsetParent !== null);
    tarjeta?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 150);

/**
 * Resultados de una búsqueda dentro de la tarjeta (flotando, la tarjeta los recortaba).
 * Si no entran en la pantalla, se desliza lo justo para verlos.
 */
const ListaResultados = ({ cantidad, children }: { cantidad: number; children: React.ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [cantidad]);
  return (
    <div ref={ref} className="mt-1 w-full max-h-60 overflow-auto rounded-lg border border-border bg-background shadow-sm scroll-mb-4">
      {children}
    </div>
  );
};

const crearNuevoLente = (tipo: TipoLente): LenteAdicional => {
  return {
    id: Date.now().toString(),
    tipo: tipo,
    materialId: "",
    materialNombre: "",
    frameId: "",
    frameNombre: "",
    frameCodigo: "",
    accesorios: {
      franela: true,
      franelaId: "",
      franelaNombre: "",
      estuche: true,
      estucheId: "",
      estucheNombre: "",
    },
    precioTotal: 0,
    precioMaterial: 0,
    precioMontura: 0,
    gradoCalculado: undefined,
    rangoSeleccionado: null,
  };
};

const SalesProducts: React.FC<SalesProductsProps> = ({
  tieneMedidasLejos,
  tieneMedidasCerca,
  tipoLentePrincipal,
  setTipoLentePrincipal,
  materialLejosId,
  setMaterialLejosId,
  frameLejosId,
  setFrameLejosId,
  materialCercaId,
  setMaterialCercaId,
  frameCercaId,
  setFrameCercaId,
  frameLejosSearch,
  setFrameLejosSearch,
  frameCercaSearch,
  setFrameCercaSearch,
  filteredFramesLejos,
  filteredFramesCerca,
  selectedFrameLejos,
  selectedFrameCerca,
  lentesAdicionales,
  setLentesAdicionales,
  productosAdicionales,
  setProductosAdicionales,
  mostrarLenteLejos,
  mostrarLenteCerca,
  setMostrarLenteLejos,
  setMostrarLenteCerca,
  accesoriosLejos,
  setAccesoriosLejos,
  accesoriosCerca,
  setAccesoriosCerca,
  onAccesoriosChange,
  tiendaId,
  observacion,
  setObservacion,
  pedirLente = 0,
  seccion = "lentes",
  intermedio = false,
  lejosDerecho,
  lejosIzquierdo,
  cercaDerecho,
  cercaIzquierdo,
  add,
}) => {
  const { toast } = useToast();

  const [organicSearch, setOrganicSearch] = useState<{ [key: string]: string }>({});
  const [organicResults, setOrganicResults] = useState<{ [key: string]: Organico[] }>({});
  const [isSearchingOrganic, setIsSearchingOrganic] = useState<{ [key: string]: boolean }>({});

  const [materialSearch, setMaterialSearch] = useState<{ [key: string]: string }>({});
  const [materialResults, setMaterialResults] = useState<{ [key: string]: Material[] }>({});
  const [isSearchingMaterial, setIsSearchingMaterial] = useState<{ [key: string]: boolean }>({});

  const [showProductSelector, setShowProductSelector] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [filteredProducts, setFilteredProducts] = useState<ProductoAdicionalMock[]>([]);
  // Venta directa plegada: se abre al tocarla o si ya tiene productos.
  const [directaAbierta, setDirectaAbierta] = useState(false);
  const directaVisible = directaAbierta || productosAdicionales.length > 0;

  const [showTipoLenteDialog, setShowTipoLenteDialog] = useState(false);
  const [nuevoLenteTipo, setNuevoLenteTipo] = useState<TipoLente>("Lejos");

  const tiposLente: TipoLente[] = ["Lejos", "Intermedio", "Cerca", "Bifocal", "Multifocal"];

  // ADD ya no es requisito para agregar lentes.
  // Se permite agregar lentes aunque el ADD esté vacío; el tipo "Cerca" dependerá de las medidas.

  const isTipoDisponible = (tipo: TipoLente): boolean => {
    if (tipo === "Lejos") {
      return tieneMedidasLejos;
    }
    // Bifocal y multifocal combinan ambas distancias.
    if (tipo === "Bifocal" || tipo === "Multifocal") {
      return tieneMedidasLejos && tieneMedidasCerca;
    }
    if (tipo === "Cerca") {
      return tieneMedidasCerca;
    }
    // Intermedio: se calcula con lejos + ADD/2 (necesita lejos y ADD).
    if (tipo === "Intermedio") {
      return tieneMedidasLejos && tieneMedidasCerca;
    }
    return false;
  };

  const calcularGradoParaLente = (tipo: TipoLente): number => {
    if (!lejosDerecho || !lejosIzquierdo || !cercaDerecho || !cercaIzquierdo) {
      return 0;
    }

    const medidas = {
      lejosDerecho,
      lejosIzquierdo,
      cercaDerecho,
      cercaIzquierdo,
      add: add || "0",
    };

    return calcularGradoMaximo(tipo, medidas);
  };

  const handleOrganicSearch = async (key: string, search: string, tipoLente: TipoLente) => {
    setOrganicSearch(prev => ({ ...prev, [key]: search }));

    // Sin texto no se muestra nada: la lista aparece al escribir.
    if (!search.trim()) {
      setOrganicResults(prev => ({ ...prev, [key]: [] }));
      return;
    }
    setIsSearchingOrganic(prev => ({ ...prev, [key]: true }));
    try {
      const tipoOrganico = getTipoOrganico(tipoLente);
      const grado = calcularGradoParaLente(tipoLente);
      const results = await searchOrganic(search, tipoOrganico, grado);
      setOrganicResults(prev => ({ ...prev, [key]: results }));
    } catch (error) {
      console.error("Error searching organic:", error);
    }
    setIsSearchingOrganic(prev => ({ ...prev, [key]: false }));
  };

  const selectOrganic = (key: string, organic: Organico) => {
    setOrganicSearch(prev => ({ ...prev, [key]: organic.nombre_organico }));
    setOrganicResults((prev) => { const n = { ...prev }; delete n[key]; return n; });

    // Guardar en caché para el resumen
    updateOrganicNamesInResumen({ [organic.id_organico]: organic.nombre_organico });

    const precio = organic.rangos[0]?.precio_venta || 0;
    cachedOrganicPrices[organic.id_organico] = precio;

    const rangoSeleccionado = organic.rangos[0] || null;

    if (key.startsWith("adicional-")) {
      const lenteId = key.replace("adicional-", "");
      const grado = calcularGradoParaLente(organic.tipo as TipoLente);

      setLentesAdicionales(prev =>
        prev.map(lente => {
          if (lente.id === lenteId) {
            const precioMaterial = precio || 0;
            const precioTotal = (precioMaterial * 2) + (lente.precioMontura || 0);
            return {
              ...lente,
              materialId: organic.id_organico,
              materialNombre: organic.nombre_organico,
              precioMaterial: precioMaterial,
              precioTotal: precioTotal,
              gradoCalculado: grado,
              rangoSeleccionado: rangoSeleccionado,
            };
          }
          return lente;
        })
      );
    }
  };

  // Cierra la lista al salir del campo; la espera deja que el clic en una opción llegue primero.
  const cerrarLista = (key: string) => {
    setTimeout(() => {
      // Sin la clave (no []) para no mostrar "no hay resultados" al cerrar.
      setOrganicResults((prev) => { const n = { ...prev }; delete n[key]; return n; });
      setMaterialResults((prev) => { const n = { ...prev }; delete n[key]; return n; });
    }, 200);
  };

  const handleMaterialSearch = async (key: string, search: string, tipo: string) => {
    setMaterialSearch(prev => ({ ...prev, [key]: search }));

    if (!search.trim()) {
      setMaterialResults(prev => ({ ...prev, [key]: [] }));
      return;
    }
    setIsSearchingMaterial(prev => ({ ...prev, [key]: true }));
    try {
      const results = await searchMaterialsByType(tipo, search, tiendaId);
      setMaterialResults(prev => ({ ...prev, [key]: results }));
    } catch (error) {
      console.error(`Error searching ${tipo}:`, error);
    }
    setIsSearchingMaterial(prev => ({ ...prev, [key]: false }));
  };

  const selectMaterial = (key: string, material: Material) => {
    // Validación: si no es seleccionable (sin stock por control) → no permitir
    if (!puedeSeleccionarMaterial(material)) {
      toast({
        title: "Sin stock",
        description: `${material.nombre} no tiene stock disponible en esta tienda`,
        variant: "destructive",
      });
      return;
    }

    setMaterialSearch(prev => ({ ...prev, [key]: `${material.nombre} (Bs. ${material.precioVenta})` }));
    setMaterialResults(prev => ({ ...prev, [key]: [] }));

    updateMaterialNamesInResumen({
      [material.id]: { nombre: material.nombre, precio: material.precioVenta }
    });

    // Para montura (frame)
    if (key.startsWith("frame-adicional-")) {
      const lenteId = key.replace("frame-adicional-", "");
      setLentesAdicionales(prev =>
        prev.map(lente => {
          if (lente.id === lenteId) {
            const precioMontura = material.precioVenta || 0;
            const precioTotal = (lente.precioMaterial || 0) * 2 + precioMontura;
            return {
              ...lente,
              frameId: material.id,
              frameNombre: material.nombre,
              precioMontura: precioMontura,
              precioTotal: precioTotal
            };
          }
          return lente;
        })
      );
    }
    // Para franela
    else if (key.startsWith("franela-adicional-")) {
      const lenteId = key.replace("franela-adicional-", "");
      setLentesAdicionales(prev =>
        prev.map(lente => {
          if (lente.id === lenteId) {
            return {
              ...lente,
              accesorios: {
                ...lente.accesorios,
                franelaId: material.id,
                franelaNombre: material.nombre,
              }
            };
          }
          return lente;
        })
      );
    }
    // Para estuche
    else if (key.startsWith("estuche-adicional-")) {
      const lenteId = key.replace("estuche-adicional-", "");
      setLentesAdicionales(prev =>
        prev.map(lente => {
          if (lente.id === lenteId) {
            return {
              ...lente,
              accesorios: {
                ...lente.accesorios,
                estucheId: material.id,
                estucheNombre: material.nombre,
              }
            };
          }
          return lente;
        })
      );
    }
  };

  const handleProductSearch = async (search: string) => {
    setProductSearch(search);
    if (!search.trim()) {
      setFilteredProducts([]);
      return;
    }
    try {
      const results = await searchAdditionalProducts(search, tiendaId);
      setFilteredProducts(results);
    } catch (error) {
      console.error("Error searching products:", error);
    }
  };

  const handleAddProducto = (producto: ProductoAdicionalMock) => {
    if (!puedeSeleccionarMaterial(producto)) {
      toast({
        title: "Sin stock",
        description: `${producto.nombre} no tiene stock disponible en esta tienda`,
        variant: "destructive",
      });
      return;
    }

    const existente = productosAdicionales.find((p) => p.productId === producto.id);
    if (existente) {
      setProductosAdicionales(productosAdicionales.map((p) =>
        p.id === existente.id ? { ...p, cantidad: (p.cantidad || 1) + 1 } : p));
    } else {
      const nuevoProducto: ProductoAdicional = {
        id: Date.now().toString(),
        productId: producto.id,
        nombre: producto.nombre,
        precio: producto.precio,
        cantidad: 1,
      };
      setProductosAdicionales([...productosAdicionales, nuevoProducto]);
    }
    setProductSearch("");
    setFilteredProducts([]);
    setShowProductSelector(false);

    toast({
      title: "Producto agregado",
      description: `${producto.nombre} - Bs. ${producto.precio.toFixed(2)}`,
    });
  };

  const handleRemoveProducto = (id: string) => {
    setProductosAdicionales(prev => prev.filter(prod => prod.id !== id));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (pedirLente > 0) handleAgregarLente(); }, [pedirLente]);

  const handleAgregarLente = () => {
    if (!tieneMedidasLejos && !tieneMedidasCerca) {
      toast({
        title: "Error",
        description: "Debe ingresar medidas oftálmicas antes de agregar un lente",
        variant: "destructive",
      });
      return;
    }

    if (tieneMedidasLejos && !tieneMedidasCerca) {
      const nuevoLente = crearNuevoLente("Lejos");
      setLentesAdicionales([...lentesAdicionales, nuevoLente]);
      mostrarLente(nuevoLente.id);
      toast({
        title: "Lente agregado",
        description: "Lente de Lejos agregado correctamente",
      });
      return;
    }

    if (!tieneMedidasLejos && tieneMedidasCerca) {
      const nuevoLente = crearNuevoLente("Cerca");
      setLentesAdicionales([...lentesAdicionales, nuevoLente]);
      mostrarLente(nuevoLente.id);
      toast({
        title: "Lente agregado",
        description: "Lente de Cerca agregado correctamente",
      });
      return;
    }

    setNuevoLenteTipo("Lejos");
    setShowTipoLenteDialog(true);
  };

  const handleConfirmAddLente = () => {
    if (nuevoLenteTipo === "Lejos" || nuevoLenteTipo === "Bifocal" || nuevoLenteTipo === "Multifocal") {
      if (!tieneMedidasLejos) {
        toast({
          title: "Error",
          description: "No hay medidas de Lejos disponibles",
          variant: "destructive",
        });
        return;
      }
    }
    if (nuevoLenteTipo === "Cerca") {
      if (!tieneMedidasCerca) {
        toast({
          title: "Error",
          description: "No hay medidas de Cerca disponibles",
          variant: "destructive",
        });
        return;
      }
    }

    if (!isTipoDisponible(nuevoLenteTipo)) {
      toast({
        title: "Error",
        description: `${nuevoLenteTipo} requiere medidas de lejos y de cerca`,
        variant: "destructive",
      });
      return;
    }

    const nuevoLente = crearNuevoLente(nuevoLenteTipo);
    setLentesAdicionales([...lentesAdicionales, nuevoLente]);
      mostrarLente(nuevoLente.id);
    setShowTipoLenteDialog(false);

    toast({
      title: "Lente agregado",
      description: `Lente de ${nuevoLenteTipo} agregado correctamente`,
    });
  };

  const handleUpdateLenteAdicional = (id: string, field: keyof LenteAdicional, value: string) => {
    setLentesAdicionales(prev =>
      prev.map(lente =>
        lente.id === id ? { ...lente, [field]: value } : lente
      )
    );
  };

  const handleSoloMontura = (id: string, activo: boolean) => {
    if (activo) {
      // El orgánico queda bloqueado: se quita el que estuviera elegido y su precio.
      const key = `adicional-${id}`;
      setOrganicSearch((prev) => ({ ...prev, [key]: "" }));
      setOrganicResults((prev) => { const n = { ...prev }; delete n[key]; return n; });
    }
    setLentesAdicionales((prev) =>
      prev.map((lente) => {
        if (lente.id !== id) return lente;
        if (!activo) return { ...lente, soloMontura: false };
        return {
          ...lente,
          soloMontura: true,
          materialId: "",
          materialNombre: "",
          precioMaterial: 0,
          gradoCalculado: undefined,
          rangoSeleccionado: null,
          precioTotal: lente.precioMontura || 0,
        };
      })
    );
  };

  const handleUpdateLenteAccesorios = (
    id: string,
    accesorio: keyof AccesoriosLente,
    value: boolean | string
  ) => {
    setLentesAdicionales(prev =>
      prev.map(lente => {
        if (lente.id === id) {
          const updatedAccesorios = { ...lente.accesorios, [accesorio]: value };
          if (accesorio === "franela" && value === false) {
            updatedAccesorios.franelaId = "";
            updatedAccesorios.franelaNombre = "";
          }
          if (accesorio === "estuche" && value === false) {
            updatedAccesorios.estucheId = "";
            updatedAccesorios.estucheNombre = "";
          }
          return { ...lente, accesorios: updatedAccesorios };
        }
        return lente;
      })
    );
  };

  const handleRemoveLente = (id: string) => {
    setLentesAdicionales(prev => prev.filter(lente => lente.id !== id));
  };

  const getLenteLabel = (tipo: TipoLente, index: number): string => {
    return `Lente ${index + 1} · ${getTipoLenteLabel(tipo)}`;
  };

  const renderLenteFields = (lente: LenteAdicional) => {
    const organicKey = `adicional-${lente.id}`;
    const frameKey = `frame-adicional-${lente.id}`;
    const franelaKey = `franela-adicional-${lente.id}`;
    const estucheKey = `estuche-adicional-${lente.id}`;

    const tipoOrganico = getTipoOrganico(lente.tipo);
    const grado = calcularGradoParaLente(lente.tipo);

    return (
      <div className="space-y-3 relative">
        <div className="bg-primary/5 rounded-lg p-3 border border-primary/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">Grado calculado:</span>
            </div>
            <Badge variant="secondary" className="font-mono">
              {grado.toFixed(2)}
            </Badge>
          </div>
          {lente.rangoSeleccionado && (
            <div className="text-xs text-muted-foreground mt-1">
              Rango: {lente.rangoSeleccionado.inicio} - {lente.rangoSeleccionado.fin}
              (Bs. {lente.rangoSeleccionado.precio_venta})
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label className="text-sm flex items-center gap-1">
            Material del Orgánico ({tipoOrganico})
            {!lente.soloMontura && <span className="text-destructive text-xs">*</span>}
          </Label>
          <div className="relative">
            <Input
              className="h-11"
              placeholder={lente.soloMontura ? "Bloqueado: el cliente ya tiene sus orgánicos" : `Escribe el nombre del orgánico (${tipoOrganico})`}
              disabled={lente.soloMontura}
              value={lente.soloMontura ? "" : organicSearch[organicKey] || ""}
              onChange={(e) => handleOrganicSearch(organicKey, e.target.value, lente.tipo)}
              onFocus={(e) => handleOrganicSearch(organicKey, e.target.value, lente.tipo)}
              onBlur={() => cerrarLista(organicKey)}
            />
            {!lente.soloMontura && organicResults[organicKey] && organicResults[organicKey].length > 0 && (
              <ListaResultados cantidad={organicResults[organicKey].length}>
                {organicResults[organicKey].map((org) => {
                  const rangoMostrado = org.rangos[0];
                  return (
                    <button
                      key={org.id_organico}
                      onClick={() => selectOrganic(organicKey, org)}
                      className="w-full text-left p-3 hover:bg-muted/50 transition-colors flex justify-between items-center border-b last:border-b-0"
                    >
                      <div>
                        <p className="text-sm font-medium">{org.nombre_organico}</p>
                        <p className="text-xs text-muted-foreground">
                          Tipo: {org.tipo} | Grado: {grado.toFixed(2)} →
                          Rango: {rangoMostrado?.inicio} - {rangoMostrado?.fin}
                          (Bs. {rangoMostrado?.precio_venta})
                        </p>
                      </div>
                      <span className="text-primary font-semibold">
                        Bs. {rangoMostrado?.precio_venta || 0}
                      </span>
                    </button>
                  );
                })}
              </ListaResultados>
            )}
            {!lente.soloMontura && organicSearch[organicKey] && organicResults[organicKey] && organicResults[organicKey].length === 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                No hay orgánicos {tipoOrganico} que cubran el grado {grado.toFixed(2)}. Agrégalo o amplía un rango en Orgánicos.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-sm flex items-center gap-1">
            Buscar Montura
            {lente.soloMontura
              ? <span className="text-destructive text-xs">*</span>
              : <span className="text-muted-foreground text-xs">(opcional)</span>}
          </Label>
          <div className="relative">
            <Input
              className="h-11"
              placeholder="Escribe el código o nombre de la montura"
              value={materialSearch[frameKey] || ""}
              onChange={(e) => handleMaterialSearch(frameKey, e.target.value, "Montura")}
              onFocus={(e) => handleMaterialSearch(frameKey, e.target.value, "Montura")}
              onBlur={() => cerrarLista(frameKey)}
            />
            {materialResults[frameKey] && materialResults[frameKey].length > 0 && (
              <ListaResultados cantidad={materialResults[frameKey].length}>
                {materialResults[frameKey].map((m) => {
                  const seleccionable = puedeSeleccionarMaterial(m);
                  return (
                    <button
                      key={m.id}
                      onClick={() => selectMaterial(frameKey, m)}
                      disabled={!seleccionable}
                      className={`w-full text-left p-3 transition-colors flex justify-between items-center border-b last:border-b-0 ${
                        seleccionable
                          ? "hover:bg-muted/50 cursor-pointer"
                          : "opacity-50 cursor-not-allowed bg-muted/20"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium">{m.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          {m.categoria} · {getStockLabel(m)}
                        </p>
                      </div>
                      <span className="text-primary font-semibold">
                        Bs. {m.precioVenta}
                      </span>
                    </button>
                  );
                })}
              </ListaResultados>
            )}
          </div>
        </div>

        {lente.precioTotal !== undefined && lente.precioTotal > 0 && (
          <div className="text-right">
            <span className="text-sm font-semibold text-primary">
              Total: Bs. {lente.precioTotal.toFixed(2)}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    seccion === "directa" ? (
    <Card className="border shadow-sm">
      <button
        type="button"
        className={`w-full py-3 px-4 flex items-center justify-between text-left bg-gradient-to-r from-primary/5 to-transparent rounded-t-lg ${directaVisible ? "border-b" : "rounded-b-lg"}`}
        onClick={() => { if (productosAdicionales.length === 0) setDirectaAbierta(!directaAbierta); }}
      >
        <span className="text-sm font-medium flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-primary" />
          Venta directa
          {productosAdicionales.length > 0 && (
            <Badge variant="secondary" className="text-xs">{productosAdicionales.length}</Badge>
          )}
        </span>
        {productosAdicionales.length === 0 && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
            {directaVisible ? "Cerrar" : "Agregar productos"}
            <ChevronDown className={`w-4 h-4 transition-transform ${directaVisible ? "rotate-180" : ""}`} />
          </span>
        )}
      </button>
      {directaVisible && (
      <CardContent className="p-4 space-y-3">
          {productosAdicionales.map((producto) => {
            const cantidad = producto.cantidad || 1;
            const cambiar = (n: number) =>
              setProductosAdicionales(prev =>
                n <= 0
                  ? prev.filter(p => p.id !== producto.id)
                  : prev.map(p => (p.id === producto.id ? { ...p, cantidad: n } : p))
              );
            return (
              <div key={producto.id} className="flex items-center gap-2 py-1.5 border-b last:border-b-0">
                <p className="text-sm flex-1 min-w-0 truncate">{producto.nombre}</p>
                <div className="flex items-center">
                  <Button variant="outline" size="icon" className="h-7 w-7" aria-label="Quitar uno" onClick={() => cambiar(cantidad - 1)}>−</Button>
                  <span className="w-8 text-center text-sm tabular-nums">{cantidad}</span>
                  <Button variant="outline" size="icon" className="h-7 w-7" aria-label="Agregar uno" onClick={() => cambiar(cantidad + 1)}>+</Button>
                </div>
                <span className="w-20 text-right text-sm font-semibold tabular-nums">{(producto.precio * cantidad).toFixed(2)}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" aria-label="Quitar producto" onClick={() => cambiar(0)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })}

          <div>
            {/* La lupa va solo junto al campo (antes quedaba encima de la lista). */}
            <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              className="pl-9"
              placeholder="Escribe el nombre o código del producto"
              value={productSearch}
              onChange={(e) => handleProductSearch(e.target.value)}
              onFocus={(e) => void handleProductSearch(e.target.value)}
              autoFocus={directaAbierta && productosAdicionales.length === 0}
              onBlur={() => setTimeout(() => setFilteredProducts([]), 200)}
            />
            </div>
            {filteredProducts.length > 0 && (
              <div className="mt-1 w-full max-h-60 overflow-auto rounded-lg border border-border bg-background shadow-sm">
                {filteredProducts.map((p) => {
                  const seleccionable = puedeSeleccionarMaterial(p);
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleAddProducto(p)}
                      disabled={!seleccionable}
                      className={`w-full text-left px-3 py-2 transition-colors flex justify-between items-center border-b last:border-b-0 ${
                        seleccionable ? "hover:bg-muted/50 cursor-pointer" : "opacity-50 cursor-not-allowed bg-muted/20"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium">{p.nombre}</p>
                        <p className="text-xs text-muted-foreground">{p.tipo} · {getStockLabel(p)}</p>
                      </div>
                      <span className="text-primary font-semibold">Bs. {p.precio}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {lentesAdicionales.length === 0 && productosAdicionales.length > 0 && setObservacion && (
            <Input
              placeholder="Observación (opcional), ej: solo arreglo"
              value={observacion || ""}
              maxLength={200}
              onChange={(e) => setObservacion(e.target.value)}
            />
          )}
      </CardContent>
      )}
    </Card>
    ) : (
    <div className="space-y-3">
          {lentesAdicionales.map((lente, index) => (
            <div key={lente.id} data-lente={lente.id} className="border-2 border-primary/20 rounded-lg p-4 bg-primary/5">
              <div className="flex justify-between items-center gap-2 mb-3">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <h4 className="font-medium">{getLenteLabel(lente.tipo, index)}</h4>
                  {intermedio && lente.tipo === "Multifocal" && (
                    <Badge variant="secondary" className="text-[10px]">Incluye intermedio</Badge>
                  )}
                  {faltaEnLente(lente) && (
                    <Badge variant="destructive" className="text-[10px]">
                      * {faltaEnLente(lente) === "Montura" ? "Montura requerida" : "Material requerido"}
                    </Badge>
                  )}
                  <label className="ml-auto flex items-center gap-2 text-xs font-medium cursor-pointer whitespace-nowrap">
                    <Switch
                      checked={!!lente.soloMontura}
                      onCheckedChange={(v) => handleSoloMontura(lente.id, v)}
                      aria-label="Solo montura"
                    />
                    Solo montura
                  </label>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive"
                  onClick={() => handleRemoveLente(lente.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
              {renderLenteFields(lente)}
            </div>
          ))}

          <Button
            variant="outline"
            className="w-full gap-2 border-dashed lg:hidden"
            onClick={handleAgregarLente}
            disabled={!tieneMedidasLejos && !tieneMedidasCerca}
          >
            <Plus className="w-4 h-4" />
            Agregar Lente
          </Button>

          {!tieneMedidasLejos && !tieneMedidasCerca && (
            <p className="text-xs text-muted-foreground text-center lg:hidden">
              * Ingrese medidas oftálmicas para poder agregar lentes
            </p>
          )}

      <Dialog open={showTipoLenteDialog} onOpenChange={setShowTipoLenteDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Seleccionar tipo de lente</DialogTitle>
            <DialogDescription>
              Elija el tipo de lente que desea agregar
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <RadioGroup
              value={nuevoLenteTipo}
              onValueChange={(v) => setNuevoLenteTipo(v as TipoLente)}
              className="space-y-2"
            >
              {tiposLente.map((tipo) => {
                const disponible = isTipoDisponible(tipo);
                return (
                  <div key={tipo} className="flex items-center space-x-2">
                    <RadioGroupItem
                      value={tipo}
                      id={`tipo-${tipo}`}
                      disabled={!disponible}
                    />
                    <Label
                      htmlFor={`tipo-${tipo}`}
                      className={`${!disponible ? 'text-muted-foreground' : ''}`}
                    >
                      {tipo}
                      {!disponible && (
                        <span className="text-xs text-muted-foreground ml-2">
                          (sin medidas)
                        </span>
                      )}
                    </Label>
                  </div>
                );
              })}
            </RadioGroup>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTipoLenteDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmAddLente}
              disabled={!isTipoDisponible(nuevoLenteTipo)}
            >
              Agregar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    )
  );
};

export default SalesProducts;