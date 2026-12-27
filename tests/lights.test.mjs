import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { crossings } from "../web/lights.mjs";

const read = path => JSON.parse(fs.readFileSync(new URL("../web/"+path, import.meta.url)));
const {places} = read("maps/index.json");
const canada = read("regions/CAN.json");
const {years} = read("regions/index.json");
const cities = places.map(p => ({...p,values:years.map(y => canada[p.area]?.[y]?.[0])}));
test("first strict lead with measured annual values", () => {
  const pairs = crossings({cities,years});
  assert.equal(pairs.length, 7);
  assert.equal(pairs[0].id, "toronto");
  assert.equal(years[pairs[0].pass],2016);
  assert.deepEqual(pairs[0].choices,[2015,2016,2017]);
  for (const {a,b,pass,choices} of pairs) {
    assert.ok(choices.includes(years[pass]));
    assert.ok(a.values.slice(0,pass).every((v,i)=>v<=b.values[i]));
    assert.ok(a.values[pass] > b.values[pass]);
  }
});
test("no invented lead on a tie, missing row, or duplicate area", () => {
  const a = {area:"A",slug:"a",values:[0,1,2,1]};
  const count = (area,values) => crossings({years:[1,2,3,4],cities:[a,{area,slug:"b",values}]});
  assert.equal(count("A",[2,1,1,0]).length,0);
  assert.equal(count("B",[2,null,1,0]).length,0);
  assert.equal(count("B",[2,1,1,0])[0].pass,2);
  assert.equal(count("B",[0,1,1,0]).length,0);
});
