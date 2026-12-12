// src/lib/pagoAlEntregar.ts
import type { RegistrarPagoPayload } from "@/api/EntregasPendientesApi";

export interface PagoForm {
  activo: boolean;
  metodo: "Efectivo" | "QR" | "Mixto";
  monto: string;
  qr: string;
  efectivo: string;
}

export const PAGO_INICIAL: PagoForm = { activo: false, metodo: "Efectivo", monto: "", qr: "", efectivo: "" };

const centavos = (valor: string | number) => Math.round((Number(valor) || 0) * 100);

/** Convierte el formulario en un pago y valida contra el saldo, en centavos. */
export const calcularPago = (
  form: PagoForm,
  saldo: number
): { pago: RegistrarPagoPayload; error: string | null } => {
  const qr = centavos(form.qr);
  const efectivo = centavos(form.efectivo);
  const mixto = form.metodo === "Mixto";
  const monto = mixto ? qr + efectivo : centavos(form.monto);

  let error: string | null = null;
  if (mixto && (qr <= 0 || efectivo <= 0)) error = "QR y efectivo deben ser mayores a 0";
  else if (monto <= 0) error = "Ingresa un monto mayor a 0";
  else if (monto > centavos(saldo)) error = `El monto excede el saldo de Bs ${saldo.toFixed(2)}`;

  return {
    pago: {
      monto: monto / 100,
      metodo: form.metodo,
      detalleMixto: mixto ? { qr: qr / 100, efectivo: efectivo / 100 } : undefined,
    },
    error,
  };
};
