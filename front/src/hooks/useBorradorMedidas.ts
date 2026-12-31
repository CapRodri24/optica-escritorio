// Guarda solo, en este navegador, las medidas que se están escribiendo a un cliente.
// Si se sale sin guardar, al volver a elegir al cliente se recuperan. El historial del
// cliente no se toca hasta guardar la medida o registrar la venta.
import { useCallback, useEffect, useRef } from "react";
import { formatOpticalValue, type MedidaGuardada } from "@/api/ClientesApi";
import { esSoloCerca, type MedidasOjos, type OjoMedida } from "@/lib/medidas";

export interface MedidasEnCurso extends MedidasOjos {
  dip: string;
  add: string;
  nota: string;
  soloCerca: boolean;
  /** Medida anterior que se está editando (cargada del historial). */
  medidaId: string | null;
}

const CLAVE = "medidas_borrador_";
const DURA_MS = 7 * 24 * 60 * 60 * 1000;

const ojo = (o?: Partial<OjoMedida> | null): OjoMedida => ({
  esfera: o?.esfera || "", cilindro: o?.cilindro || "", eje: o?.eje || "", av: o?.av || "",
});

export const medidasDesde = (m: MedidaGuardada | null): MedidasEnCurso => ({
  lejosDerecho: ojo(m?.lejosDerecho), lejosIzquierdo: ojo(m?.lejosIzquierdo),
  cercaDerecho: ojo(m?.cercaDerecho), cercaIzquierdo: ojo(m?.cercaIzquierdo),
  dip: m?.dip || "", add: m?.add || "", nota: m?.nota || "",
  soloCerca: esSoloCerca(m), medidaId: null,
});

/** Solo lo que escribe la persona: con ADD, cerca se calcula y no cuenta como cambio. */
const huella = (m: MedidasEnCurso) =>
  JSON.stringify([
    m.soloCerca ? [ojo(m.cercaDerecho), ojo(m.cercaIzquierdo)] : [ojo(m.lejosDerecho), ojo(m.lejosIzquierdo)],
    m.soloCerca, m.soloCerca ? "" : m.add, m.dip, m.nota, m.medidaId,
  ]);

/** Si se salió a media escritura (p. ej. "025"), se deja con su formato. */
const conFormato = (m: MedidasEnCurso): MedidasEnCurso => {
  const f = (o: OjoMedida): OjoMedida => ({
    ...ojo(o), esfera: formatOpticalValue(ojo(o).esfera, "esfera"), cilindro: formatOpticalValue(ojo(o).cilindro, "cilindro"),
  });
  return {
    ...m, lejosDerecho: f(m.lejosDerecho), lejosIzquierdo: f(m.lejosIzquierdo),
    cercaDerecho: f(m.cercaDerecho), cercaIzquierdo: f(m.cercaIzquierdo), add: formatOpticalValue(m.add || "", "esfera"),
  };
};

const quitar = (clientId: string) => {
  try { localStorage.removeItem(CLAVE + clientId); } catch { /* sin almacenamiento */ }
};

const leer = (clientId: string, base: string): MedidasEnCurso | null => {
  try {
    const b = JSON.parse(localStorage.getItem(CLAVE + clientId) || "null");
    if (!b) return null;
    // Vencido, o el cliente ya tiene otra medida guardada después: manda la guardada.
    if (Date.now() - b.en > DURA_MS || b.base !== base) { quitar(clientId); return null; }
    return conFormato(b.medidas);
  } catch { quitar(clientId); return null; }
};

export const useBorradorMedidas = (
  clientId: string | null,
  actuales: MedidasEnCurso,
  aplicar: (m: MedidasEnCurso) => void
) => {
  const base = useRef<{ id: string; huella: string } | null>(null);
  const aplicarRef = useRef(aplicar);
  aplicarRef.current = aplicar;

  const ahora = huella(actuales);
  useEffect(() => {
    if (!clientId) { base.current = null; return; }
    if (base.current?.id !== clientId) return; // sus medidas todavía no se cargaron
    if (ahora === base.current.huella) { quitar(clientId); return; }
    try {
      localStorage.setItem(CLAVE + clientId, JSON.stringify({ en: Date.now(), base: base.current.huella, medidas: actuales }));
    } catch { /* sin espacio: se sigue sin borrador */ }
  }, [clientId, ahora]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Pone las medidas del cliente: lo que quedó a medias o, si no hay, su última medida. */
  const iniciar = useCallback((id: string, guardada: MedidaGuardada | null): boolean => {
    const inicial = medidasDesde(guardada);
    base.current = { id, huella: huella(inicial) };
    const borrador = leer(id, base.current.huella);
    aplicarRef.current(borrador ?? inicial);
    return !!borrador;
  }, []);

  /** Ya se guardó de verdad: el borrador no hace falta. */
  const descartar = useCallback((id: string) => { base.current = null; quitar(id); }, []);

  return { iniciar, descartar };
};
