// src/pages/OrganicoFormulario.tsx
import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, X, Store, Lightbulb, ChevronDown } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { useAuth } from "@/context/AuthContext";
import OrganicoRangos from "./OrganicoRangos";
import QuadrantMatrix from "./QuadrantMatrix";

interface RangeEntry {
  id: string;
  esferaInicio: number;
  esferaFin: number;
  cilindroInicio: number;
  cilindroFin: number;
  precioCompra: number;
  precioVenta: number;
}

interface Organico {
  id: string;
  nombre: string;
  tipo: 'Monofocal' | 'Bifocal' | 'Multifocal';
  rangos: RangeEntry[];
}

interface Tienda {
  id: string;
  nombre: string;
}

interface OrganicoFormularioProps {
  organicoInicial?: Organico | null;
  onGuardar: (organico: Organico) => void;
  onCancelar: () => void;
  showToast: (message: string, type: "success" | "error" | "cancel") => void;
  tiendasDisponibles: Tienda[];
  tiendasUsuario: Tienda[];
}

const OrganicoFormulario = ({ 
  organicoInicial, 
  onGuardar, 
  onCancelar,
  showToast,
  tiendasDisponibles,
  tiendasUsuario
}: OrganicoFormularioProps) => {
  const { selectedTienda } = useStore();
  const { user } = useAuth();
  
  const [nombre, setNombre] = useState("");
  // Sin tipo por defecto: hay que elegirlo.
  const [tipo, setTipo] = useState<'Monofocal' | 'Bifocal' | 'Multifocal' | ''>('');
  const [rangos, setRangos] = useState<RangeEntry[]>([]);
  const [isMobile, setIsMobile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [previewRango, setPreviewRango] = useState<RangeEntry | null>(null);
  const [esferaInicioPreview, setEsferaInicioPreview] = useState("");
  const [esferaFinPreview, setEsferaFinPreview] = useState("");
  const [cilindroInicioPreview, setCilindroInicioPreview] = useState("");
  const [cilindroFinPreview, setCilindroFinPreview] = useState("");

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (organicoInicial) {
      setNombre(organicoInicial.nombre);
      setTipo(organicoInicial.tipo || '');
      setRangos(organicoInicial.rangos);
    }
  }, [organicoInicial]);

  useEffect(() => {
    const eI = esferaInicioPreview ? Number(esferaInicioPreview) : NaN;
    const eF = esferaFinPreview ? Number(esferaFinPreview) : NaN;
    const cI = cilindroInicioPreview ? Number(cilindroInicioPreview) : NaN;
    const cF = cilindroFinPreview ? Number(cilindroFinPreview) : NaN;

    if (!isNaN(eI) && !isNaN(eF) && !isNaN(cI) && !isNaN(cF)) {
      if (eI >= 0 && eI <= 15 && eF >= 0 && eF <= 15 && eI < eF &&
          cI >= 0 && cI <= 15 && cF >= 0 && cF <= 15 && cI < cF) {
        setPreviewRango({
          id: "preview",
          esferaInicio: eI,
          esferaFin: eF,
          cilindroInicio: -cI,
          cilindroFin: -cF,
          precioCompra: 0,
          precioVenta: 0,
        });
      } else {
        setPreviewRango(null);
      }
    } else {
      setPreviewRango(null);
    }
  }, [esferaInicioPreview, esferaFinPreview, cilindroInicioPreview, cilindroFinPreview]);

  const handleAgregarRango = (rango: RangeEntry) => {
    setRangos(prev => [...prev, rango]);
    
    setEsferaInicioPreview("");
    setEsferaFinPreview("");
    setCilindroInicioPreview("");
    setCilindroFinPreview("");
    setPreviewRango(null);
  };

  const handleEliminarRango = (id: string) => {
    setRangos(prev => prev.filter(r => r.id !== id));
  };

  const handleActualizarRango = (rango: RangeEntry) => {
    setRangos(prev => prev.map(r => r.id === rango.id ? rango : r));
  };

  const handleGuardar = () => {
    if (!nombre.trim()) {
      showToast("Ingrese un nombre para el orgánico", "error");
      return;
    }
    if (!tipo) {
      showToast("Seleccione un tipo para el orgánico", "error");
      return;
    }
    if (rangos.length === 0) {
      showToast("Agregue al menos un rango", "error");
      return;
    }

    setIsSaving(true);

    try {
      const organico: Organico = {
        id: organicoInicial?.id || crypto.randomUUID(),
        nombre: nombre.trim(),
        tipo: tipo as 'Monofocal' | 'Bifocal' | 'Multifocal',
        rangos: rangos.map(r => ({ ...r })),
      };

      onGuardar(organico);
    } catch (error) {
      showToast("Error al guardar el orgánico", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const mostrarTiendas = tiendasUsuario.length > 0 ? tiendasUsuario : tiendasDisponibles;

  return (
    <Card className="p-3 sm:p-6">
      <div className="space-y-4">
        <details className="group text-sm">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <Lightbulb className="h-3.5 w-3.5" />
            ¿Cómo registrar un orgánico?
            <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <ol className="mt-2 rounded-md border bg-muted/30 p-3 pl-7 list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
            <li><b>Nombre</b>: como lo buscarás al vender. Ej: CR-39 BLUE BLOCKER.</li>
            <li><b>Tipo</b>: <b>Monofocal</b> (lejos o cerca), <b>Bifocal</b> o <b>Multifocal</b>. Al vender solo aparecen los del tipo de lente elegido.</li>
            <li><b>Rangos</b>: desde qué grado hasta qué grado y su precio. El cilindro se copia solo. Ej: 0.00 a 2.00 → Bs 150; 2.25 a 4.00 → Bs 200.</li>
            <li>Los rangos no se repiten: si ya existe 0.00 a 2.00, el siguiente empieza en 2.25 (se corrige solo).</li>
            <li>El cuadro de la derecha muestra qué grados ya tienen precio.</li>
          </ol>
        </details>
        {/* Layout: Izquierda (Nombre + Tipo + Tiendas + Rangos) | Derecha (Matriz) */}
        {isMobile ? (
          // Versión móvil: todo en columna
          <>
            <div>
              <Label className="text-xs font-semibold">
                Nombre del Orgánico <span className="text-destructive font-bold">*</span>
              </Label>
              <Input
                className="mt-1"
                placeholder="Ej: CR-39 Estándar"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                disabled={isSaving}
              />
            </div>

            <div>
              <Label className="text-xs font-semibold">
                Tipo de Orgánico <span className="text-destructive font-bold">*</span>
              </Label>
              <Select
                value={tipo}
                onValueChange={(value: 'Monofocal' | 'Bifocal' | 'Multifocal') => setTipo(value)}
                disabled={isSaving}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Seleccionar tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Monofocal">Monofocal</SelectItem>
                  <SelectItem value="Bifocal">Bifocal</SelectItem>
                  <SelectItem value="Multifocal">Multifocal</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold">Tiendas disponibles:</Label>
              <div className="flex flex-wrap gap-2 mt-1">
                {mostrarTiendas.length > 0 ? (
                  mostrarTiendas.map(t => (
                    <span key={t.id} className="inline-flex items-center gap-1 bg-muted/30 px-2 py-1 rounded text-xs">
                      <Store className="w-3 h-3 text-muted-foreground" />
                      {t.nombre}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">No hay tiendas disponibles</span>
                )}
              </div>
            </div>

            <OrganicoRangos
              rangos={rangos}
              onAgregarRango={handleAgregarRango}
              onEliminarRango={handleEliminarRango}
              onActualizarRango={handleActualizarRango}
              showToast={showToast}
              tiendasSeleccionadas={[]}
              tiendasDisponibles={tiendasDisponibles}
              onPreviewChange={(esferaInicio, esferaFin, cilindroInicio, cilindroFin) => {
                setEsferaInicioPreview(esferaInicio);
                setEsferaFinPreview(esferaFin);
                setCilindroInicioPreview(cilindroInicio);
                setCilindroFinPreview(cilindroFin);
              }}
              disabled={isSaving}
            />

            <div className="flex flex-col items-center">
              <QuadrantMatrix rangos={rangos} previewRange={previewRango || undefined} />
            </div>
          </>
        ) : (
          // Versión desktop: Izquierda (Nombre + Tipo + Tiendas + Rangos) | Derecha (Matriz)
          <div className="grid grid-cols-3 gap-6">
            {/* Columna Izquierda: ocupa 1/3 */}
            <div className="space-y-4 col-span-1">
              <div>
                <Label className="text-xs font-semibold">
                  Nombre del Orgánico <span className="text-destructive font-bold">*</span>
                </Label>
                <Input
                  className="mt-1"
                  placeholder="Ej: CR-39 Estándar"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">
                  Tipo de Orgánico <span className="text-destructive font-bold">*</span>
                </Label>
                <Select
                  value={tipo}
                  onValueChange={(value: 'Monofocal' | 'Bifocal' | 'Multifocal') => setTipo(value)}
                  disabled={isSaving}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Seleccionar tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Monofocal">Monofocal</SelectItem>
                    <SelectItem value="Bifocal">Bifocal</SelectItem>
                    <SelectItem value="Multifocal">Multifocal</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold">Tiendas disponibles:</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {mostrarTiendas.length > 0 ? (
                    mostrarTiendas.map(t => (
                      <span key={t.id} className="inline-flex items-center gap-1 bg-muted/30 px-2 py-1 rounded text-xs">
                        <Store className="w-3 h-3 text-muted-foreground" />
                        {t.nombre}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">No hay tiendas disponibles</span>
                  )}
                </div>
              </div>

              {/* OrganicoRangos - debajo de Tiendas en la columna izquierda */}
              <OrganicoRangos
                rangos={rangos}
                onAgregarRango={handleAgregarRango}
                onEliminarRango={handleEliminarRango}
                onActualizarRango={handleActualizarRango}
                showToast={showToast}
                tiendasSeleccionadas={[]}
                tiendasDisponibles={tiendasDisponibles}
                onPreviewChange={(esferaInicio, esferaFin, cilindroInicio, cilindroFin) => {
                  setEsferaInicioPreview(esferaInicio);
                  setEsferaFinPreview(esferaFin);
                  setCilindroInicioPreview(cilindroInicio);
                  setCilindroFinPreview(cilindroFin);
                }}
                disabled={isSaving}
              />
            </div>

            {/* Columna Derecha: Matriz - ocupa 2/3 */}
            <div className="col-span-2">
              <div className="flex flex-col items-center">
                <QuadrantMatrix rangos={rangos} previewRange={previewRango || undefined} />
              </div>
            </div>
          </div>
        )}

        {/* Botones */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Button 
            onClick={handleGuardar} 
            className="w-full sm:w-auto"
            disabled={isSaving || rangos.length === 0 || !nombre.trim() || !tipo}
          >
            {isSaving ? (
              <>
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-solid border-current border-r-transparent mr-2"></span>
                Guardando...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-1" />
                {organicoInicial ? "Actualizar Orgánico" : "Guardar Orgánico"}
              </>
            )}
          </Button>
          <Button 
            variant="outline" 
            onClick={onCancelar} 
            className="w-full sm:w-auto"
            disabled={isSaving}
          >
            <X className="w-4 h-4 mr-1" /> Cancelar
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default OrganicoFormulario;