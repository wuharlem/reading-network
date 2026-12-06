/* ---------- paths (DESIGN.md section 15) ----------
   The cheapest route between any two writers, books, themes or questions, through writing, lineage, themes,
   questions and series. A node many things share costs more, so the route prefers rare links. Nothing here is set by hand. */
/* a name that is unique among the choices: the reader's name, the writer after it */
function pickName(n) {
  const au = n.type === "book" ? authorsOf(n.id).map(name).join("、") : "";
  return name(n) + (au ? " · " + au : "") + " · " + t(n.type);
}
const byPick = (s) => {
  s = String(s || "").trim();
  if (!s) return null;
  for (const n of N.values()) if (n.type in PKIND && pickName(n) === s) return n;
  for (const n of N.values()) if (n.type in PKIND && (name(n) === s || n.label === s || n.original === s)) return n;
  return null;
};
const PKIND = { author: 1, book: 1, theme: 1, motif: 1 };

/* --- the graph a path may use --- */
const PTYPES = { wrote: 1, influence: 1, cite: 1, mention: 1, theme: 1, motif: 1, series: 1 };
let PG = null,
  PGsig = "";
function pathGraph() {
  const sig = String(N.size);
  if (PG && PGsig === sig) return PG;
  const adj = new Map(),
    add = (a, b, e) => {
      if (!N.has(a) || !N.has(b)) return;
      if (!adj.has(a)) adj.set(a, []);
      if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push([b, e]);
      adj.get(b).push([a, e]);
    };
  for (const l of OUT.values()) for (const e of l) if (PTYPES[e.type]) add(e.source, e.target, e);
  PG = adj;
  PGsig = sig;
  return adj;
}
function findPaths(a, b, k) {
  const adj = pathGraph();
  if (!adj.has(a) || !adj.has(b) || a === b) return [];
  const base = (id) => {
    const n = N.get(id),
      d = adj.get(id).length;
    return n.type === "book" ? 0.5 : Math.log(1 + d) * (n.type === "motif" ? 1.5 : 1);
  };
  const used = new Map(),
    res = [],
    seen = new Set();
  for (let round = 0; round < k * 2 && res.length < k; round++) {
    const dist = new Map([[a, 0]]),
      prev = new Map(),
      done = new Set();
    for (;;) {
      let u = null,
        du = Infinity;
      for (const [x, v] of dist)
        if (!done.has(x) && v < du) {
          du = v;
          u = x;
        }
      if (u === null || u === b) break;
      done.add(u);
      for (const [o, e] of adj.get(u)) {
        if (done.has(o)) continue;
        const nd = du + base(o) * (used.get(o) || 1);
        if (!dist.has(o) || nd < dist.get(o)) {
          dist.set(o, nd);
          prev.set(o, [u, e]);
        }
      }
    }
    if (!prev.has(b)) break;
    const steps = [];
    let c = b;
    while (c !== a) {
      const [p, e] = prev.get(c);
      steps.unshift({ from: p, to: c, e });
      c = p;
    }
    const key = steps.map((s) => s.to).join(">");
    if (!seen.has(key)) {
      seen.add(key);
      res.push(steps);
    }
    for (const s of steps) if (s.to !== b) used.set(s.to, (used.get(s.to) || 1) * 4);
  }
  return res;
}
/* what the step says, read from the node we come from */
function rel(s) {
  const e = s.e,
    fwd = e.source === s.from,
    k = e.type;
  const R = {
    wrote: ["relWrote", "relWrittenBy"],
    influence: ["relShaped", "relShapedBy"],
    cite: ["relCites", "relCitedBy"],
    mention: ["relMentions", "relMentionedIn"],
    theme: ["relTheme", "relThemeOf"],
    motif: ["relMotif", "relMotifOf"],
    series: ["relSeries", "relSeries"],
  }[k];
  return R ? t(R[fwd ? 0 : 1]) : k;
}
function stepHtml(s) {
  const e = s.e,
    nt = isLin(e.type) && e.note ? '<span class="n" lang="zh-Hant">' + esc(e.note) + "</span>" : "";
  return '<li class="via"><span>' + esc(rel(s)) + "</span>" + nt + "</li>";
}
function nodeLi(n) {
  return (
    '<li class="pn"><span class="cap">' +
    t(n.type) +
    "</span>" +
    link(n) +
    (alt(n) ? '<span class="by">' + esc(alt(n)) + "</span>" : "") +
    "</li>"
  );
}
function pathList(steps) {
  return (
    '<ol class="pathl">' +
    nodeLi(N.get(steps[0].from)) +
    steps.map((s) => stepHtml(s) + nodeLi(N.get(s.to))).join("") +
    "</ol>"
  );
}
function pathPage(arg) {
  const [ra, rb] = String(arg || "").split(">"),
    A = N.get(ra || ""),
    B = N.get(rb || "");
  const opts = [...N.values()].filter((n) => n.type in PKIND);
  let h =
    '<div class="head"><a class="back" href="#top">' +
    t("home") +
    '</a><span class="kind">' +
    t("pathNav") +
    "</span><h1>" +
    t("pathH") +
    '</h1><p class="sub">' +
    t("pathSub") +
    "</p></div>" +
    '<form id="path-form" class="pathf"><label><span class="cap">' +
    t("pathFrom") +
    '</span><input id="path-a" list="path-dl" autocomplete="off" required placeholder="' +
    esc(t("pathPick")) +
    '" value="' +
    esc(A ? pickName(A) : "") +
    '"></label>' +
    '<label><span class="cap">' +
    t("pathTo") +
    '</span><input id="path-b" list="path-dl" autocomplete="off" required placeholder="' +
    esc(t("pathPick")) +
    '" value="' +
    esc(B ? pickName(B) : "") +
    '"></label>' +
    '<button type="submit">' +
    t("pathGo") +
    '</button><datalist id="path-dl">' +
    opts.map((o) => '<option value="' + esc(pickName(o)) + '"></option>').join("") +
    '</datalist></form><p class="hint" id="path-msg" role="status"></p>';
  if (A && B) {
    const ps = findPaths(A.id, B.id, 3);
    if (!ps.length) h += '<p class="hint">' + (A.id === B.id ? t("pathSame") : t("pathNone")) + "</p>";
    else
      h +=
        "<section><h2>" +
        esc(name(A)) +
        ' <i class="arrow">→</i> ' +
        esc(name(B)) +
        ' <span class="count">' +
        t("pathSteps")(ps[0].length) +
        "</span></h2>" +
        pathList(ps[0]) +
        "</section>" +
        ps
          .slice(1)
          .map(
            (p, i) =>
              "<section><h2>" +
              t("pathAlt") +
              " " +
              (i + 1) +
              ' <span class="count">' +
              t("pathSteps")(p.length) +
              "</span></h2>" +
              pathList(p) +
              "</section>",
          )
          .join("");
  }
  return h + '<p class="hint">' + t("pathHint") + "</p>";
}
$("main").addEventListener("submit", (ev) => {
  if (ev.target.id !== "path-form") return;
  ev.preventDefault();
  const a = byPick($("path-a").value),
    b = byPick($("path-b").value);
  if (!a || !b) {
    $("path-msg").textContent = t("pathBad");
    (a ? $("path-b") : $("path-a")).focus();
    return;
  }
  location.hash = "path:" + a.id + ">" + b.id;
});
