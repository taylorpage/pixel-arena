// Random-looking numbers that are always the same for the same place.
export const hash = (x: number, y: number, n = 0) => { // from 0 up to 1, always the same for the same place
  let h = Math.imul(x + 71, 374761393) ^ Math.imul(y + 13, 668265263) ^ Math.imul(n + 5, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// Smooth random hills from 0 to 1, each about size pixels wide. wrap: how many of them until it repeats.
export function hills(x: number, y: number, size: number, n: number, wrap = 1e6) {
  const i = Math.floor(x / size), j = Math.floor(y / size), u = x / size - i, v = y / size - j;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), at = (p: number, q: number) => hash((i + p) % wrap, (j + q) % wrap, n);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}
