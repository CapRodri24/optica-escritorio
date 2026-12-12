// Nombres parecidos (para avisar antes de crear un producto u orgánico duplicado).

const normal = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

const distancia = (a: string, b: string) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length][b.length];
};

/** Iguales, uno contiene al otro, o se diferencian en pocas letras. */
export const nombreParecido = (a: string, b: string) => {
  const x = normal(a);
  const y = normal(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))) return true;
  return 1 - distancia(x, y) / Math.max(x.length, y.length) >= 0.8;
};

/** Pregunta antes de crear si ya existe algo parecido. true = seguir. */
export const confirmarSiHayParecidos = (nombre: string, existentes: string[], que: string) => {
  const parecidos = existentes.filter((e) => nombreParecido(nombre, e)).slice(0, 5);
  if (parecidos.length === 0) return true;
  return window.confirm(
    `Ya hay ${que} con nombre parecido:\n\n• ${parecidos.join("\n• ")}\n\n¿Es otro distinto y quieres crearlo igual?`
  );
};
