import { describe, expect, it } from "vitest";
import { esSoloCerca, expandirMedida } from "@/lib/medidas";
import { formatOpticalValue } from "@/api/ClientesApi";

describe("escritura rápida de medidas", () => {
  it.each([
    ["025", "0.25"], ["050", "0.50"], ["075", "0.75"], ["100", "1.00"], ["125", "1.25"],
    ["375", "3.75"], ["1025", "10.25"], ["-025", "-0.25"], ["+250", "+2.50"],
    ["1.25", "1.25"], ["2", "2"], ["10", "10"], ["-", "-"], ["", ""],
  ])("%s → %s", (escrito, esperado) => expect(expandirMedida(escrito)).toBe(esperado));

  it("se aplica a esfera y cilindro, no al eje", () => {
    expect(formatOpticalValue("200", "esfera")).toBe("2.00");
    expect(formatOpticalValue("-375", "esfera")).toBe("-3.75");
    expect(formatOpticalValue("125", "cilindro")).toBe("-1.25");
    expect(formatOpticalValue("125", "eje")).toBe("125");
  });
});

describe("solo cerca", () => {
  const con = { esfera: "2.00", cilindro: "", eje: "" };
  const sin = { esfera: "", cilindro: "", eje: "" };
  it("reconoce la medida tomada solo de cerca", () => {
    expect(esSoloCerca({ lejosDerecho: sin, lejosIzquierdo: sin, cercaDerecho: con, cercaIzquierdo: con, add: "0" })).toBe(true);
    expect(esSoloCerca({ lejosDerecho: con, lejosIzquierdo: sin, cercaDerecho: con, cercaIzquierdo: con, add: "" })).toBe(false);
    expect(esSoloCerca({ lejosDerecho: sin, lejosIzquierdo: sin, cercaDerecho: con, cercaIzquierdo: con, add: "2.00" })).toBe(false);
    expect(esSoloCerca({ lejosDerecho: sin, lejosIzquierdo: sin, cercaDerecho: sin, cercaIzquierdo: sin })).toBe(false);
  });
});
