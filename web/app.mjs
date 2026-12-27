import { $, el, button, svg, get, share, fold, find } from "./ui.mjs";
import { coords, measure, segments, bounded, fmt } from "./model.mjs";
import { openLights } from "./lights.mjs";
const q = new URLSearchParams(location.hash.slice(1));
const game = !location.hash || q.has("lights");
let pending;
if (game) {
  openLights(q);
  $("lights-open").onclick = event => {
    event.preventDefault();
    pending = $("lights-open").hash;
    $("lights-open").textContent = "Loading comparison…";
  };
}
const metrics = [
  [
    "Mean radiance",
    "Average across the area, on the published Black Marble scale.",
  ],
  [
    "Median radiance",
    "Half the measured pixels are at or below this brightness.",
  ],
  [
    "Mean away from gas flares",
    "Average after excluding locations within 5 km of known flare sites.",
  ],
  ["Good quality (%)", "Share of pixels classified as good quality."],
  ["Missing (%)", "Share of pixels without a value."],
];
const colours = ["#ffca67", "#83ece3"];
const rng = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (x) => Math.min(1, Math.max(0, x));
async function start() {
  const [{ places, url }, { names, years, fields }] = await Promise.all([
    get("maps/index.json"),
    get("regions/index.json"),
  ]);
  let starting = game;
  let p = places.find((v) => v.slug === q.get("city")) || places[0],
    a = names[q.get("a")] instanceof Array ? q.get("a") : p.area,
    b = q.has("b")
      ? Array.isArray(names[q.get("b")])
        ? q.get("b")
        : ""
      : "CAN007008";
  let metric = bounded(q.get("m"), 0, 4, 0),
    year = bounded(q.get("year"), years[0], years.at(-1), years.at(-1)),
    split = bounded(q.get("split"), 0, 100, 50),
    timer = null,
    version = 0,
    series = [],
    csv;
  const label = (k) =>
    [...new Set(names[k].slice(0, 3).filter(Boolean))].join(", ");
  const short = (k) => names[k][0] || names[k][1] || names[k][2];
  const aliases = {};
  for (const v of places) {
    $("city").add(new Option(v.title, v.slug));
    aliases[v.area] = (aliases[v.area] || "") + " " + v.title;
  }
  const options = Object.keys(names).map((k) => ({
    k,
    label: label(k) + " · " + k,
    key: fold(label(k) + " " + k + " " + (aliases[k] || "")),
  }));
  function save() {
    $("drawer").hidden = names[a][3] !== "CAN";
    $("drawer").href =
      "/datadrawer/?" +
      new URLSearchParams({
        drawer: "glow",
        id: a,
        from: "2012-01",
        to: year + "-01",
      }) +
      "#explore";
    const state = { city: p.slug, split, a, b, m: metric, year };
    if (starting) $("share").href = "#" + new URLSearchParams(state);
    else share(state);
  }
  function slide(v, persist = true) {
    split = v;
    $("map").style.setProperty("--pos", v + "%");
    $("swipe").value = v;
    $("swipe").setAttribute("aria-valuetext", v + "% of the frame shows 2012");
    $("left").hidden = v < 23;
    $("right").hidden = v > 77;
    $("rule").hidden = !v || v === 100;
    if (persist) save();
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    $("blink").textContent = "Blink";
  }
  function set(v) {
    stop();
    slide(v);
  }
  $("swipe").oninput = () => set(+$("swipe").value);
  $("before").onclick = () => set(100);
  $("after").onclick = () => set(0);
  $("both").onclick = () => set(50);
  $("blink").onclick = () => {
    if (timer) {
      stop();
      save();
      return;
    }
    $("blink").textContent = "Stop blinking";
    slide(100, false);
    timer = setInterval(() => slide(split ? 0 : 100, false), 1100);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer) {
      stop();
      save();
    }
  });
  function position(x, y) {
    $("coords").textContent =
      (x === 0.5 && y === 0.5 ? "Centre" : "Selected point") +
      " · " +
      coords(p, x, y)
        .map((n) => n.toFixed(3) + "°")
        .join(", ");
  }
  const map = $("map");
  function drag(e) {
    const r = map.getBoundingClientRect(),
      x = clamp((e.clientX - r.left) / r.width);
    set(Math.round(100 * x));
    position(x, clamp((e.clientY - r.top) / r.height));
  }
  map.onpointerdown = (e) => {
    map.setPointerCapture(e.pointerId);
    drag(e);
  };
  map.onpointermove = (e) => {
    if (map.hasPointerCapture(e.pointerId)) drag(e);
  };
  function showMap() {
    stop();
    $("city").value = p.slug;
    $("title").textContent = p.title;
    $("note").textContent = p.note;
    position(0.5, 0.5);
    $("tiles").replaceChildren();
    for (const y of [2012, 2016]) {
      const im = $(y === 2012 ? "early" : "late");
      im.onerror = () => {
        $("error").textContent = "A night map failed to load. Try reloading.";
      };
      im.alt = p.title + " at night in the " + y + " composite";
      im.src = "maps/" + p.slug + "-" + y + ".webp";
      for (const [i, j] of p.tiles) {
        const link = el("a", y + " · " + i + "/" + j);
        link.href = url
          .replace("{year}", y)
          .replace("{y}", i)
          .replace("{x}", j);
        $("tiles").append(link);
      }
    }
    slide(split);
  }
  function choose(v) {
    const old = a;
    p = v;
    a = p.area;
    if (b === a) b = old !== a ? old : "";
    split = 50;
    showMap();
    refresh();
  }
  $("city").onchange = () =>
    choose(places.find((v) => v.slug === $("city").value));
  $("random").onclick = () => choose(rng(places.filter((v) => v !== p)));
  for (const [name, slug, m] of [
    ["Follow the harbour", "halifax", 0],
    ["Exclude flare sites", "fort-mcmurray", 2],
    ["Find the middle pixel", "whitehorse", 1],
    ["Look across the Fraser", "langley", 0],
  ]) {
    $("ideas").append(
      button(name, () => {
        metric = m;
        choose(places.find((v) => v.slug === slug));
        $("city").scrollIntoView({ block: "center" });
      }),
    );
  }
  find("a", "aList", options, (r) => {
    a = r.k;
    refresh();
  });
  find("b", "bList", options, (r) => {
    b = r.k;
    refresh();
  });
  $("home").onclick = () => {
    a = p.area;
    refresh();
  };
  $("remove").onclick = () => {
    b = "";
    refresh();
  };
  $("world").onclick = () => {
    a = rng(options).k;
    refresh();
  };
  metrics.forEach(([name], i) => $("metric").add(new Option(name, i)));
  $("metric").onchange = () => {
    metric = +$("metric").value;
    refresh();
  };
  const cache = new Map(),
    plot = $("plot"),
    slider = $("scrub");
  slider.min = years[0];
  slider.max = years.at(-1);
  slider.oninput = () => {
    year = +slider.value;
    draw();
  };
  const x = (i) => 69 + (388 * i) / (years.length - 1);
  function inspect(e) {
    const r = plot.getBoundingClientRect();
    year =
      years[
        Math.round(
          clamp((((e.clientX - r.left) * 480) / r.width - 69) / 388) *
            (years.length - 1),
        )
      ];
    draw();
  }
  plot.onpointerdown = (e) => {
    plot.setPointerCapture(e.pointerId);
    inspect(e);
  };
  plot.onpointermove = (e) => {
    if (plot.hasPointerCapture(e.pointerId) || e.pointerType === "mouse")
      inspect(e);
  };
  const val = (v) => fmt(v) + (v !== null && metric >= 3 ? "%" : "");
  function draw() {
    save();
    slider.value = year;
    $("year").textContent = year;
    const i = years.indexOf(year),
      vs = series.flatMap((s) => s.v).filter((v) => v !== null),
      lo = Math.min(0, ...vs),
      hi = Math.max(metric >= 3 ? 100 : 0, ...vs) || 1;
    const y = (v) => 192 - (170 * (v - lo)) / (hi - lo);
    plot.replaceChildren();
    $("legend").replaceChildren();
    plot.setAttribute(
      "aria-label",
      metrics[metric][0] + " by year. Values in the table below.",
    );
    const add = (tag, attrs, t) => plot.append(svg(tag, attrs, t));
    for (let n = 0; n <= 4; n++) {
      const v = lo + (n * (hi - lo)) / 4;
      add("path", { d: "M69 " + y(v) + "H457", stroke: "#507179" });
      add(
        "text",
        {
          x: 61,
          y: y(v) + 5,
          "text-anchor": "end",
          fill: "white",
          "font-size": 15,
        },
        v.toLocaleString("en-CA", { maximumSignificantDigits: 3 }),
      );
    }
    years.forEach((v, j) => {
      if (!(j % 3) || j === years.length - 1)
        add(
          "text",
          { x: x(j), y: 220, fill: "white", "text-anchor": "middle" },
          v,
        );
    });
    add("path", { d: "M" + x(i) + " 10V194", stroke: "#fff", opacity: 0.65 });
    series.forEach(({ k, v }, n) => {
      add("path", {
        d: segments(v, x, y),
        fill: "none",
        stroke: colours[n],
        "stroke-width": 3,
        "stroke-dasharray": n ? "7 5" : "none",
      });
      v.forEach((t, j) => {
        if (t !== null)
          add("circle", {
            cx: x(j),
            cy: y(t),
            r: i === j ? 6 : 3,
            fill: colours[n],
            stroke: "#102c35",
          });
      });
      const row = el("div");
      row.append(el("strong", val(v[i]) + " · "), label(k));
      $("legend").append(row);
    });
    const v = series[0]?.v;
    $("change").textContent =
      v && v[0] != null && v[i] != null && i
        ? short(a) +
          " changed by " +
          fmt(v[i] - v[0]) +
          (metric >= 3 ? " percentage points" : "") +
          " from " +
          years[0] +
          " to " +
          year +
          "."
        : "";
  }
  async function refresh() {
    const token = ++version,
      keys = [...new Set([a, b].filter(Boolean))];
    $("metric").value = metric;
    $("hint").textContent = metrics[metric][1];
    $("remove").disabled = !b;
    $("ids").textContent = keys.map((k) => k + " · " + label(k)).join(" / ");
    series = [];
    draw();
    $("table").replaceChildren();
    $("csv").hidden = true;
    $("legend").textContent = "Loading annual values…";
    try {
      const rows = await Promise.all(
        keys.map(async (k) => {
          const iso = names[k][3];
          if (!cache.has(iso)) cache.set(iso, get("regions/" + iso + ".json"));
          const data = (await cache.get(iso))[k];
          return { k, v: years.map((y) => measure(data[y], metric)) };
        }),
      );
      if (token !== version) return;
      series = rows;
      draw();
      const data = [
        [
          "Year",
          ...keys.map(
            (k) => k + " " + fields[metric] + (metric >= 3 ? " percent" : ""),
          ),
        ],
        ...years.map((y, i) => [y, ...series.map((s) => s.v[i])]),
      ];
      data.forEach((row, i) => {
        const tr = el("tr");
        row.forEach((v, j) =>
          tr.append(el(i && j ? "td" : "th", i && j ? val(v) : v)),
        );
        $("table").append(tr);
      });
      if (csv) URL.revokeObjectURL(csv);
      csv = URL.createObjectURL(
        new Blob([data.map((r) => r.join(",")).join("\r\n") + "\r\n"], {
          type: "text/csv",
        }),
      );
      $("csv").href = csv;
      $("csv").hidden = false;
    } catch {
      cache.clear();
      if (token === version)
        $("legend").textContent =
          "Annual values unavailable. Try another region or reload.";
    }
  }
  showMap();
  await refresh();
  starting = false;
  if (game) {
    function compare(hash) {
      const selection = new URLSearchParams(hash.slice(1));
      b = selection.get("b");
      year = Number(selection.get("year"));
      metric = 0;
      choose(places.find((v) => v.slug === selection.get("city")));
      $("numbers").scrollIntoView({block: "start"});
      $("a").focus({preventScroll:true});
    }
    $("lights-open").onclick = (event) => {
      event.preventDefault();
      compare($("lights-open").hash);
    };
    if (pending) {
      $("lights-open").textContent = "Compare regions ↓";
      compare(pending);
    }
  }
}
start().catch((e) => {
  $("error").textContent = "Could not load the atlas. Reload to try again.";
  console.error(e);
});
