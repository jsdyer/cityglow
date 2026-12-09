export const $ = (id) => document.getElementById(id);
export function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
export function svg(tag, attrs, text) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text != null) n.textContent = text;
  return n;
}
export function button(text, click) {
  const b = el("button", text);
  b.type = "button";
  b.onclick = click;
  return b;
}
export const fold = (v) =>
  v
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export async function get(file) {
  const r = await fetch(file);
  if (!r.ok) throw Error(file);
  return r.json();
}
export function share(p, hash = true) {
  const url = new URL(location.href);
  if (hash) url.hash = new URLSearchParams(p);
  else url.search = new URLSearchParams(p);
  history.replaceState(null, "", url);
  $("share").href = url;
}
export function find(input, list, rows, choose) {
  const field = $(input),
    out = $(list);
  function search() {
    const s = fold(field.value);
    out.replaceChildren();
    if (!s) return;
    const words = s.split(" "),
      matches = rows
        .filter((r) => words.every((w) => r.key.includes(w)))
        .sort(
          (a, b) => Number(b.key.startsWith(s)) - Number(a.key.startsWith(s)),
        );
    for (const r of matches.slice(0, 12))
      out.append(
        button(r.label, () => {
          field.value = "";
          out.replaceChildren();
          choose(r);
          field.focus();
        }),
      );
    if (!matches.length) out.textContent = "No matches. Try another spelling.";
  }
  field.oninput = search;
  field.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      out.querySelector("button")?.click();
    }
    if (e.key === "Escape") {
      field.value = "";
      search();
    }
  };
}
