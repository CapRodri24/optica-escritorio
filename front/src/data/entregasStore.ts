import { useSyncExternalStore } from "react";

// Cambiar de Monofocal/Progresivo a los 4 tipos
export type SistemaLente = "Lejos" | "Cerca" | "Bifocal" | "Multifocal";
export type EstadoEntrega = "Pendiente" | "Entregado";
export type EstadoPago = "Pendiente" | "Parcial" | "Completo";

export interface PagoRegistro {
  monto: number;
  metodo: "QR" | "Efectivo" | "Mixto";
  fecha: string;
  registradoPor: string;
  detalleMixto?: { qr: number; efectivo: number };
}

export interface Entrega {
  id: string;
  /** Id de la venta unificada a la que pertenece este pedido (VTA-XXX) */
  ventaId?: string;
  clientName: string;
  clientPhone: string;
  sistemaLente: SistemaLente;
  materialName: string;
  frameName: string;
  total: number;
  montoPagado: number;
  estadoEntrega: EstadoEntrega;
  estadoPago: EstadoPago;
  fechaVenta: string;
  fechaEntregaEstimada: string;
  vendedor: string;
  registradoPor: string;
  pagos: PagoRegistro[];
  tiendaId: string;
  tiendaNombre: string;
  // Campos adicionales para medidas y accesorios
  medidas?: {
    lejosDerecho?: { esfera: string; cilindro: string; eje: string; av: string };
    lejosIzquierdo?: { esfera: string; cilindro: string; eje: string; av: string };
    cercaDerecho?: { esfera: string; cilindro: string; eje: string; av: string };
    cercaIzquierdo?: { esfera: string; cilindro: string; eje: string; av: string };
    dip?: string;
    add?: string;
  };
  accesorios?: {
    franela: string;
    estuche: string;
  };
}

const dia = 86400000;
const fechaHace = (dias: number) => new Date(Date.now() - dias * dia).toISOString().split("T")[0];

const initialEntregas: Entrega[] = [
  {
    id: "E001", 
    ventaId: "VTA-001",
    clientName: "Juan Pérez", 
    clientPhone: "71234567",
    sistemaLente: "Lejos", 
    materialName: "Fotocromático", 
    frameName: "Classic Round",
    total: 1000, 
    montoPagado: 1000, 
    estadoEntrega: "Pendiente", 
    estadoPago: "Completo",
    fechaVenta: fechaHace(7), 
    fechaEntregaEstimada: fechaHace(-3),
    vendedor: "María López", 
    registradoPor: "María López",
    pagos: [
      { monto: 200, metodo: "Efectivo", fecha: fechaHace(7), registradoPor: "María López" },
      { monto: 300, metodo: "QR", fecha: fechaHace(4), registradoPor: "María López" },
      { monto: 500, metodo: "Efectivo", fecha: fechaHace(0), registradoPor: "María López" },
    ],
    tiendaId: "1", 
    tiendaNombre: "Óptica Centro",
    medidas: {
      lejosDerecho: { esfera: "-2.00", cilindro: "-0.50", eje: "180", av: "20/20" },
      lejosIzquierdo: { esfera: "-1.75", cilindro: "-0.25", eje: "175", av: "20/20" },
      cercaDerecho: { esfera: "+1.50", cilindro: "-0.25", eje: "180", av: "20/20" },
      cercaIzquierdo: { esfera: "+1.50", cilindro: "-0.25", eje: "175", av: "20/20" },
      dip: "64",
      add: "+2.00"
    },
    accesorios: {
      franela: "Franela Básica",
      estuche: "Estuche Básico"
    }
  },
  {
    id: "E002", 
    ventaId: "VTA-002",
    clientName: "María García", 
    clientPhone: "72345678",
    sistemaLente: "Multifocal", 
    materialName: "Progresivo Orgánico", 
    frameName: "Cat Eye Rosa",
    total: 450, 
    montoPagado: 450, 
    estadoEntrega: "Pendiente", 
    estadoPago: "Completo",
    fechaVenta: fechaHace(1), 
    fechaEntregaEstimada: fechaHace(-6),
    vendedor: "María López", 
    registradoPor: "María López",
    pagos: [{ monto: 450, metodo: "Efectivo", fecha: fechaHace(1), registradoPor: "María López" }],
    tiendaId: "1", 
    tiendaNombre: "Óptica Centro",
    medidas: {
      lejosDerecho: { esfera: "-1.50", cilindro: "-0.50", eje: "180", av: "20/25" },
      lejosIzquierdo: { esfera: "-1.25", cilindro: "-0.25", eje: "175", av: "20/25" },
      cercaDerecho: { esfera: "+1.00", cilindro: "-0.25", eje: "180", av: "20/20" },
      cercaIzquierdo: { esfera: "+1.00", cilindro: "-0.25", eje: "175", av: "20/20" },
      dip: "62",
      add: "+2.50"
    },
    accesorios: {
      franela: "Franela Premium",
      estuche: "Estuche Premium"
    }
  },
  {
    id: "E003", 
    ventaId: "VTA-003",
    clientName: "Carlos López", 
    clientPhone: "73456789",
    sistemaLente: "Bifocal", 
    materialName: "Policarbonato", 
    frameName: "Modern Square",
    total: 1000, 
    montoPagado: 300, 
    estadoEntrega: "Pendiente", 
    estadoPago: "Parcial",
    fechaVenta: fechaHace(2), 
    fechaEntregaEstimada: fechaHace(-5),
    vendedor: "Dr. Carlos Mendoza", 
    registradoPor: "Dr. Carlos Mendoza",
    pagos: [{ monto: 300, metodo: "QR", fecha: fechaHace(2), registradoPor: "Dr. Carlos Mendoza" }],
    tiendaId: "2", 
    tiendaNombre: "Óptica Norte",
    medidas: {
      lejosDerecho: { esfera: "-2.50", cilindro: "-0.75", eje: "180", av: "20/20" },
      lejosIzquierdo: { esfera: "-2.25", cilindro: "-0.50", eje: "175", av: "20/20" },
      cercaDerecho: { esfera: "+1.75", cilindro: "-0.25", eje: "180", av: "20/20" },
      cercaIzquierdo: { esfera: "+1.75", cilindro: "-0.25", eje: "175", av: "20/20" },
      dip: "66",
      add: "+2.50"
    },
    accesorios: {
      franela: "Franela Económica",
      estuche: "Estuche Básico"
    }
  },
  {
    id: "E004", 
    ventaId: "VTA-004",
    clientName: "Ana Rodríguez", 
    clientPhone: "74567890",
    sistemaLente: "Cerca", 
    materialName: "Orgánico CR-39", 
    frameName: "Aviator Gold",
    total: 620, 
    montoPagado: 500, // Ahora tiene 500 pagado de 620
    estadoEntrega: "Pendiente", 
    estadoPago: "Parcial", // Cambiado a Parcial
    fechaVenta: fechaHace(3), 
    fechaEntregaEstimada: fechaHace(-4),
    vendedor: "María López", 
    registradoPor: "María López",
    pagos: [
      { monto: 200, metodo: "Efectivo", fecha: fechaHace(2), registradoPor: "María López" },
      { monto: 300, metodo: "QR", fecha: fechaHace(1), registradoPor: "María López" },
    ],
    tiendaId: "1", 
    tiendaNombre: "Óptica Centro",
    medidas: {
      lejosDerecho: { esfera: "-1.00", cilindro: "-0.25", eje: "90", av: "20/20" },
      lejosIzquierdo: { esfera: "-0.75", cilindro: "-0.25", eje: "85", av: "20/20" },
      cercaDerecho: { esfera: "+2.00", cilindro: "-0.25", eje: "90", av: "20/20" },
      cercaIzquierdo: { esfera: "+2.00", cilindro: "-0.25", eje: "85", av: "20/20" },
      dip: "60",
      add: "+2.00"
    },
    accesorios: {
      franela: "Franela Premium",
      estuche: "Estuche Premium"
    }
  },
  {
    id: "E005", 
    clientName: "Roberto Chávez Morales", 
    clientPhone: "75678901",
    sistemaLente: "Multifocal", 
    materialName: "Progresivo Digital", 
    frameName: "Titanium Ultra",
    total: 850, 
    montoPagado: 850, 
    estadoEntrega: "Entregado", 
    estadoPago: "Completo",
    fechaVenta: "2025-02-15", 
    fechaEntregaEstimada: "2025-02-22",
    vendedor: "Dr. Carlos Mendoza", 
    registradoPor: "Dr. Carlos Mendoza",
    pagos: [
      { monto: 500, metodo: "Efectivo", fecha: "2025-02-15", registradoPor: "Dr. Carlos Mendoza" },
      { monto: 350, metodo: "QR", fecha: "2025-02-20", registradoPor: "Dr. Carlos Mendoza" },
    ],
    tiendaId: "2", 
    tiendaNombre: "Óptica Norte",
    medidas: {
      lejosDerecho: { esfera: "-1.25", cilindro: "-0.50", eje: "180", av: "20/25" },
      lejosIzquierdo: { esfera: "-1.00", cilindro: "-0.25", eje: "175", av: "20/25" },
      cercaDerecho: { esfera: "+1.25", cilindro: "-0.25", eje: "180", av: "20/20" },
      cercaIzquierdo: { esfera: "+1.25", cilindro: "-0.25", eje: "175", av: "20/20" },
      dip: "63",
      add: "+2.25"
    },
    accesorios: {
      franela: "Franela Premium",
      estuche: "Estuche Premium"
    }
  },
  {
    id: "E006", 
    clientName: "Sofía Mamani Quispe", 
    clientPhone: "76543210",
    sistemaLente: "Lejos", 
    materialName: "Antirreflejante", 
    frameName: "Sport Flex",
    total: 400, 
    montoPagado: 400, 
    estadoEntrega: "Entregado", 
    estadoPago: "Completo",
    fechaVenta: "2025-02-18", 
    fechaEntregaEstimada: "2025-02-25",
    vendedor: "María López", 
    registradoPor: "María López",
    pagos: [{ monto: 400, metodo: "Mixto", fecha: "2025-02-18", registradoPor: "María López", detalleMixto: { qr: 200, efectivo: 200 } }],
    tiendaId: "1", 
    tiendaNombre: "Óptica Centro",
    medidas: {
      lejosDerecho: { esfera: "-1.75", cilindro: "-0.50", eje: "180", av: "20/20" },
      lejosIzquierdo: { esfera: "-1.50", cilindro: "-0.25", eje: "175", av: "20/20" },
      cercaDerecho: { esfera: "+1.50", cilindro: "-0.25", eje: "180", av: "20/20" },
      cercaIzquierdo: { esfera: "+1.50", cilindro: "-0.25", eje: "175", av: "20/20" },
      dip: "65",
      add: "+2.50"
    },
    accesorios: {
      franela: "Franela Básica",
      estuche: "Estuche Básico"
    }
  },
  {
    id: "E007", 
    clientName: "Diego Torres Vargas", 
    clientPhone: "77654321",
    sistemaLente: "Bifocal", 
    materialName: "Fotocromático", 
    frameName: "Classic Round",
    total: 330, 
    montoPagado: 150, 
    estadoEntrega: "Pendiente", 
    estadoPago: "Parcial",
    fechaVenta: "2025-03-02", 
    fechaEntregaEstimada: "2025-03-09",
    vendedor: "Dr. Carlos Mendoza", 
    registradoPor: "Dr. Carlos Mendoza",
    pagos: [{ monto: 150, metodo: "Efectivo", fecha: "2025-03-02", registradoPor: "Dr. Carlos Mendoza" }],
    tiendaId: "3", 
    tiendaNombre: "Óptica Sur",
    medidas: {
      lejosDerecho: { esfera: "-2.25", cilindro: "-0.50", eje: "180", av: "20/20" },
      lejosIzquierdo: { esfera: "-2.00", cilindro: "-0.25", eje: "175", av: "20/20" },
      cercaDerecho: { esfera: "+1.75", cilindro: "-0.25", eje: "180", av: "20/20" },
      cercaIzquierdo: { esfera: "+1.75", cilindro: "-0.25", eje: "175", av: "20/20" },
      dip: "64",
      add: "+2.50"
    },
    accesorios: {
      franela: "Franela Económica",
      estuche: "Estuche Premium"
    }
  },
];

let state: Entrega[] = initialEntregas;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot() {
  return state;
}

export function setEntregas(updater: (prev: Entrega[]) => Entrega[]) {
  state = updater(state);
  emit();
}

export function useEntregas() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Devuelve el pedido asociado a una venta unificada (VTA-XXX) */
export function getEntregaByVentaId(ventaId?: string | null): Entrega | undefined {
  if (!ventaId) return undefined;
  return state.find((e) => e.ventaId === ventaId);
}

/** Hook reactivo para obtener el pedido de una venta unificada */
export function useEntregaByVentaId(ventaId?: string | null): Entrega | undefined {
  const entregas = useEntregas();
  if (!ventaId) return undefined;
  return entregas.find((e) => e.ventaId === ventaId);
}

export function marcarEntregado(id: string) {
  setEntregas((prev) => prev.map((e) => (e.id === id ? { ...e, estadoEntrega: "Entregado" } : e)));
}

export function registrarPago(
  id: string,
  pago: PagoRegistro,
) {
  setEntregas((prev) =>
    prev.map((e) => {
      if (e.id !== id) return e;
      const nuevoMontoPagado = e.montoPagado + pago.monto;
      const nuevoEstadoPago: EstadoPago = nuevoMontoPagado >= e.total ? "Completo" : "Parcial";
      return { ...e, montoPagado: nuevoMontoPagado, estadoPago: nuevoEstadoPago, pagos: [...e.pagos, pago] };
    }),
  );
}