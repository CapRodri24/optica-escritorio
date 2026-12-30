// Corrige una medida ya guardada del cliente, con el mismo editor de Nueva venta.
// La medida conserva su fecha: es una corrección, no un control nuevo.
import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MedidasOftalmicas } from "@/components/MedidasOftalmicas";
import { saveClientMeasurements } from "@/api/MedidorApi";
import type { MedidaGuardada } from "@/api/ClientesApi";
import type { EyeMeasurement } from "@/api/NuevaVentaApi";

const ojo = (o?: Partial<EyeMeasurement>): EyeMeasurement => ({
  esfera: o?.esfera || "", cilindro: o?.cilindro || "", eje: o?.eje || "", av: "",
});
const tieneDato = (o: EyeMeasurement) => !!(o.esfera || o.cilindro || o.eje);
const incompleto = (v: string) => v === "+" || v === "-";

export function EditarMedida({ clientId, medida, onCancelar, onGuardada }: {
  clientId: string;
  medida: MedidaGuardada;
  onCancelar: () => void;
  onGuardada: () => void | Promise<void>;
}) {
  const [lejosDerecho, setLejosDerecho] = useState(ojo(medida.lejosDerecho));
  const [lejosIzquierdo, setLejosIzquierdo] = useState(ojo(medida.lejosIzquierdo));
  const [cercaDerecho, setCercaDerecho] = useState(ojo(medida.cercaDerecho));
  const [cercaIzquierdo, setCercaIzquierdo] = useState(ojo(medida.cercaIzquierdo));
  const [dip, setDip] = useState(medida.dip || "");
  const [add, setAdd] = useState(medida.add || "");
  const [nota, setNota] = useState(medida.nota || "");
  const [ventanaMovil, setVentanaMovil] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const hayLejos = tieneDato(lejosDerecho) || tieneDato(lejosIzquierdo);
  const hayAdd = parseFloat(add) > 0;

  const guardar = async () => {
    if (guardando) return;
    if (!hayLejos) { setError("Escribe al menos las medidas de lejos"); return; }
    if ([lejosDerecho, lejosIzquierdo].some((o) => incompleto(o.esfera) || incompleto(o.cilindro))) {
      setError("Hay una medida sin completar");
      return;
    }
    setGuardando(true);
    setError("");
    try {
      await saveClientMeasurements({
        clientId,
        medidaId: medida.id,
        lejosDerecho,
        lejosIzquierdo,
        // Sin ADD no hay medida de cerca.
        cercaDerecho: hayAdd ? cercaDerecho : ojo(),
        cercaIzquierdo: hayAdd ? cercaIzquierdo : ojo(),
        dip,
        add: hayAdd ? add : "",
        nota,
        conservarFecha: true,
      });
      await onGuardada();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la medida");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4">
      <MedidasOftalmicas
        lejosDerecho={lejosDerecho}
        setLejosDerecho={setLejosDerecho}
        lejosIzquierdo={lejosIzquierdo}
        setLejosIzquierdo={setLejosIzquierdo}
        cercaDerecho={cercaDerecho}
        setCercaDerecho={setCercaDerecho}
        cercaIzquierdo={cercaIzquierdo}
        setCercaIzquierdo={setCercaIzquierdo}
        dip={dip}
        setDip={setDip}
        add={add}
        setAdd={setAdd}
        tieneMedidasLejos={hayLejos}
        tieneMedidasCerca={hayAdd && hayLejos}
        showMeasurementsModal={ventanaMovil}
        setShowMeasurementsModal={setVentanaMovil}
        nota={nota}
        setNota={setNota}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onCancelar} disabled={guardando}>Cancelar</Button>
        <Button className="flex-1 gap-2" onClick={() => void guardar()} disabled={guardando}>
          {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {guardando ? "Guardando..." : "Guardar cambios"}
        </Button>
      </div>
    </div>
  );
}
