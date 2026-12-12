import { describe, expect, it } from "vitest";
import { calcularPago, PAGO_INICIAL } from "@/lib/pagoAlEntregar";

const form = (cambios = {}) => ({ ...PAGO_INICIAL, activo: true, ...cambios });

describe("calcularPago", () => {
  it("acepta el saldo exacto", () => {
    expect(calcularPago(form({ monto: "60" }), 60)).toEqual({
      pago: { monto: 60, metodo: "Efectivo", detalleMixto: undefined },
      error: null,
    });
  });

  it("acepta un pago parcial", () => {
    expect(calcularPago(form({ metodo: "QR", monto: "10.5" }), 60).error).toBeNull();
  });

  it.each(["", "0", "-5", "abc"])("rechaza el monto %j", (monto) => {
    expect(calcularPago(form({ monto }), 60).error).not.toBeNull();
  });

  it("rechaza un monto mayor al saldo", () => {
    expect(calcularPago(form({ monto: "60.01" }), 60).error).not.toBeNull();
  });

  it("suma el mixto sin errores de decimales", () => {
    const r = calcularPago(form({ metodo: "Mixto", qr: "0.1", efectivo: "0.2" }), 0.3);
    expect(r.error).toBeNull();
    expect(r.pago).toEqual({ monto: 0.3, metodo: "Mixto", detalleMixto: { qr: 0.1, efectivo: 0.2 } });
  });

  it("rechaza un mixto con una parte vacía o negativa", () => {
    expect(calcularPago(form({ metodo: "Mixto", qr: "60" }), 60).error).not.toBeNull();
    expect(calcularPago(form({ metodo: "Mixto", qr: "-10", efectivo: "70" }), 60).error).not.toBeNull();
  });
});
