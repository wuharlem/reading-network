/* ---------- maps (DESIGN.md section 12) ----------
   Two pictures, each drawing one kind of thing: "lanes" = writers on a timeline with the lines of influence between them,
   "sun" = a sunburst of question > theme > book. They are drawn in lanes.js and sunburst.js; this file holds what they share.
   The addresses of two earlier maps (map-lineage, map-books) still lead to the ones that replaced them. */
const MAPS = { "map-lanes": "lanes", "map-sun": "sun", "map-lineage": "lanes", "map-books": "sun" };
const MAPT = { lanes: "mapLanes", sun: "mapSun" };
let mapSel = null,
  mapZoom =
    null; /* where the timeline was zoomed to on the history entry being come back to; drawLanes() uses it once */
/* put back what a map was showing when the reader left it (kept by mapKeep) */
function mapBack(m) {
  mapSel = typeof m.sel === "string" ? m.sel : null;
  if (typeof m.at === "string") sunAt = m.at;
  mapZoom = [m.k, m.x, m.y, m.w].every(Number.isFinite) && m.k >= 1 ? m : null;
}
/* write on the history entry what the map is showing now; zoom is the timeline's d3 transform and w the width it was drawn at */
function mapKeep(zoom, w) {
  const m = { sel: mapSel, at: sunAt };
  if (zoom) Object.assign(m, { k: +zoom.k.toFixed(3), x: Math.round(zoom.x), y: Math.round(zoom.y), w });
  trailKeep({ map: m });
}
/* influence between writers. A line on a book counts for the book's writers; cite and mention run from the citing side, so they are turned round */
function authorLines() {
  const m = new Map(),
    who = (id) => {
      const n = N.get(id);
      return !n ? [] : n.type === "author" ? [id] : n.type === "book" ? authorsOf(id).map((x) => x.id) : [];
    };
  for (const l of OUT.values())
    for (const e of l) {
      if (!isLin(e.type)) continue;
      const up = e.type === "influence" ? e.source : e.target,
        dn = e.type === "influence" ? e.target : e.source;
      for (const a of who(up)) for (const b of who(dn)) if (a !== b) m.set(a + ">" + b, { s: a, t: b });
    }
  return [...m.values()];
}
function mapPage(kind) {
  const tabs = [
      ["map-lanes", t("mapLanes")],
      ["map-sun", t("mapSun")],
    ],
    find = t(kind === "lanes" ? "findLanes" : "findSun");
  return (
    '<div class="head"><a class="back" href="#top">' +
    t("home") +
    '</a><span class="kind">' +
    t("maps") +
    "</span><h1>" +
    t(MAPT[kind]) +
    '</h1><p class="sub">' +
    t(MAPT[kind] + "Sub") +
    "</p></div>" +
    '<ul class="chips">' +
    tabs
      .map(
        (x) =>
          '<li><a class="chip" href="#' +
          x[0] +
          '"' +
          (MAPS[x[0]] === kind ? ' aria-current="page"' : "") +
          ">" +
          esc(x[1]) +
          "</a></li>",
      )
      .join("") +
    "</ul>" +
    '<section><div class="mapbar"><div class="search mfind"><input id="map-q" type="search" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="map-q-list" aria-autocomplete="list" placeholder="' +
    esc(find) +
    '" aria-label="' +
    esc(find) +
    '"><ul id="map-q-list" role="listbox" hidden></ul></div><span class="cap" id="map-count"></span></div>' +
    '<div id="map" class="map" data-kind="' +
    kind +
    '"></div><div id="map-info" class="mapinfo" aria-live="polite"></div></section>' +
    (kind === "sun" ? "<section><h2>" + t("sunLevels") + '</h2><ul class="chips" id="map-groups"></ul></section>' : "")
  );
}
function drawMap(kind) {
  const box = $("map");
  if (!box) return;
  if (!window.d3) {
    box.innerHTML = '<p class="hint pending">' + t("mapFail") + "</p>";
    return;
  }
  return kind === "lanes" ? drawLanes() : drawSun();
}

function langOfAuthor(a) {
  const c = new Map();
  for (const b of booksOf(a.id)) if (b.lang) c.set(b.lang, (c.get(b.lang) || 0) + 1);
  let best = "",
    n = 0;
  for (const [k, v] of c)
    if (v > n) {
      best = k;
      n = v;
    }
  return best;
}
const ownAuthor = (a) => (booksOf(a.id).some((b) => stOf(b).status !== "to-read") ? 1 : 0);
/* search inside a map: type a writer or a book, pick one, and the map moves to it and lights it up.
   opts.items(q) returns [{id, k (kind label), name, o (second line)}]; opts.pick(id) does the moving. The box itself is combobox() in search.js. */
function mapFind(opts) {
  const q = $("map-q");
  if (q) combobox(q, $("map-q-list"), "mq-o", { items: opts.items, pick: opts.pick, none: (v) => t("findNone")(v) });
}
const fnorm = (s) => String(s || "").toLowerCase();
const fscore = (n, v) => {
  const a = fnorm(name(n)),
    b = fnorm(n.label),
    o = fnorm(n.original);
  return a === v || b === v || o === v
    ? 0
    : a.startsWith(v) || b.startsWith(v) || o.startsWith(v)
      ? 1
      : a.includes(v) || b.includes(v) || o.includes(v)
        ? 2
        : 9;
};
/* bring a point of the map into view: scroll the page so it sits in the middle of the window */
function mapReveal(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (r.top < 80 || r.bottom > innerHeight - 40)
    scrollBy({
      top: r.top - innerHeight / 2,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth",
    });
}
