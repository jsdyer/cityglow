export function coords({ lat, lon }, x, y) {
  return [
    lat + ((0.5 - y) * 80) / 111.195,
    lon + ((x - 0.5) * 120) / (111.195 * Math.cos((lat * Math.PI) / 180)),
  ];
}
export function measure(row, i) {
  const v = row?.[i];
  return Number.isFinite(v) ? v * (i >= 3 ? 100 : 1) : null;
}
export function segments(values, x, y) {
  let continuous = false,
    d = "";
  values.forEach((v, i) => {
    if (v === null) {
      continuous = false;
      return;
    }
    d += (continuous ? "L" : "M") + x(i) + " " + y(v);
    continuous = true;
  });
  return d;
}
export const bounded = (v, lo, hi, def) =>
  v !== null && Number.isInteger(+v) && +v >= lo && +v <= hi ? +v : def;
export const fmt = (v) =>
  v === null
    ? "No value"
    : v.toLocaleString("en-CA", { maximumSignificantDigits: 5 });
