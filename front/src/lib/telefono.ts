// Celulares con formato estándar "+591 71220699" (la base de datos ya los guarda así).

/** Solo el número local (sin el código de país): "+591 71220699" → "71220699". */
export const numeroLocal = (celular?: string | null) => {
  const v = (celular || "").trim();
  const partes = v.split(" ");
  return (v.startsWith("+") && partes.length > 1 ? partes.slice(1).join("") : v).replace(/\D/g, "");
};

/** Enlace de WhatsApp, o null si el número no parece un celular. */
export const enlaceWhatsApp = (celular?: string | null, mensaje?: string): string | null => {
  const v = (celular || "").trim();
  if (!v) return null;
  const local = numeroLocal(v);
  let completo: string;
  if (!v.startsWith("+") || v.startsWith("+591")) {
    // Bolivia: celulares de 8 dígitos que empiezan con 6 o 7 (los fijos no tienen WhatsApp).
    if (!/^[67]\d{7}$/.test(local)) return null;
    completo = `591${local}`;
  } else {
    completo = v.replace(/\D/g, "");
    if (completo.length < 10) return null;
  }
  return `https://wa.me/${completo}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ""}`;
};
