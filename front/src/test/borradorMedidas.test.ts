import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useState } from "react";
import { medidasDesde, useBorradorMedidas, type MedidasEnCurso } from "@/hooks/useBorradorMedidas";
import { completarMedidas } from "@/lib/medidas";
import type { MedidaGuardada } from "@/api/ClientesApi";

const v = { esfera: "", cilindro: "", eje: "", av: "" };
const nada = medidasDesde(null);

describe("campos vacíos como 0", () => {
  it("llena lejos y calcula cerca con ADD", () => {
    const m = completarMedidas({ ...nada, lejosDerecho: { ...v, esfera: "-1.00" }, add: "2.00" });
    expect(m.lejosDerecho).toEqual({ esfera: "-1.00", cilindro: "0.00", eje: "0", av: "" });
    expect(m.lejosIzquierdo).toEqual({ esfera: "0.00", cilindro: "0.00", eje: "0", av: "" });
    expect([m.cercaDerecho.esfera, m.cercaIzquierdo.esfera]).toEqual(["1.00", "2.00"]);
  });
  it("sin ADD no inventa cerca, y en blanco queda en blanco", () => {
    expect(completarMedidas({ ...nada, lejosDerecho: { ...v, esfera: "1.00" } }).cercaDerecho).toEqual(v);
    expect(completarMedidas(nada)).toEqual(nada);
  });
  it("solo cerca no toca lejos", () => {
    const m = completarMedidas({ ...nada, soloCerca: true, cercaDerecho: { ...v, esfera: "2.00" } });
    expect(m.cercaIzquierdo.esfera).toBe("0.00");
    expect(m.lejosDerecho).toEqual(v);
  });
});

describe("borrador de medidas", () => {
  beforeEach(() => localStorage.clear());
  const abrir = () => renderHook(() => {
    const [cliente, setCliente] = useState<string | null>(null);
    const [m, setM] = useState<MedidasEnCurso>(nada);
    return { cliente, setCliente, m, setM, ...useBorradorMedidas(cliente, m, setM) };
  });
  const elegir = (h: ReturnType<typeof abrir>, id: string, g: MedidaGuardada | null = null) => {
    let r = false;
    act(() => { h.result.current.setM(nada); h.result.current.setCliente(id); });
    act(() => { r = h.result.current.iniciar(id, g); });
    return r;
  };
  const escribir = (h: ReturnType<typeof abrir>, esfera: string) =>
    act(() => h.result.current.setM((p) => ({ ...p, lejosDerecho: { ...p.lejosDerecho, esfera } })));

  it("recupera al volver, solo para ese cliente, aun a media escritura", () => {
    const h = abrir();
    elegir(h, "1"); escribir(h, "025"); h.unmount();
    const h2 = abrir();
    expect(elegir(h2, "2")).toBe(false);
    expect(elegir(h2, "1")).toBe(true);
    expect(h2.result.current.m.lejosDerecho.esfera).toBe("0.25");
  });
  it("no guarda nada si no se escribió, y se borra al guardar", () => {
    const h = abrir();
    elegir(h, "1");
    expect(localStorage.length).toBe(0);
    escribir(h, "1.00");
    expect(localStorage.length).toBe(1);
    act(() => { h.result.current.descartar("1"); h.result.current.setCliente(null); h.result.current.setM(nada); });
    expect(localStorage.length).toBe(0);
  });
  it("soltar y volver a elegir al mismo cliente no pisa el borrador", () => {
    const h = abrir();
    elegir(h, "1"); escribir(h, "1.00");
    act(() => { h.result.current.setCliente(null); h.result.current.setM(nada); });
    expect(elegir(h, "1")).toBe(true);
  });
  it("si después se guardó otra medida, manda la guardada", () => {
    const h = abrir();
    elegir(h, "1"); escribir(h, "1.00"); h.unmount();
    const nueva = { id: "9", lejosDerecho: { ...v, esfera: "3.00" }, lejosIzquierdo: v, cercaDerecho: v, cercaIzquierdo: v, dip: "", add: "" } as unknown as MedidaGuardada;
    const h2 = abrir();
    expect(elegir(h2, "1", nueva)).toBe(false);
    expect(h2.result.current.m.lejosDerecho.esfera).toBe("3.00");
  });
});
