import { $, button, el, svg } from "./ui.mjs";
import { segments } from "./model.mjs";

// Only use complete series. Order each pair by who was behind at the start.
export function crossings({ cities, years }) {
  const pairs = [];
  const full = cities.filter(c => c.values.length === years.length && c.values.every(Number.isFinite));
  full.forEach((one, i) => {
    for (const two of full.slice(i + 1)) {
      const [a, b] = one.values[0] < two.values[0] ? [one,two] : [two,one];
      if (a.area === b.area || a.values[0] === b.values[0]) continue;
      const pass = a.values.findIndex((v, j) => v > b.values[j]);
      if (pass < 1) continue;
      const id = a.slug === "toronto" && b.slug === "montreal" ? "toronto" : a.slug+"-vs-"+b.slug;
      const offset = id === "toronto" ? 1 : (a.slug.length + b.slug.length) % 3;
      const first = Math.max(1, Math.min(pass - offset, years.length - 3));
      pairs.push({a,b,pass,id,choices:years.slice(first,first+3)});
    }
  });
  return pairs.sort((x,y) => Number(y.id === "toronto") - Number(x.id === "toronto"));
}

export function openLights(query) {
  const seed = JSON.parse($("annual-data").textContent);
  const { years } = seed, pairs = crossings(seed);
  if (!pairs.length) return;
  let pair = pairs.find(p => p.id === query.get("lights")) || pairs[0];
  let answered, index;
  const slider = $("lights-year"), plot = $("lights-chart");
  const colors = ["#ffca67", "#83ece3"];
  slider.min = years[0];
  slider.max = years.at(-1);
  function writeState() {
    const params = new URLSearchParams({lights:pair.id,view:answered ? "answer" : "play"});
    if (answered && index !== pair.pass) params.set("year", years[index]);
    history.replaceState(null,"","#"+params);
    $("lights-copy").textContent = answered ? "Copy result" : "Copy challenge";
    $("lights-open").href = "#" + new URLSearchParams({
      city:pair.a.slug,a:pair.a.area,b:pair.b.area,year:years[index],m:0,split:50
    });
  }
  function readYear(i) {
    const {a,b} = pair;
    index = i;
    const year = years[i];
    const digits = a.values[0] > 5 ? 2 : 4;
    const value = c => c.values[i].toFixed(digits);
    const leader = a.values[i] > b.values[i] ? a : b;
    const lead = a.values[i] === b.values[i] ? "Tie" :
        (leader.name.startsWith("Division") ? leader.title+" area" : leader.name) + " leads";
    const text = `${year} · ${lead}`;
    slider.value = year;
    slider.setAttribute("aria-valuetext", `${text}. ${a.name} ${value(a)}, ${b.name} ${value(b)}`);
    $("lights-reading").textContent = text;
    $("lights-values").replaceChildren(...[a,b].map(c => {
      const item = el("span", c.name.startsWith("Division") ? c.title : c.name);
      item.append(el("strong",value(c)));
      return item;
    }));
    const values = a.values.concat(b.values);
    const lo = Math.min(...values), hi = Math.max(...values);
    const x = j => 49 + j * 290 / (years.length-1);
    const y = v => 88 - 73 * (v-lo) / (hi-lo);
    plot.replaceChildren();
    plot.setAttribute("aria-label",`Mean radiance from ${years[0]} to ${years.at(-1)}. ${a.title} solid, ${b.title} dashed. ${text}.`);
    const add = (tag, attrs, t) => plot.append(svg(tag,attrs,t));
    for (const limit of [hi,lo]) {
      add("path",{d:`M49 ${y(limit)}H339`,stroke:"#fff",opacity:0.18});
      add("text",{x:43,y:y(limit)+4,fill:"#d3e3ed","font-size":12,"text-anchor":"end"},limit.toPrecision(3));
    }
    years.forEach((v,j) => {
      if (j%3 !== 0 && j !== i) return;
      add("path",{d:`M${x(j)} 6V96`,stroke:"#fff",opacity:j===i ? .9 : .16});
      if (!(j%3)) add("text",{x:x(j),y:112,fill:"#d3e3ed","font-size":13,"text-anchor":"middle"},v);
    });
    [a,b].forEach(({values},n) => {
      add("path",{d:segments(values,x,y),fill:"none",stroke:colors[n],"stroke-width":2.7,"stroke-dasharray":n?"5 4":"none"});
      values.forEach((v,j)=>add("circle",{cx:x(j),cy:y(v),r:i===j?5:2.3,fill:colors[n],stroke:"#071b24"}));
    });
    writeState();
  }
  function render(answer, guess, selected) {
    const {a,b,pass,choices} = pair;
    const correct = years[pass];
    answered = answer;
    index = 0;
    $("lights").hidden = false;
    $("lights-tag").textContent = `Night lights from space · ${years[0]}–${years.at(-1)}`;
    const title = $("lights-title"), result = $("lights-result");
    const city = c => c.name.startsWith("Division") ? "the "+c.title+" area" : c.name;
    const first = city(a).replace(/^the /,"The ");
    title.textContent = answer ? `${correct} · ${first} takes the lead` :
      `When did ${city(a)} first outshine ${city(b)}?`;
    const prompt = guess == null ? "" : guess===correct ? "You got it! " : `You picked ${guess}. `;
    const after = a.values.findIndex((v,j)=>j>pass && v<=b.values[j]);
    const until = after<0 ? `through ${years.at(-1)}` : `until ${years[after]}`;
    result.textContent = answer ?
      `${prompt}${city(b).replace(/^the /,"The ")} led in ${years[pass-1]}. ${first} stayed ahead ${until}.` :
      `${city(b).replace(/^the /,"The ")} was brighter in ${years[0]}. Pick a year.`;
    const edition = answer ? 2016 : 2012;
    $("lights-photos").replaceChildren(...[a,b].map(c => {
      const fig = el("figure"), img = el("img");
      img.width = 720;
      img.height = 480;
      img.alt = c.title+" at night";
      img.src = `maps/${c.slug}-${edition}.webp`;
      const cap = el("figcaption",c.title);
      if (c.title !== c.name) cap.append(el("span",c.name));
      fig.append(img,cap,el("small","NASA · "+edition));
      return fig;
    }));
    $("lights-areas").textContent = [a,b].map(c=>`${c.title} uses ${c.name} (${c.area}).`).join(" ");
    $("lights-picks").hidden = answer;
    $("lights-picks").replaceChildren(...choices.map(y=>button(y,()=>render(true,y))));
    for(const id of ["lights-review","lights-next","lights-retry"]) $(id).hidden = !answer;
    if(answer) readYear(years.includes(selected) ? years.indexOf(selected) : pass);
    else writeState();
    if (guess != null) title.focus({preventScroll:true});
  }
  slider.oninput = () => readYear(years.indexOf(+slider.value));
  function pickYear(e) {
    const r = plot.getBoundingClientRect();
    const ratio = ((e.clientX - r.left) * 360/r.width - 49)/290;
    readYear(Math.round(Math.min(1,Math.max(0,ratio))*(years.length-1)));
  }
  plot.onpointerdown = e => { plot.setPointerCapture(e.pointerId); pickYear(e); };
  plot.onpointermove = e => { if (plot.hasPointerCapture(e.pointerId)) pickYear(e); };
  $("lights-copy").onclick = async () => {
    writeState();
    try {
      await navigator.clipboard.writeText(location.href);
      $("lights-copy").textContent = "Copied!";
    } catch { $("lights-copy").textContent = "Copy the address above"; }
  };
  function play() {
    render(false);
    $("lights-title").focus({preventScroll:true});
    $("lights").scrollIntoView({block:"start"});
  }
  $("lights-next").onclick = () => { pair = pairs[(pairs.indexOf(pair)+1)%pairs.length]; play(); };
  $("lights-retry").onclick = play;
  render(query.get("view")==="answer", null, +query.get("year"));
}
