/* ---------- map: sunburst of themes (DESIGN.md section 13) ---------- */
/* sunburst: question (母題) > theme > book. A theme sits under the first question it belongs to; a book appears under each of its themes.
   At the top only two rings are drawn (questions, themes) and themes with one or two books are folded into one wedge per question;
   books appear once a question or a theme is at the centre. The black edge on a wedge is the share of its books the reader has read.
   Click a wedge to make it the centre, click the centre to step back out. */
let sunAt = "root";
function drawSun() {
  const box = $("map"),
    d3 = window.d3,
    W = Math.max(300, box.clientWidth),
    S = Math.min(W, Math.max(360, Math.min(760, window.innerHeight - 150))),
    R = S / 2 - 6;
  const ms = new Map(),
    tree = { id: "root", children: [] };
  const mnode = (id) => {
    let m = ms.get(id);
    if (!m) {
      m = { id, kind: "motif", children: [] };
      ms.set(id, m);
      tree.children.push(m);
    }
    return m;
  };
  for (const x of N.values()) {
    if (x.type !== "theme") continue;
    const bs = inn(x.id, "theme")
      .map((e) => N.get(e.source))
      .filter((b) => b && b.type === "book");
    if (!bs.length) continue;
    const e = out(x.id, "motif")[0];
    mnode(e ? e.target : "g-none").children.push({
      id: x.id,
      kind: "theme",
      children: bs.map((b) => ({ id: b.id, kind: "book" })),
    });
  }
  const bare = allBooks().filter((b) => !out(b.id, "theme").length);
  if (bare.length)
    mnode("g-none").children.push({
      id: "t-none",
      kind: "theme",
      children: bare.map((b) => ({ id: b.id, kind: "book" })),
    });
  /* every question and theme the picture holds, before small themes are folded together at the top */
  const inTree = new Set(tree.children.flatMap((m) => [m.id, ...m.children.map((x) => x.id)]));
  const atTop =
    sunAt === "root" || !tree.children.some((m) => m.id === sunAt || m.children.some((x) => x.id === sunAt));
  if (atTop) {
    sunAt = "root";
    for (const m of tree.children) {
      const small = m.children.filter((x) => x.children.length <= 2);
      if (small.length >= 3) {
        m.children = m.children
          .filter((x) => x.children.length > 2)
          .concat([{ id: m.id, kind: "more", n: small.length, children: small.flatMap((x) => x.children) }]);
      }
    }
  }
  const full = d3
    .hierarchy(tree)
    .sum((d) => (d.children ? 0 : 1))
    .sort((a, b) => (a.data.kind === "more") - (b.data.kind === "more") || b.value - a.value);
  const cur = atTop
    ? full
    : full.descendants().find((d) => d.data.id === sunAt && (d.data.kind === "motif" || d.data.kind === "theme"));
  const sub = cur
    .copy()
    .sum((d) => (d.children ? 0 : 1))
    .sort((a, b) => (a.data.kind === "more") - (b.data.kind === "more") || b.value - a.value);
  d3.partition().size([2 * Math.PI, 1])(sub);
  const depthMax = atTop ? 2 : sub.height,
    band = [0.2].concat(depthMax === 2 ? [0.55, 1] : [1]),
    r0 = (d) => band[d.depth - 1] * R,
    r1 = (d) => band[d.depth] * R;
  const shown = sub.descendants().filter((d) => d.depth && d.depth <= depthMax);
  const label = (d) =>
    d.data.kind === "more"
      ? t("sunMore")(d.data.n)
      : d.data.id === "root"
        ? t("sunAll")
        : d.data.id === "g-none"
          ? t("ungrouped")
          : d.data.id === "t-none"
            ? t("noTheme")
            : name(N.get(d.data.id));
  const read = (b) => stOf(N.get(b)).status !== "to-read";
  const tally = (d) => {
    const all = new Set(d.leaves().map((v) => v.data.id));
    let k = 0;
    for (const b of all) if (read(b)) k++;
    return { n: all.size, k };
  };
  box.innerHTML = "";
  box.classList.remove("dense");
  const svg = d3
    .select(box)
    .append("svg")
    .attr("width", W)
    .attr("height", S)
    .attr("role", "img")
    .attr("aria-label", t("mapSun"));
  const g = svg.append("g").attr("transform", "translate(" + W / 2 + "," + S / 2 + ")");
  const arc = d3
    .arc()
    .startAngle((d) => d.x0)
    .endAngle((d) => d.x1)
    .innerRadius(r0)
    .outerRadius(r1)
    .padAngle((d) => Math.min((d.x1 - d.x0) / 2, 0.005))
    .padRadius(R / 2);
  const info = $("map-info");
  const cls = (d) => {
    if (d.data.kind !== "book") return "sun " + (d.data.kind === "more" ? "theme more" : d.data.kind);
    const s = stOf(N.get(d.data.id)).status;
    return (
      "sun book" + (s === "reading" ? " now" : s !== "to-read" ? " own" : "") + (mapSel === d.data.id ? " sel" : "")
    );
  };
  const ws = g.selectAll("path.sun").data(shown).join("path").attr("class", cls).attr("d", arc);
  ws.append("title").text(label);
  /* the share already read, as a heavy edge on the outside of each wedge that is not itself a book */
  const edge = d3
    .arc()
    .innerRadius((d) => r1(d) - 4)
    .outerRadius((d) => r1(d))
    .startAngle((d) => d.x0)
    .endAngle((d) => d.x0 + (d.x1 - d.x0) * d.share);
  g.selectAll("path.sun-read")
    .data(
      shown
        .filter((d) => (d.data.kind !== "book" && d.depth === depthMax) || (!atTop && d.data.kind === "theme"))
        .map((d) => {
          const c = tally(d);
          d.share = c.n ? c.k / c.n : 0;
          return d;
        })
        .filter((d) => d.share > 0),
    )
    .join("path")
    .attr("class", "sun-read")
    .attr("d", edge);
  const go = (d) => {
    if (d.data.kind === "book") {
      mapSel = mapSel === d.data.id ? null : d.data.id;
      ws.attr("class", cls);
      pick();
      mapKeep();
    } else {
      sunAt = d.data.id;
      mapSel = null;
      drawSun();
    }
  };
  ws.on("click", (ev, d) => {
    ev.stopPropagation();
    go(d);
  })
    .on("pointerenter", (ev, d) => {
      if (ev.pointerType !== "mouse") return;
      if (d.data.kind === "book") {
        const id = d.data.id;
        ws.classed("same", (v) => v.data.kind === "book" && v.data.id === id);
        peek(N.get(id));
      } else {
        const c = tally(d);
        info.innerHTML =
          '<p class="who"><span class="nm">' +
          esc(label(d)) +
          '</span> <span class="by">' +
          esc(t("sunTally")(c.n, c.k)) +
          "</span></p>";
      }
    })
    .on("pointerleave", () => {
      ws.classed("same", false);
      pick();
    });
  const up = cur.parent ? cur.parent.data.id : null;
  const c = g
    .append("g")
    .attr("class", "sun-mid" + (up ? " can" : ""))
    .on("click", () => {
      if (up) {
        sunAt = up;
        mapSel = null;
        drawSun();
      }
    });
  c.append("circle").attr("r", band[0] * R - 3);
  const ct = tally(sub);
  c.append("text")
    .attr("class", "gt")
    .attr("text-anchor", "middle")
    .attr("dy", "-.3em")
    .text(clip(label(sub), Math.max(4, Math.floor((band[0] * R * 2) / 15))));
  c.append("text").attr("class", "gc").attr("text-anchor", "middle").attr("dy", "1.3em").text(t("nBooks")(ct.n));
  if (up) c.append("text").attr("class", "gc back").attr("text-anchor", "middle").attr("dy", "3em").text(t("sunBack"));
  /* names run outward along the wedge, only where the wedge is tall enough to hold a line of text; the outer ring may use its full depth */
  const lab = g.append("g").attr("class", "sun-lab");
  for (const d of shown) {
    const mid = (r0(d) + r1(d)) / 2,
      tall = (d.x1 - d.x0) * mid,
      room = r1(d) - r0(d) - 14;
    if (tall < 14 || room < 24) continue;
    const a = (((d.x0 + d.x1) / 2) * 180) / Math.PI - 90,
      flip = a > 90,
      bk = d.data.kind === "book",
      fs = d.data.kind === "motif" ? 13.5 : 12.5,
      s = clip(label(d), room / fs),
      on = bk && / own| now/.test(cls(d));
    lab
      .append("text")
      .attr("class", bk ? (on ? "on" : "bk") : d.data.kind === "more" ? "more" : d.data.kind)
      .attr("transform", "rotate(" + a + ") translate(" + mid + ",0) rotate(" + (flip ? 180 : 0) + ")")
      .attr("text-anchor", "middle")
      .attr("dy", ".35em")
      .style("font-size", fs + "px")
      .text(s);
  }
  const card = (b) =>
    '<p class="who">' +
    link(b) +
    ' <span class="by">' +
    authorsOf(b.id)
      .map(link)
      .join(L === "zh" ? "、" : ", ") +
    "</span>" +
    marks(b) +
    '</p><ul class="chips">' +
    out(b.id, "theme")
      .map((e) => '<li><a class="chip" href="#' + esc(e.target) + '">' + esc(name(N.get(e.target))) + "</a></li>")
      .join("") +
    "</ul>";
  function peek(b) {
    info.innerHTML = card(b);
  }
  function pick() {
    const b = mapSel && N.get(mapSel);
    info.innerHTML = b && b.type === "book" ? card(b) : '<p class="hint">' + t(atTop ? "sunHint" : "sunHint2") + "</p>";
  }
  pick();
  mapKeep();
  mapFind({
    items: (v) => {
      const out = [],
        seen = new Set();
      for (const x of N.values()) {
        if (x.type === "motif" || x.type === "theme") {
          if (!inTree.has(x.id)) continue;
          const s = fscore(x, v);
          if (s < 9) out.push([s + 0.5, { id: x.id, k: t(x.type), name: name(x), o: "" }]);
        }
      }
      for (const b of allBooks()) {
        let s = fscore(b, v),
          o = authorsOf(b.id)
            .map(name)
            .join(L === "zh" ? "、" : ", ");
        if (s === 9)
          for (const a of authorsOf(b.id)) {
            const t2 = fscore(a, v);
            if (t2 + 1 < s) s = t2 + 1;
          }
        if (s < 9 && !seen.has(b.id)) {
          seen.add(b.id);
          out.push([s, { id: b.id, k: t("book"), name: name(b), o }]);
        }
      }
      return out.sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    },
    pick: (id) => {
      const n = N.get(id);
      if (!n) return;
      if (n.type === "book") {
        const e = out(id, "theme").find((e) => inTree.has(e.target));
        sunAt = e ? e.target : "t-none";
        mapSel = id;
      } else {
        sunAt = id;
        mapSel = null;
      }
      drawSun();
      mapReveal(document.querySelector("#map path.sun.sel") || $("map"));
    },
  });
  $("map-count").textContent = t("sunCount")(ct.n, ct.k);
  /* the same levels as a list, so the picture can be walked with the keyboard */
  const kids = (sub.children || []).filter((d) => d.data.kind !== "book");
  const nav = $("map-groups");
  if (nav) {
    nav.innerHTML =
      (up
        ? '<li><button type="button" class="chip gbtn" data-s="' + esc(up) + '">' + t("sunBack") + "</button></li>"
        : "") +
      kids
        .map(
          (d) =>
            '<li><button type="button" class="chip gbtn" data-s="' +
            esc(d.data.id) +
            '">' +
            esc(label(d)) +
            '<span class="count">' +
            tally(d).n +
            "</span></button></li>",
        )
        .join("");
    nav.onclick = (ev) => {
      const b = ev.target.closest("button[data-s]");
      if (!b) return;
      sunAt = b.dataset.s;
      mapSel = null;
      drawSun();
    };
  }
}
