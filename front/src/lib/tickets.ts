// Tickets de 80 mm (impresora térmica), según los formatos de la óptica:
// laboratorio, orden del cliente, nota de entrega, nota de venta directa y arqueo.
// Varias hojas van en un solo PDF (un solo envío a la impresora); cada hoja mide
// lo que ocupa su contenido. Franela y estuche no se imprimen.
import { jsPDF, GState } from "jspdf";
import { esSoloCerca } from "@/lib/medidas";

export interface OjoTicket { esfera?: string; cilindro?: string; eje?: string }
export interface MedidasTicket {
  lejosDerecho?: OjoTicket; lejosIzquierdo?: OjoTicket;
  cercaDerecho?: OjoTicket; cercaIzquierdo?: OjoTicket;
  dip?: string; add?: string;
}
export interface LenteTicket { tipo: string; organico: string; montura?: string }
export interface ProductoTicket { nombre: string; cantidad: number; total: number }

export interface Ticket {
  codigo: string;
  fecha: string | Date;
  cliente: string;
  clienteTelefono?: string;
  tiendaNombre?: string;
  tiendaCelular?: string;   // WhatsApp de la óptica (registrado en la tienda)
  tiendaFijo?: string;
  tiendaLogo?: string | null;
  medidas?: MedidasTicket | null;
  intermedio?: boolean;     // solo si se calculó al vender
  lentes: LenteTicket[];
  productos: ProductoTicket[];
  subtotal: number;
  descuento: number;
  total: number;
  pagado: number;           // a cuenta (todo lo pagado del pedido)
  observacion?: string;
  usuario?: string;
}

export interface LineaArqueo { concepto: string; monto: number }
export interface ArqueoTicket {
  fecha: string;            // AAAA-MM-DD
  ingresos: LineaArqueo[];
  egresos: LineaArqueo[];
  totalIngresos: number;
  totalEgresos: number;
  saldoTotal: number;
  efectivoEntregado?: number;
  qr: number;
  detalleQr?: { codigo: string; monto: number }[];
  totalEntregado?: number;
  diferencia?: number;
  motivoDiferencia?: string;
  usuario?: string;
  tiendaLogo?: string | null;
}

// ---------------------------------------------------------------- utilidades
const ANCHO = 80;
const M = 4;                // margen
const DER = ANCHO - M;
const ALTO_MIN = 90;        // jsPDF gira la hoja si es más baja que ancha

const num = (v?: string) => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const conSigno = (v?: string) => {
  const n = num(v);
  if (n === null) return (v ?? "").trim();
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}`;
};
const eje = (v?: string) => {
  const n = num(v);
  return n === null ? (v ?? "").trim() : String(Math.round(n));
};
const bs = (n: number) => (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fechaCorta = (f: string | Date) => {
  const d = typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f) ? new Date(`${f}T12:00:00`) : new Date(f);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/La_Paz" });
};
const MAY = (s?: string) => (s ?? "").toUpperCase();

/** Lente de cada ojo como en la orden: "MONOFOCAL ORGANICO BLUE BLOCKER". */
const nombreLente = (l: LenteTicket) => {
  const sistema = l.tipo === "Bifocal" ? "BIFOCAL" : l.tipo === "Multifocal" ? "MULTIFOCAL" : l.tipo === "Cerca" ? "MONOFOCAL CERCA"
    : l.tipo === "Intermedio" ? "MONOFOCAL INTERMEDIO" : "MONOFOCAL";
  const organico = MAY(l.organico);
  // Muchos orgánicos ya empiezan con su tipo: no repetir "BIFOCAL BIFOCAL ...".
  return organico.startsWith(`${sistema} `) ? organico : `${sistema} ${organico}`.trim();
};

/** Con montura y sin orgánico: el cliente trae sus propias lunas. */
const esSoloMontura = (l: LenteTicket) => !!l.montura && (!l.organico || MAY(l.organico) === "SIN ORGÁNICO");

const conAdicion = (m?: MedidasTicket | null) => (num(m?.add) ?? 0) > 0;
const tieneCerca = (m?: MedidasTicket | null) => conAdicion(m) || esSoloCerca(m);
const tieneLejos = (m?: MedidasTicket | null) =>
  !!m && [m.lejosDerecho, m.lejosIzquierdo].some((o) => o && (o.esfera || o.cilindro || o.eje));

/** Intermedio = esfera de lejos + ADD/2, con el mismo cilindro y eje. */
const intermedioDe = (o: OjoTicket | undefined, add: number): OjoTicket => {
  const e = num(o?.esfera);
  return { esfera: e === null ? "" : String(e + add / 2), cilindro: o?.cilindro, eje: o?.eje };
};

// ---------------------------------------------------------------- dibujo
type Hoja = (doc: jsPDF, y: number) => number;   // dibuja desde y; devuelve la y final

class Lapiz {
  constructor(public doc: jsPDF, public y: number) {}
  fuente(tam: number, negrita = false) {
    this.doc.setFont("helvetica", negrita ? "bold" : "normal");
    this.doc.setFontSize(tam);
    return this;
  }
  texto(t: string, x: number, opciones?: { align?: "left" | "center" | "right" }) {
    this.doc.text(t, x, this.y, opciones);
    return this;
  }
  /** Texto que puede ocupar varias líneas; avanza y. */
  parrafo(t: string, x = M, ancho = DER - M, alto = 4) {
    const lineas = this.doc.splitTextToSize(t, ancho) as string[];
    for (const l of lineas) { this.doc.text(l, x, this.y); this.y += alto; }
    return this;
  }
  baja(mm: number) { this.y += mm; return this; }
  linea(desde = M, hasta = DER, punteada = false) {
    this.doc.setLineWidth(0.25);
    if (punteada) this.doc.setLineDashPattern([0.6, 0.6], 0);
    this.doc.line(desde, this.y, hasta, this.y);
    if (punteada) this.doc.setLineDashPattern([], 0);
    return this;
  }
  /** Una sola línea: achica la letra hasta que entre en el ancho. */
  ajustada(t: string, x = M, ancho = DER - M, tam = 8.5, alto = 4, negrita = false) {
    let tamaño = tam;
    this.fuente(tamaño, negrita);
    while (tamaño > 5 && this.doc.getTextWidth(t) > ancho) {
      tamaño -= 0.25;
      this.fuente(tamaño, negrita);
    }
    this.doc.text(t, x, this.y);
    this.y += alto;
    this.fuente(tam, negrita);
    return this;
  }
  /** Hasta dos filas: los nombres largos pasan a la segunda (achica solo si ni así entran). */
  dosFilas(t: string, x = M, ancho = DER - M, tam = 8.5) {
    let tamaño = tam;
    this.fuente(tamaño);
    let filas = this.doc.splitTextToSize(t, ancho) as string[];
    while (tamaño > 5 && filas.length > 2) {
      tamaño -= 0.25;
      this.fuente(tamaño);
      filas = this.doc.splitTextToSize(t, ancho) as string[];
    }
    for (const fila of filas) { this.doc.text(fila, x, this.y); this.y += 3.6; }
    this.y += filas.length > 1 ? 1 : 0.4;
    return this.fuente(tam);
  }
  /** "Etiqueta: valor" seguido, en una línea. */
  dato(etiqueta: string, valor: string, tam = 9) {
    this.fuente(tam, true).texto(`${etiqueta}:`, M);
    const x = M + this.doc.getTextWidth(`${etiqueta}: `);
    return this.ajustada(valor, x, DER - x, tam, 4.8);
  }
  /** Código de la venta, grande y al centro. */
  codigo(t: string) {
    return this.fuente(13, true).texto(t, ANCHO / 2, { align: "center" }).baja(6.5);
  }
  /** "Etiqueta : valor" con la etiqueta alineada. */
  campo(etiqueta: string, valor: string, xValor = 22) {
    this.fuente(9).texto(etiqueta, M).texto(":", xValor - 2);
    return this.parrafo(valor, xValor, DER - xValor);
  }
  /** Fila de importes alineada a la derecha. */
  importe(etiqueta: string, valor: number, x = 34, negrita = false) {
    this.fuente(9, negrita).texto(etiqueta, x).texto(bs(valor), DER, { align: "right" });
    this.y += 4.6;
    return this;
  }
}

// ---------------------------------------------------------------- logo
// Las térmicas imprimen solo negro: un logo a color y transparente casi no sale.
// Se convierte a una silueta negra (lo que no es fondo) y se dibuja al medio de la
// hoja con una opacidad que la impresora traduce en un punteado visible.
interface LogoListo { url: string; ancho: number; alto: number }
const logosListos = new Map<string, LogoListo>();
const logosEnCurso = new Map<string, Promise<LogoListo | null>>();

/** Prepara el logo para la térmica (se guarda en memoria). Llamar al cargar la tienda. */
export const prepararLogo = (logo?: string | null): Promise<LogoListo | null> => {
  const url = logoComoDataUrl(logo);
  if (!url || typeof document === "undefined") return Promise.resolve(null);
  const listo = logosListos.get(url);
  if (listo) return Promise.resolve(listo);
  const enCurso = logosEnCurso.get(url);
  if (enCurso) return enCurso;
  const p = new Promise<LogoListo | null>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        // 432 px = 54 mm a 8 puntos/mm (203 dpi): un píxel por punto de la impresora.
        const escala = 432 / Math.max(img.width, img.height);
        const w = Math.max(1, Math.round(img.width * escala));
        const h = Math.max(1, Math.round(img.height * escala));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const ctx = c.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, w, h);
        const datos = ctx.getImageData(0, 0, w, h);
        const d = datos.data;
        // Color de fondo: promedio de los bordes (si son transparentes o blancos, el fondo es blanco).
        let total = 0, transparentes = 0, r0 = 0, g0 = 0, b0 = 0;
        const paso = Math.max(1, Math.floor(Math.min(w, h) / 100));
        const tomar = (x: number, y: number) => {
          const i = (y * w + x) * 4;
          total++;
          if (d[i + 3] < 40) { transparentes++; return; }
          r0 += d[i]; g0 += d[i + 1]; b0 += d[i + 2];
        };
        for (let x = 0; x < w; x += paso) { tomar(x, 0); tomar(x, h - 1); }
        for (let y = 0; y < h; y += paso) { tomar(0, y); tomar(w - 1, y); }
        const opacos = Math.max(1, total - transparentes);
        r0 /= opacos; g0 /= opacos; b0 /= opacos;
        const fondoClaro = transparentes > total / 2 || (r0 > 225 && g0 > 225 && b0 > 225);
        // Tinta = lo que se distingue del fondo. Se recorta al dibujo.
        let x1 = w, y1 = h, x2 = -1, y2 = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const tinta = d[i + 3] > 40 && (fondoClaro
              ? 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 225
              : Math.hypot(d[i] - r0, d[i + 1] - g0, d[i + 2] - b0) > 110);
            d[i] = d[i + 1] = d[i + 2] = 0;
            // Punteado (1 de cada 4 puntos en negro puro): la térmica no imprime grises,
            // pero sí estos puntos, que se ven como un sombreado suave.
            d[i + 3] = tinta && x % 2 === 0 && y % 2 === 0 ? 255 : 0;
            if (tinta) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
          }
        }
        if (x2 < 0) return resolve(null);
        ctx.putImageData(datos, 0, 0);
        const cw = x2 - x1 + 1, ch = y2 - y1 + 1;
        const recorte = document.createElement("canvas");
        recorte.width = cw; recorte.height = ch;
        recorte.getContext("2d")?.drawImage(c, x1, y1, cw, ch, 0, 0, cw, ch);
        const r = { url: recorte.toDataURL("image/png"), ancho: cw, alto: ch };
        logosListos.set(url, r);
        resolve(r);
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
  logosEnCurso.set(url, p);
  return p;
};

/** Logo centrado (horizontal y verticalmente) en la zona [yIni, yFin] de la hoja. */
const marcaAgua = (doc: jsPDF, logo: string | null | undefined, yIni: number, yFin: number) => {
  if (!logo) return;
  const listo = logosListos.get(logo);
  const maxAncho = 54, maxAlto = Math.max(20, Math.min(54, yFin - yIni - 10));
  let prop = 2;
  try {
    const info = listo ? { width: listo.ancho, height: listo.alto } : doc.getImageProperties(logo);
    prop = info.width / info.height;
  } catch { /* se usa 2:1 */ }
  let ancho = maxAncho, alto = ancho / prop;
  if (alto > maxAlto) { alto = maxAlto; ancho = alto * prop; }
  const y = yIni + (yFin - yIni - alto) / 2;
  try {
    doc.saveGraphicsState();
    doc.setGState(new GState({ opacity: listo ? 1 : 0.2 }));
    doc.addImage(listo ? listo.url : logo, "PNG", (ANCHO - ancho) / 2, y, ancho, alto);
    doc.restoreGraphicsState();
  } catch { /* logo inválido: se imprime sin él */ }
};

/** Importes con el sello CANCELADO a la izquierda cuando el saldo es 0. */
const bloqueImportes = (l: Lapiz, t: Ticket) => {
  const saldo = Math.max(0, Math.round((t.total - t.pagado) * 100) / 100);
  const inicio = l.y;
  l.importe("IMPORTE", t.subtotal || t.total)
    .importe("DESCUENTO", t.descuento || 0)
    .importe("TOTAL A PAGAR", t.total)
    .importe("A CUENTA", t.pagado)
    .importe("SALDO", saldo, 34, true);
  if (saldo === 0 && t.total > 0) {
    const y = inicio + 4;
    l.doc.setLineWidth(0.6);
    l.doc.rect(M, y - 5, 27, 9);
    l.doc.setFont("helvetica", "bold");
    l.doc.setFontSize(10.5);
    l.doc.text("CANCELADO", M + 13.5, y + 1.4, { align: "center" });
  }
};

/** Lentes (uno por ojo, en una o dos filas), montura y productos. */
const bloqueDetalle = (l: Lapiz, t: Ticket) => {
  l.fuente(8.5);
  for (const lente of t.lentes) {
    if (esSoloMontura(lente)) {
      l.dosFilas(`SOLO MONTURA (${MAY(lente.tipo)})`);
    } else {
      const nombre = nombreLente(lente);
      l.dosFilas(nombre).dosFilas(nombre);
    }
    if (lente.montura) l.dosFilas(`MONTURA ${MAY(lente.montura)}`);
  }
  for (const p of t.productos) l.dosFilas(`${p.cantidad} ${MAY(p.nombre)}`);
};

// ---------------------------------------------------------------- hojas
const hojaLaboratorio = (t: Ticket): Hoja => (doc, y0) => {
  const l = new Lapiz(doc, y0 + 6);
  l.fuente(15, true).texto("LABORATORIO", ANCHO / 2, { align: "center" }).baja(7);
  l.codigo(t.codigo);
  l.dato("Fecha", fechaCorta(t.fecha));
  l.dato("Nombre", MAY(t.cliente));
  if (t.clienteTelefono) l.dato("Telefono", t.clienteTelefono);
  l.baja(1.5);

  const m = t.medidas;
  if (m && (tieneLejos(m) || tieneCerca(m))) {
    // Encabezado en recuadro
    const cols = { tipo: M + 1, ojo: 24, esf: 41, cil: 56, eje: 70 };
    l.doc.setLineWidth(0.25);
    l.doc.rect(M, l.y - 1, DER - M, 5.5);
    l.baja(3.2).fuente(8.5, true)
      .texto("TIPO", cols.tipo).texto("OJO", cols.ojo).texto("ESF", cols.esf, { align: "right" })
      .texto("CIL", cols.cil, { align: "right" }).texto("EJE", cols.eje, { align: "right" }).baja(5.5);

    const add = num(m.add) ?? 0;
    const filas: [string, OjoTicket | undefined, OjoTicket | undefined][] = [];
    if (!esSoloCerca(m)) filas.push(["LEJOS", m.lejosDerecho, m.lejosIzquierdo]);
    if (conAdicion(m) && t.intermedio) {
      filas.push(["INTERME", intermedioDe(m.lejosDerecho, add), intermedioDe(m.lejosIzquierdo, add)]);
    }
    if (tieneCerca(m)) filas.push(["CERCA", m.cercaDerecho, m.cercaIzquierdo]);

    l.fuente(8.5);
    for (const [tipo, d, i] of filas) {
      for (const [ojo, o, primera] of [["DER", d, true], ["IZQ", i, false]] as const) {
        if (primera) l.texto(tipo, cols.tipo);
        l.texto(ojo, cols.ojo).texto(conSigno(o?.esfera), cols.esf, { align: "right" })
          .texto(conSigno(o?.cilindro), cols.cil, { align: "right" }).texto(eje(o?.eje), cols.eje, { align: "right" });
        l.baja(4.2);
      }
    }
    l.baja(0.8).fuente(8.5).texto("D.I.P", cols.tipo).texto(m.dip || "", cols.ojo);
    if (conAdicion(m)) l.texto("ADICION", 52, { align: "right" }).texto(add.toFixed(2), cols.eje, { align: "right" });
    l.baja(6);
  }

  bloqueDetalle(l, t);
  l.baja(1).linea().baja(5);
  bloqueImportes(l, t);
  return l.y + 2;
};

const hojaOrdenCliente = (t: Ticket): Hoja => (doc, y0) => {
  const l = new Lapiz(doc, y0 + 6);
  l.fuente(9).texto("ORDEN", ANCHO / 2, { align: "center" }).baja(5.5);
  l.codigo(t.codigo);
  l.dato("Fecha", fechaCorta(t.fecha));
  l.dato("Nombre", MAY(t.cliente));
  if (t.tiendaCelular) l.dato("WhatsApp", t.tiendaCelular);
  if (t.tiendaFijo) l.dato("Telefono", t.tiendaFijo);
  l.baja(1).linea().baja(5);
  bloqueDetalle(l, t);
  l.baja(2).linea().baja(5);
  bloqueImportes(l, t);
  return l.y + 2;
};

const hojaNotaVenta = (t: Ticket): Hoja => (doc, y0) => {
  const l = new Lapiz(doc, y0 + 6);
  if (t.tiendaNombre) {
    const titulo = /^[ÓO]PTICA\b/i.test(t.tiendaNombre) ? MAY(t.tiendaNombre) : `ÓPTICA ${MAY(t.tiendaNombre)}`;
    l.fuente(12, true).texto(titulo, ANCHO / 2, { align: "center" }).baja(5.5);
  }
  l.fuente(11, true).texto("NOTA DE VENTA", ANCHO / 2, { align: "center" }).baja(7);
  l.fuente(8.5).texto("Almacen:", M).texto(MAY(t.tiendaNombre), 19).baja(4.5);
  l.texto("Nro.:", M).fuente(8.5, true).texto(t.codigo, 19).fuente(8.5).baja(4.5);
  l.texto("Fecha:", M).texto(fechaCorta(t.fecha), 19).baja(4.5);
  l.texto("Tipo:", M).texto("VENTA DIRECTA", 19).baja(4.5);
  l.texto("Cliente:", M).parrafo(MAY(t.cliente), 19, DER - 19, 4.5);
  if (t.observacion) l.texto("Obs:", M).parrafo(MAY(t.observacion), 19, DER - 19, 4.5);
  l.baja(1);
  l.doc.setLineWidth(0.25);
  l.doc.rect(M, l.y - 1, DER - M, 5.5);
  l.baja(3.2).fuente(8.5, true).texto("CANT", M + 1).texto("DESCRIPCION", 16).texto("TOTAL", DER - 1, { align: "right" }).baja(6.5);
  l.fuente(8.5);
  for (const p of t.productos) {
    l.texto(String(p.cantidad), M + 3);
    const yIni = l.y;
    l.parrafo(MAY(p.nombre), 16, 40, 4);
    l.doc.text(bs(p.total), DER - 1, yIni, { align: "right" });
  }
  l.baja(1.5);
  l.doc.rect(M, l.y - 1, DER - M, 6);
  l.baja(3.4).fuente(9.5, true).texto("TOTAL", 20).texto(bs(t.total), DER - 1, { align: "right" }).baja(6.5);
  const pct = t.subtotal > 0 ? (t.descuento / t.subtotal) * 100 : 0;
  l.fuente(8.5).texto(`Descuento ${pct.toFixed(2)}%`, 20).texto(bs(t.descuento), DER - 1, { align: "right" }).baja(4.5);
  const saldo = Math.max(0, t.total - t.pagado);
  if (saldo > 0) l.texto("A cuenta", 20).texto(bs(t.pagado), DER - 1, { align: "right" }).baja(4.5)
    .fuente(8.5, true).texto("Saldo", 20).texto(bs(saldo), DER - 1, { align: "right" }).fuente(8.5).baja(4.5);
  l.baja(1).texto("Usuario:", M).texto(MAY(t.usuario), 19).baja(2);
  return l.y + 2;
};

const telefonosOptica = (t: { tiendaCelular?: string; tiendaFijo?: string }) =>
  [t.tiendaCelular, t.tiendaFijo].filter(Boolean).join(" - ");

const hojaNotaEntrega = (t: Ticket): Hoja => (doc, y0) => {
  const l = new Lapiz(doc, y0 + 8);
  const tel = telefonosOptica(t);
  if (tel) l.fuente(9).texto(`Telf. ${tel}`, ANCHO / 2, { align: "center" }).baja(7);
  l.fuente(13, true).texto("NOTA DE ENTREGA", ANCHO / 2, { align: "center" }).baja(5);
  l.fuente(8).texto(t.codigo, ANCHO / 2, { align: "center" }).baja(9);
  l.fuente(9.5, true).texto("CLIENTE", M).baja(5).fuente(9.5).parrafo(`: ${MAY(t.cliente)}`, M, DER - M, 5).baja(5);
  const saldo = Math.max(0, Math.round((t.total - t.pagado) * 100) / 100);
  l.fuente(9.5, true).texto("TOTAL", 16).fuente(9.5).texto(bs(t.total), DER - 4, { align: "right" }).baja(5.5);
  l.fuente(9.5, true).texto("A CUENTA", 16).fuente(9.5).texto(bs(t.pagado), DER - 4, { align: "right" }).baja(5.5);
  if (saldo > 0) {
    // Aún debe: el saldo va en un recuadro para que no pase desapercibido.
    l.doc.setLineWidth(0.5);
    l.doc.rect(M + 4, l.y - 2.5, DER - M - 4, 9);
    l.baja(3.8).fuente(11, true).texto("SALDO PENDIENTE", M + 7).texto(`Bs ${bs(saldo)}`, DER - 4, { align: "right" }).baja(14);
  } else {
    l.fuente(9.5, true).texto("SALDO", 16).fuente(9.5).texto(bs(0), DER - 4, { align: "right" }).baja(14);
  }
  l.fuente(9.5).texto("Recibi Conforme:", ANCHO / 2, { align: "center" }).baja(20);
  l.linea(10, DER - 6, true).baja(5);
  l.fuente(8.5).texto(MAY(t.cliente), ANCHO / 2, { align: "center" }).baja(2);
  return l.y + 3;
};

const hojaArqueo = (a: ArqueoTicket): Hoja => (doc, y0) => {
  const l = new Lapiz(doc, y0 + 7);
  const dia = fechaCorta(a.fecha);
  l.fuente(11, true).texto("ARQUEO DE CAJA", ANCHO / 2, { align: "center" }).baja(5);
  l.fuente(9.5, true).texto(`${dia}-${dia}`, ANCHO / 2, { align: "center" }).baja(6);
  const fila = (concepto: string, monto: number, x = M + 1, negrita = false) => {
    l.fuente(8.5, negrita);
    const yIni = l.y;
    l.parrafo(MAY(concepto), x, 48 - x + M, 4);
    l.doc.text(bs(monto), DER - 3, yIni, { align: "right" });
  };
  l.fuente(9, true).texto("INGRESOS", M).baja(4.5);
  a.ingresos.forEach((i) => fila(i.concepto, i.monto));
  l.baja(2.5).fuente(8.5).texto("Total Ingresos", 48, { align: "right" }).texto(bs(a.totalIngresos), DER - 3, { align: "right" }).baja(7);
  l.fuente(9, true).texto("EGRESOS", M).baja(4.5);
  if (a.egresos.length === 0) l.fuente(8.5).texto("SIN EGRESOS", M + 1).baja(4);
  a.egresos.forEach((e) => fila(e.concepto, e.monto));
  l.baja(2).fuente(8.5).texto("Total Egresos", 48, { align: "right" }).texto(bs(a.totalEgresos), DER - 3, { align: "right" }).baja(6);
  l.fuente(10, true).texto("SALDO TOTAL", 52, { align: "right" }).texto(bs(a.saldoTotal), DER - 3, { align: "right" }).baja(9);

  const valor = (etiqueta: string, monto?: number) => {
    l.fuente(9).texto(etiqueta, M + 1).texto(monto === undefined ? "" : bs(monto), DER - 6, { align: "right" }).baja(7);
  };
  valor("EFECTIVO ENTREGADO", a.efectivoEntregado);
  valor("QR", a.qr);
  if (a.detalleQr && a.detalleQr.length > 0) {
    l.baja(-4).fuente(7.5);
    a.detalleQr.forEach((q) => { l.texto(q.codigo, M + 4).texto(bs(q.monto), DER - 6, { align: "right" }).baja(3.6); });
    l.baja(3);
  }
  valor("TOTAL ENTREGADO", a.totalEntregado);
  valor("DIFERENCIA", a.diferencia);
  l.fuente(9).texto("MOTIVO DIFERENCIA", M + 1).baja(4.5);
  if (a.motivoDiferencia) l.fuente(8.5).parrafo(MAY(a.motivoDiferencia), M + 1);
  l.baja(10);
  for (const rol of ["CAJERO", "SUPERVISOR"]) {
    l.fuente(9.5).texto(rol, ANCHO / 2, { align: "center" }).baja(11);
    l.texto("Firma :", M + 6).linea(24, DER - 4, true).baja(9);
    l.texto("Nombre :", M + 6);
    if (rol === "CAJERO" && a.usuario) l.texto(MAY(a.usuario), 30);
    l.linea(27, DER - 4, true).baja(12);
  }
  return l.y;
};

// ---------------------------------------------------------------- armado
/** Arma un PDF con una hoja por elemento, cada una de su alto justo. */
const armar = (hojas: Hoja[], logo?: string | null) => {
  const altos = hojas.map((h) => {
    const borrador = new jsPDF({ unit: "mm", format: [ANCHO, 2000] });
    return Math.max(ALTO_MIN, Math.ceil(h(borrador, 0) + 4));
  });
  const doc = new jsPDF({ unit: "mm", format: [ANCHO, altos[0]] });
  hojas.forEach((h, i) => {
    if (i > 0) doc.addPage([ANCHO, altos[i]], "portrait");
    const fin = h(doc, 0);
    marcaAgua(doc, logo, 0, fin);
  });
  return doc;
};

const esOrden = (t: Ticket) => t.lentes.length > 0;

/** Venta: con lentes → laboratorio + orden del cliente; sin lentes → nota de venta x2. */
export const pdfVenta = (t: Ticket) =>
  armar(esOrden(t) ? [hojaLaboratorio(t), hojaOrdenCliente(t)] : [hojaNotaVenta(t), hojaNotaVenta(t)], t.tiendaLogo);
/** Hojas de la venta, cada una como documento aparte (así la térmica corta entre hojas). */
export const hojasVenta = (t: Ticket): { titulo: string; doc: jsPDF }[] =>
  esOrden(t)
    ? [{ titulo: "Laboratorio", doc: armar([hojaLaboratorio(t)], t.tiendaLogo) },
       { titulo: "Orden del cliente", doc: armar([hojaOrdenCliente(t)], t.tiendaLogo) }]
    : [{ titulo: "Nota de venta", doc: armar([hojaNotaVenta(t)], t.tiendaLogo) },
       { titulo: "Nota de venta (copia)", doc: armar([hojaNotaVenta(t)], t.tiendaLogo) }];
export const pdfLaboratorio = (t: Ticket) => armar([hojaLaboratorio(t)], t.tiendaLogo);
export const pdfOrdenCliente = (t: Ticket) => armar([hojaOrdenCliente(t)], t.tiendaLogo);
export const pdfNotaEntrega = (t: Ticket) => armar([hojaNotaEntrega(t)], t.tiendaLogo);
export const pdfArqueo = (a: ArqueoTicket) => armar([hojaArqueo(a)], a.tiendaLogo);

// ---------------------------------------------------------------- imprimir
let cola: Promise<void> = Promise.resolve();

/** Un solo envío a la impresora por documento (todas sus hojas). */
/** Puente de la app de escritorio (OptiSystem Escritorio): imprime sin ventana de impresión. */
interface PuenteEscritorio { imprimirPdf: (datos: ArrayBuffer) => Promise<{ ok: boolean; error?: string }> }
const escritorio = (): PuenteEscritorio | undefined =>
  (globalThis as unknown as { optisystemEscritorio?: PuenteEscritorio }).optisystemEscritorio;
/** true dentro de la app de escritorio: las hojas salen directo a la impresora. */
export const esEscritorio = () => !!escritorio();

export const imprimir = (doc: jsPDF) => {
  const puente = escritorio();
  if (puente) {
    // Directo a la impresora elegida en la app, cada documento como un trabajo aparte.
    cola = cola.then(async () => {
      const r = await puente.imprimirPdf(doc.output("arraybuffer"));
      if (!r.ok) throw new Error(r.error || "No se pudo imprimir");
    });
    const actual = cola;
    cola = cola.catch(() => undefined);
    return actual;
  }
  cola = cola.then(() => new Promise<void>((resolve) => {
    const url = URL.createObjectURL(doc.output("blob"));
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:0";
    iframe.src = url;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print(); // en Chrome espera a que se cierre el diálogo
        } finally {
          resolve();
          // Se borra después: algunos navegadores siguen leyendo el PDF al imprimir.
          setTimeout(() => { iframe.remove(); URL.revokeObjectURL(url); }, 60000);
        }
      }, 300);
    };
  }));
  return cola;
};

export const descargar = (doc: jsPDF, nombre: string) => doc.save(`${nombre}.pdf`);

/** Logo de la tienda en base64 (data URL) para la marca de agua. */
export const logoComoDataUrl = (logo?: string | null) =>
  !logo ? null : logo.startsWith("data:image") ? logo : `data:image/png;base64,${logo}`;

// ---------------------------------------------------------------- adaptadores
type Medidas = MedidasTicket;

/** Pedido tal como lo devuelven Entregas y Pagos pendientes. */
export interface PedidoImprimible {
  ventaId?: string;
  id?: string;
  clientName: string;
  clientPhone?: string;
  fechaVentaRaw?: string;
  fechaVenta?: string;
  tiendaNombre?: string;
  tiendaCelular?: string;
  tiendaTelefonoFijo?: string;
  medidas?: Medidas | null;
  intermedio?: boolean;
  observacion?: string;
  lentes?: { tipo: string; organico: string; montura?: string }[];
  materialName?: string;
  frameName?: string;
  sistemaLente?: string;
  subtotal?: number;
  descuento?: number;
  total: number;
  montoPagado: number;
  registradoPor?: string;
}

export const ticketDesdePedido = (e: PedidoImprimible, logo?: string | null): Ticket => {
  const lentes = e.lentes && e.lentes.length > 0
    ? e.lentes
    : e.materialName && e.materialName !== "Sin material"
      ? [{ tipo: e.sistemaLente || "Lejos", organico: e.materialName, montura: e.frameName }]
      : [];
  return {
    codigo: e.ventaId || e.id || "",
    fecha: e.fechaVentaRaw || e.fechaVenta || new Date().toISOString(),
    cliente: e.clientName,
    clienteTelefono: e.clientPhone,
    tiendaNombre: e.tiendaNombre,
    tiendaCelular: e.tiendaCelular,
    tiendaFijo: e.tiendaTelefonoFijo,
    tiendaLogo: logoComoDataUrl(logo),
    medidas: e.medidas || null,
    intermedio: !!e.intermedio,
    lentes: lentes.map((l) => ({ tipo: l.tipo, organico: l.organico, montura: l.montura })),
    productos: [],
    subtotal: e.subtotal ?? e.total,
    descuento: e.descuento ?? 0,
    total: e.total,
    pagado: e.montoPagado,
    observacion: e.observacion,
    usuario: e.registradoPor,
  };
};
