/* ---------- map: lineage on a timeline (DESIGN.md sections 13 and 17) ---------- */
/* lanes: writers with lines only; across = time (the writer's earliest book here), down = the language they wrote in */
function drawLanes() {
  const box = $("map"),
    d3 = window.d3,
    W = Math.max(300, box.clientWidth),
    wide = W >= 700;
  const lines = authorLines(),
    deg = new Map();
  for (const l of lines) {
    deg.set(l.s, (deg.get(l.s) || 0) + 1);
    deg.set(l.t, (deg.get(l.t) || 0) + 1);
  }
  const rows = [...N.values()]
    .filter((n) => n.type === "author" && deg.has(n.id))
    .map((n) => ({
      id: n.id,
      n,
      lang: langOfAuthor(n) || "?",
      year: yearOfAuthor(n),
      own: ownAuthor(n),
      r: 3 + Math.min(4, deg.get(n.id) * 0.3),
    }));
  const cnt = new Map();
  for (const d of rows) cnt.set(d.lang, (cnt.get(d.lang) || 0) + 1);
  const top = [...cnt]
      .filter((x) => x[0] !== "?")
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map((x) => x[0]),
    lanes = top.map((k) => ({ k, label: lg(k), n: 0 }));
  const other = { k: "*", label: t("otherLang"), n: 0 },
    unk = { k: "?", label: t("noLang"), n: 0 };
  lanes.push(other);
  if (cnt.has("?")) lanes.push(unk);
  for (const d of rows) {
    d.lane = d.lang === "?" ? unk : lanes.find((l) => l.k === d.lang) || other;
    d.lane.n++;
  }
  const ML = wide ? 92 : 64,
    MR = wide ? 96 : 58,
    PW = W - ML - MR,
    TOP = 34;
  const x = d3
    .scaleLinear()
    .domain([-800, 1700, 1800, 1900, 1950, 2000, 2026])
    .range([0, 0.05, 0.16, 0.38, 0.6, 0.86, 1].map((v) => ML + v * PW))
    .clamp(true);
  let y = TOP;
  const live = lanes.filter((l) => l.n);
  for (const l of live) {
    l.h = Math.max(44, Math.sqrt(l.n) * (wide ? 13 : 17));
    l.y = y;
    y += l.h;
  }
  const H = y + 10,
    noYear = rows.filter((d) => d.year == null).length;
  for (const d of rows) {
    d.tx = d.year == null ? ML + PW + MR / 2 : x(d.year);
    d.ty = d.lane.y + d.lane.h / 2;
    d.x = d.tx;
    d.y = d.ty + (Math.random() - 0.5) * d.lane.h * 0.6;
  }
  const sim = d3
    .forceSimulation(rows)
    .force(
      "x",
      d3.forceX((d) => d.tx).strength((d) => (d.year == null ? 0.15 : 0.9)),
    )
    .force("y", d3.forceY((d) => d.ty).strength(0.06))
    .force(
      "c",
      d3.forceCollide((d) => d.r + 1.2),
    )
    .stop();
  for (let i = 0; i < 220; i++) {
    sim.tick();
    for (const d of rows) {
      d.y = Math.max(d.lane.y + d.r + 2, Math.min(d.lane.y + d.lane.h - d.r - 2, d.y));
      if (d.year == null) d.x = Math.max(ML + PW + d.r + 4, Math.min(W - d.r - 2, d.x));
    }
  }
  const at = new Map(rows.map((d) => [d.id, d]));
  box.innerHTML = "";
  const svg = d3
    .select(box)
    .append("svg")
    .attr("width", W)
    .attr("height", H)
    .attr("role", "img")
    .attr("aria-label", t("mapLanes"));
  svg
    .append("defs")
    .html(
      '<marker id="m-arr-hot" class="m-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9z" fill="var(--accent)"/></marker><marker id="m-arr-up" class="m-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9z" fill="var(--ink)"/></marker>',
    );
  const root = svg.append("g"),
    back = root.append("g"),
    linkG = root.append("g"),
    extraG = root.append("g"),
    nodeG = root.append("g");
  for (const yr of [1700, 1800, 1900, 1950, 2000]) {
    back
      .append("line")
      .attr("class", "lane-tick")
      .attr("x1", x(yr))
      .attr("x2", x(yr))
      .attr("y1", TOP - 6)
      .attr("y2", H - 10);
    back
      .append("text")
      .attr("class", "lane-cap")
      .attr("x", x(yr))
      .attr("y", TOP - 12)
      .attr("text-anchor", "middle")
      .text(yr);
  }
  back
    .append("line")
    .attr("class", "lane-rule")
    .attr("x1", ML + PW)
    .attr("x2", ML + PW)
    .attr("y1", TOP - 6)
    .attr("y2", H - 10);
  back
    .append("text")
    .attr("class", "lane-cap hot")
    .attr("x", ML + PW + MR / 2)
    .attr("y", TOP - 12)
    .attr("text-anchor", "middle")
    .text(t("noYear") + " " + noYear);
  for (const l of live) {
    back.append("line").attr("class", "lane-rule").attr("x1", 0).attr("x2", W).attr("y1", l.y).attr("y2", l.y);
    back
      .append("text")
      .attr("class", "lane-name")
      .attr("x", 0)
      .attr("y", l.y + 18)
      .text(l.label);
    back
      .append("text")
      .attr("class", "lane-cap hot")
      .attr("x", 0)
      .attr("y", l.y + 34)
      .text(l.n);
  }
  const arc = (a, b) => {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy) || 1,
      bow = Math.min(70, len * 0.22),
      s = dx >= 0 ? 1 : -1;
    return (
      "M" +
      a.x +
      " " +
      a.y +
      "Q" +
      ((a.x + b.x) / 2 + (dy / len) * bow * s) +
      " " +
      ((a.y + b.y) / 2 - (dx / len) * bow * s) +
      " " +
      b.x +
      " " +
      b.y
    );
  };
  const ls = linkG
    .selectAll("path")
    .data(lines.filter((l) => at.has(l.s) && at.has(l.t)))
    .join("path")
    .attr("class", "mlink lane")
    .attr("d", (l) => arc(at.get(l.s), at.get(l.t)));
  const ns = nodeG
    .selectAll("g")
    .data(rows)
    .join("g")
    .attr("class", (d) => "mnode item" + (d.own ? " own" : ""))
    .attr("transform", (d) => "translate(" + d.x + "," + d.y + ")");
  ns.append("circle").attr("r", (d) => d.r);
  ns.append("text")
    .attr("class", "it")
    .text((d) => name(d.n));
  ns.append("title").text((d) => name(d.n) + (d.year != null ? " · " + yearText(d.year) : ""));
  const rank = rows.slice().sort((a, b) => b.own - a.own || deg.get(b.id) - deg.get(a.id));
  let focus = null,
    zt = 0;
  const cull = () => {
    const z = d3.zoomTransform(svg.node()),
      placed = [],
      on = new Set(),
      hit = (a, b, c, e) => {
        for (const q of placed) if (a < q[2] && c > q[0] && b < q[3] && e > q[1]) return true;
        return false;
      };
    for (const d of focus ? rank.filter((v) => focus.has(v.id)).concat(rank.filter((v) => !focus.has(v.id))) : rank) {
      const px = d.x * z.k + z.x,
        py = d.y * z.k + z.y;
      if (px < 0 || py < 0 || px > W || py > H) continue;
      const x0 = px + d.r + 3,
        y0 = py - 10,
        x1 = x0 + tw(name(d.n), 12.5) + 4,
        y1 = py + 6;
      if (hit(x0 - 3, y0 - 2, x1 + 3, y1 + 2)) continue;
      placed.push([x0, y0, x1, y1]);
      on.add(d.id);
    }
    ns.classed("lab", (d) => on.has(d.id));
  };
  const zoom = d3
    .zoom()
    .scaleExtent([1, 8])
    .translateExtent([
      [0, 0],
      [W, H],
    ])
    .on("zoom", (ev) => {
      root.attr("transform", ev.transform);
      svg
        .selectAll(".m-arr")
        .attr("markerWidth", (8 / ev.transform.k).toFixed(2))
        .attr("markerHeight", (8 / ev.transform.k).toFixed(2));
      root.style("--ms", (1 / ev.transform.k).toFixed(3)).style("--ds", Math.pow(1 / ev.transform.k, 0.7).toFixed(3));
      clearTimeout(zt);
      zt = setTimeout(cull, 90);
    });
  svg.call(zoom).on("dblclick.zoom", null);
  const keep = () => mapKeep(d3.zoomTransform(svg.node()), W);
  zoom.on("end", keep);
  /* the zoom is in pixels of the drawing it was made on: at another width it would point somewhere else, so it is let go */
  if (mapZoom && mapZoom.w === W)
    svg.call(zoom.transform, d3.zoomIdentity.translate(mapZoom.x, mapZoom.y).scale(mapZoom.k));
  mapZoom = null;
  const info = $("map-info");
  const show = (id) => {
    extraG.selectAll("*").remove();
    focus = null;
    ns.classed("found", false);
    mapSel = id;
    const d = id && at.get(id);
    if (!d) {
      mapSel = null;
      ns.classed("dim", false).classed("on", false).classed("up", false);
      ls.classed("dim", false);
      info.innerHTML = '<p class="hint">' + t("lanesHint") + "</p>";
      cull();
      keep();
      return;
    }
    const up = [],
      dn = [];
    for (const l of lines) {
      if (l.t === id && at.has(l.s)) up.push(l.s);
      if (l.s === id && at.has(l.t)) dn.push(l.t);
    }
    focus = new Set([id].concat(up, dn));
    const upS = new Set(up.filter((u) => !dn.includes(u)));
    ns.classed("dim", (v) => !focus.has(v.id))
      .classed("on", (v) => focus.has(v.id))
      .classed("up", (v) => upS.has(v.id));
    ls.classed("dim", true);
    for (const u of up)
      extraG
        .append("path")
        .attr("class", "mlink hot up")
        .attr("d", arc(at.get(u), d))
        .attr("marker-end", "url(#m-arr-up)");
    for (const v of dn)
      extraG
        .append("path")
        .attr("class", "mlink hot")
        .attr("d", arc(d, at.get(v)))
        .attr("marker-end", "url(#m-arr-hot)");
    const chips = (l) =>
      '<ul class="chips">' +
      l.map((v) => '<li><a class="chip" href="#' + esc(v) + '">' + esc(name(N.get(v))) + "</a></li>").join("") +
      "</ul>";
    info.innerHTML =
      '<p class="who">' +
      link(d.n) +
      ' <span class="by">' +
      esc(
        [life(d.n), d.lang !== "?" ? lg(d.lang) : "", d.year != null ? yearText(d.year) : ""]
          .filter(Boolean)
          .join(" · "),
      ) +
      "</span></p>" +
      (up.length
        ? '<span class="cap"><i class="sw up" aria-hidden="true"></i>' +
          t("up") +
          " " +
          up.length +
          "</span>" +
          chips(up)
        : "") +
      (dn.length
        ? '<span class="cap"><i class="sw dn" aria-hidden="true"></i>' +
          t("down") +
          " " +
          dn.length +
          "</span>" +
          chips(dn)
        : "");
    cull();
    keep();
  };
  ns.on("click", (ev, d) => {
    ev.stopPropagation();
    show(mapSel === d.id ? null : d.id);
  });
  svg.on("click", () => show(null));
  mapFind({
    items: (v) => {
      const out = [];
      for (const d of rows) {
        let s = fscore(d.n, v),
          o = alt(d.n) || "";
        if (s === 9) {
          for (const bk of booksOf(d.id)) {
            const t2 = fscore(bk, v);
            if (t2 < s) {
              s = t2 + 1;
              o = name(bk);
            }
          }
        }
        if (s < 9) out.push([s, d.own, { id: d.id, k: t("author"), name: name(d.n), o }]);
      }
      return out.sort((x, y) => x[0] - y[0] || y[1] - x[1]).map((x) => x[2]);
    },
    pick: (id) => {
      const d = at.get(id);
      if (!d) return;
      show(id);
      const z = d3.zoomTransform(svg.node()),
        k = Math.max(z.k, 2.5);
      svg.call(zoom.transform, d3.zoomIdentity.translate(W / 2 - d.x * k, H / 2 - d.y * k).scale(k));
      cull();
      ns.classed("found", (v) => v.id === id);
      mapReveal(ns.filter((v) => v.id === id).node());
    },
  });
  $("map-count").textContent = t("mapCount")(rows.length, ls.size());
  show(mapSel && at.has(mapSel) ? mapSel : null);
}
