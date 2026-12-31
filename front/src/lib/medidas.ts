// Reglas para escribir y leer medidas oftálmicas.

interface Ojo { esfera?: string; cilindro?: string; eje?: string }

/**
 * Escritura rápida: tres o más dígitos sin punto llevan los dos últimos como decimales.
 * 025 → 0.25, 100 → 1.00, 375 → 3.75, 1025 → 10.25. Conserva el signo.
 */
export const expandirMedida = (valor: string): string => {
  const m = /^\s*([+-]?)(\d+)(\d{2})\s*$/.exec(valor ?? "");
  return m ? `${m[1]}${Number(m[2])}.${m[3]}` : valor;
};

export const tieneDatoOjo = (o?: Ojo | null): boolean => !!o && !!(o.esfera || o.cilindro || o.eje);

/** Medida tomada solo de cerca: hay cerca, no hay lejos y no hay ADD. */
export const esSoloCerca = (m?: {
  lejosDerecho?: Ojo | null; lejosIzquierdo?: Ojo | null;
  cercaDerecho?: Ojo | null; cercaIzquierdo?: Ojo | null;
  add?: string | null;
} | null): boolean =>
  !!m &&
  !tieneDatoOjo(m.lejosDerecho) && !tieneDatoOjo(m.lejosIzquierdo) &&
  (tieneDatoOjo(m.cercaDerecho) || tieneDatoOjo(m.cercaIzquierdo)) &&
  !(parseFloat(String(m.add ?? "").replace(",", ".")) > 0);

export interface OjoMedida { esfera: string; cilindro: string; eje: string; av: string }
export interface MedidasOjos {
  lejosDerecho: OjoMedida; lejosIzquierdo: OjoMedida;
  cercaDerecho: OjoMedida; cercaIzquierdo: OjoMedida;
}

const numero = (v?: string | null): number => {
  const n = parseFloat(expandirMedida(String(v ?? "").trim().replace(",", ".")));
  return Number.isFinite(n) ? n : 0;
};
const vacio = (v?: string | null) => !/\d/.test(v ?? "");

/** Lo que quedó vacío en un ojo vale 0. */
const completarOjo = (o: OjoMedida): OjoMedida => ({
  ...o,
  esfera: vacio(o.esfera) ? "0.00" : o.esfera,
  cilindro: vacio(o.cilindro) ? "0.00" : o.cilindro,
  eje: vacio(o.eje) ? "0" : o.eje,
});

/**
 * Llena con 0 los campos vacíos de la medida que se está tomando (lejos, o cerca en
 * "Solo cerca"). Si no se escribió nada, la deja vacía. Con ADD, cerca = lejos + ADD.
 */
export const completarMedidas = <T extends MedidasOjos & { add: string; soloCerca: boolean }>(m: T): T => {
  if (m.soloCerca) {
    if (!tieneDatoOjo(m.cercaDerecho) && !tieneDatoOjo(m.cercaIzquierdo)) return m;
    return { ...m, cercaDerecho: completarOjo(m.cercaDerecho), cercaIzquierdo: completarOjo(m.cercaIzquierdo) };
  }
  const add = numero(m.add);
  if (!tieneDatoOjo(m.lejosDerecho) && !tieneDatoOjo(m.lejosIzquierdo) && !(add > 0)) return m;
  const lejosDerecho = completarOjo(m.lejosDerecho);
  const lejosIzquierdo = completarOjo(m.lejosIzquierdo);
  if (!(add > 0)) return { ...m, lejosDerecho, lejosIzquierdo };
  const cerca = (o: OjoMedida): OjoMedida => ({ ...o, esfera: (numero(o.esfera) + add).toFixed(2) });
  return { ...m, lejosDerecho, lejosIzquierdo, cercaDerecho: cerca(lejosDerecho), cercaIzquierdo: cerca(lejosIzquierdo) };
};
