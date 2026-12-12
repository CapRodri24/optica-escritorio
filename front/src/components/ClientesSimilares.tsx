// Antes de crear un cliente, avisa si ya hay alguien parecido (nombre, carnet o celular)
// y deja elegir: usar el existente, reemplazar sus datos o crear uno nuevo.
import { useCallback, useRef, useState } from "react";
import { AlertTriangle, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  createClient,
  findSimilarClients,
  updateClient,
  type Client,
  type ClienteSimilar,
  type MotivoSimilar,
} from "@/api/ClientesApi";

export type DatosClienteNuevo = {
  nombre: string;
  apellidos: string;
  carnet: string;
  celular: string;
  fecha_nacimiento: string | null;
  tipoClienteId: number | string | null;
  zonaClienteId: number | string | null;
};

export type ResultadoCliente = { cliente: Client; accion: "creado" | "existente" | "actualizado" };

type Decision = { accion: "crear" } | { accion: "cancelar" } | { accion: "usar" | "reemplazar"; cliente: ClienteSimilar };

const MOTIVO: Record<MotivoSimilar, string> = {
  nombre: "Nombre parecido",
  carnet: "Carnet parecido",
  "carnet igual": "Mismo carnet",
  celular: "Celular parecido",
  "celular igual": "Mismo celular",
};

export const mensajeCliente = ({ cliente, accion }: ResultadoCliente) => {
  const nombre = `${cliente.nombre} ${cliente.apellidos}`;
  return accion === "creado" ? `Cliente creado: ${nombre}` : accion === "actualizado" ? `Datos reemplazados: ${nombre}` : `Se usará el cliente existente: ${nombre}`;
};

/** Agrega o reemplaza el cliente en una lista. */
export const ponerCliente = (lista: Client[], c: Client) =>
  lista.some((x) => x.id === c.id) ? lista.map((x) => (x.id === c.id ? c : x)) : [...lista, c];

export function useCrearClienteSinDuplicados() {
  const [estado, setEstado] = useState<{ nuevo: DatosClienteNuevo; lista: ClienteSimilar[] } | null>(null);
  const resolver = useRef<((d: Decision) => void) | null>(null);

  const decidir = useCallback((d: Decision) => {
    resolver.current?.(d);
    resolver.current = null;
    setEstado(null);
  }, []);

  /** Devuelve null si el usuario canceló. */
  const guardar = useCallback(async (nuevo: DatosClienteNuevo): Promise<ResultadoCliente | null> => {
    let lista: ClienteSimilar[] = [];
    try {
      lista = await findSimilarClients(nuevo);
    } catch (e) {
      // Si la revisión falla no se bloquea el registro; el carnet repetido igual lo rechaza el servidor.
      console.error("No se pudo revisar clientes parecidos:", e);
    }
    if (lista.length) {
      const d = await new Promise<Decision>((r) => {
        resolver.current = r;
        setEstado({ nuevo, lista });
      });
      if (d.accion === "cancelar") return null;
      if (d.accion === "usar") return { cliente: d.cliente, accion: "existente" };
      if (d.accion === "reemplazar") return { cliente: await updateClient(d.cliente.id, nuevo as Partial<Client>), accion: "actualizado" };
    }
    return { cliente: await createClient(nuevo as unknown as Omit<Client, "id" | "createdAt">), accion: "creado" };
  }, []);

  const n = estado?.nuevo;
  const dialogo = (
    <Dialog open={!!estado} onOpenChange={(abierto) => !abierto && decidir({ accion: "cancelar" })}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            {estado?.lista.length === 1 ? "Hay un cliente parecido" : `Hay ${estado?.lista.length} clientes parecidos`}
          </DialogTitle>
          <DialogDescription>
            Revisa si la persona que vas a registrar ya existe, para no duplicarla.
          </DialogDescription>
        </DialogHeader>

        {n && (
          <div className="rounded-md border border-dashed p-3 text-sm">
            <p className="font-medium">Vas a registrar</p>
            <p>{n.nombre} {n.apellidos}</p>
            <p className="text-muted-foreground">CI {n.carnet} · {n.celular}</p>
          </div>
        )}

        <div className="space-y-3">
          {estado?.lista.map((c) => {
            const cambia = (a: string, b: string) => (a || "").trim().toLowerCase() !== (b || "").trim().toLowerCase();
            const filas: [string, string, string][] = n
              ? [
                  ["Nombre", `${c.nombre} ${c.apellidos}`, `${n.nombre} ${n.apellidos}`],
                  ["Carnet", c.carnet, n.carnet],
                  ["Celular", c.celular, n.celular],
                ]
              : [];
            return (
              <div key={c.id} className="rounded-md border p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{c.nombre} {c.apellidos}</span>
                  {c.motivos.map((m) => (
                    <Badge key={m} variant="secondary" className="bg-amber-100 text-amber-900 hover:bg-amber-100">{MOTIVO[m] ?? m}</Badge>
                  ))}
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="font-normal pr-2"></th>
                      <th className="font-normal pr-2">Registrado</th>
                      <th className="font-normal">Nuevo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map(([k, a, b]) => (
                      <tr key={k}>
                        <td className="pr-2 text-muted-foreground">{k}</td>
                        <td className="pr-2">{a || "—"}</td>
                        <td className={cambia(a, b) ? "font-medium text-amber-700" : ""}>{b || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button size="sm" onClick={() => decidir({ accion: "usar", cliente: c })}>Es esta persona</Button>
                  <Button size="sm" variant="outline" onClick={() => decidir({ accion: "reemplazar", cliente: c })}>
                    Reemplazar con los datos nuevos
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-md border-2 border-amber-400 bg-amber-50 p-3 dark:bg-amber-950/30">
          <p className="text-sm mb-2">¿Ninguno es la persona que estás registrando?</p>
          <Button className="w-full h-11 bg-amber-600 text-white hover:bg-amber-700 font-semibold" onClick={() => decidir({ accion: "crear" })}>
            <UserPlus className="h-4 w-4 mr-2" />
            Es otra persona, crear nueva
          </Button>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => decidir({ accion: "cancelar" })}>Volver al formulario</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return { guardar, dialogo };
}
