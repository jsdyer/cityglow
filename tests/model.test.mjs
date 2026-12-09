import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { measure, coords, segments, bounded } from "../web/model.mjs";
const file = (f) => new URL("../web/" + f, import.meta.url),
  get = (f) => JSON.parse(readFileSync(file(f)));
test("missing years break lines and zero survives", () => {
  assert.equal(measure([null], 0), null);
  assert.equal(measure([0], 0), 0);
  assert.equal(measure([0, 0, 0, 0.41], 3), 41);
  assert.equal(
    segments(
      [1, null, 0, 3],
      (i) => i,
      (v) => v,
    ),
    "M0 1M2 0L3 3",
  );
  assert.equal(bounded(null, 0, 100, 50), 50);
});
test("every place has two maps and an indexed area", () => {
  const { names } = get("regions/index.json");
  for (const p of get("maps/index.json").places) {
    assert.deepEqual(coords(p, 0.5, 0.5), [p.lat, p.lon]);
    assert.ok(coords(p, 0, 0)[0] > p.lat && coords(p, 0, 0)[1] < p.lon);
    for (const year of [2012, 2016])
      assert.ok(existsSync(file("maps/" + p.slug + "-" + year + ".webp")));
    assert.ok(names[p.area]);
  }
});
test("worldwide index resolves to real series", () => {
  const { names, years, fields } = get("regions/index.json");
  let count = 0;
  for (const iso of new Set(Object.values(names).map((n) => n[3])))
    for (const [k, s] of Object.entries(get("regions/" + iso + ".json"))) {
      count++;
      assert.equal(names[k][3], iso);
      for (const [year, row] of Object.entries(s)) {
        assert.ok(years.includes(+year));
        assert.equal(row.length, fields.length);
        assert.ok(row.every((v) => v === null || Number.isFinite(v)));
      }
    }
  assert.equal(count, Object.keys(names).length);
});
