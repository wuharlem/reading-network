/* ---------- pages ---------- */
/* the longest run of author-to-author influence lines: a true sample of what the page holds, shown on the start page */
function longestChain() {
  /* a chain never visits a writer twice. What was found below a writer is kept for reuse only when no loop cut the search short there:
     a result cut by a loop depends on where the search came from */
  const memo = new Map(),
    on = new Set();
  const go = (id) => {
    if (memo.has(id)) return { c: memo.get(id), cut: false };
    on.add(id);
    let best = [],
      cut = false;
    for (const e of out(id, "influence")) {
      if (N.get(e.target).type !== "author") continue;
      if (on.has(e.target)) {
        cut = true;
        continue;
      }
      const r = go(e.target);
      if (r.cut) cut = true;
      if (r.c.length > best.length) best = r.c;
    }
    on.delete(id);
    const c = [id].concat(best);
    if (!cut) memo.set(id, c);
    return { c, cut };
  };
  let best = [];
  for (const n of N.values())
    if (n.type === "author") {
      const c = go(n.id).c;
      if (c.length > best.length) best = c;
    }
  return best.slice(0, 6).map((id) => N.get(id));
}
function home() {
  const authors = [...N.values()].filter((n) => n.type === "author"),
    books = [...N.values()].filter((n) => n.type === "book");
  let lines = 0;
  for (const l of OUT.values()) for (const e of l) if (isLin(e.type)) lines++;
  const top = authors
    .map((a) => ({ a, u: ups(a.id).length, d: downs(a.id).length }))
    .filter((x) => x.u + x.d >= 3)
    .sort((x, y) => y.u + y.d - (x.u + x.d))
    .slice(0, 12);
  const ms = [...N.values()]
    .filter((n) => n.type === "motif" && n.question)
    .map((m) => ({ m, n: motifBooks(m.id).length }))
    .filter((x) => x.n)
    .sort((x, y) => y.n - x.n);
  const ch = longestChain();
  return (
    '<div class="hero"><h1>' +
    t("heroH") +
    '</h1><p class="lede">' +
    t("lede") +
    '</p><div id="hero-search"></div>' +
    '<ul class="stats">' +
    [
      [authors.length, "sA"],
      [books.length, "sB"],
      [lines, "sL"],
    ]
      .map((x) => "<li><b>" + x[0] + "</b><span>" + t(x[1]) + "</span></li>")
      .join("") +
    "</ul>" +
    (ch.length > 2
      ? '<div class="chain"><span class="cap">' +
        t("chainCap") +
        "</span><ol>" +
        ch.map((a) => '<li><a href="#' + esc(a.id) + '">' + esc(name(a)) + "</a></li>").join("") +
        "</ol></div>"
      : "") +
    "</div>" +
    myHome() +
    "<section><h2>" +
    t("startAuthor") +
    '</h2><p class="hint">' +
    t("startAuthorHint") +
    '</p><ul class="grid">' +
    top
      .map(
        (x) =>
          '<li><a class="card" href="#' +
          esc(x.a.id) +
          '"><b>' +
          esc(name(x.a)) +
          "</b><small>" +
          esc([alt(x.a), life(x.a)].filter(Boolean).join(" · ")) +
          '</small><span class="count">' +
          [x.u ? t("upN")(x.u) : "", x.d ? t("downN")(x.d) : ""].filter(Boolean).join(" <i>·</i> ") +
          "</span></a></li>",
      )
      .join("") +
    "</ul></section>" +
    "<section><h2>" +
    t("startQ") +
    '</h2><p class="hint">' +
    t("startQHint") +
    '</p><ul class="grid wide">' +
    ms
      .map(
        (x) =>
          '<li><a class="card ask" href="#' +
          esc(x.m.id) +
          '"><span class="cap">' +
          esc(name(x.m)) +
          '</span><span class="q" lang="' +
          askLang(x.m) +
          '">' +
          esc(ask(x.m)) +
          '</span><span class="count">' +
          t("nBooks")(x.n) +
          "</span></a></li>",
      )
      .join("") +
    "</ul></section>"
  );
}
function motifBooks(mid) {
  const s = new Set();
  for (const e of inn(mid, "motif")) for (const b of inn(e.source, "theme")) s.add(b.source);
  return [...s].map((id) => N.get(id));
}
/* where a writer stands in this network, in one line: the books here, and the nearest names up and down the lines */
function onMap(a, bs) {
  const names = (l) => {
    const seen = [...new Map(l.map((x) => [x.o.id, x.o])).values()];
    return seen.length
      ? seen
          .slice(0, 3)
          .map(link)
          .join(L === "zh" ? "、" : ", ") + (seen.length > 3 ? t("andMore")(seen.length) : "")
      : "";
  };
  const u = names(ups(a.id)),
    d = names(downs(a.id));
  if (!u && !d) return "";
  return (
    '<p class="hint onmap">' +
    [bs.length ? esc(t("booksHere")(bs.length)) : "", u ? t("drawsOn") + " " + u : "", d ? t("shaped") + " " + d : ""]
      .filter(Boolean)
      .join(" · ") +
    "</p>"
  );
}
function authorPage(a) {
  const bs = booksOf(a.id).sort((x, y) => (x.year || 9999) - (y.year || 9999));
  const aw = out(a.id, "award").map((e) => name(N.get(e.target)) + (e.note ? " " + e.note : ""));
  const tr = PRIVATE
    ? out(a.id, "translated").map((e) => N.get(e.target))
    : []; /* translators belong to the personal layer */
  return (
    head(
      "author",
      a,
      esc([alt(a), life(a)].filter(Boolean).join(" · ")) +
        (PRIVATE && a.byClaude ? ' <span class="mark pick">' + t("pick") + "</span>" : ""),
    ) +
    about(a) +
    (aw.length ? "<dl><dt>" + t("award") + "</dt><dd>" + esc(aw.join(L === "zh" ? "；" : "; ")) + "</dd></dl>" : "") +
    onMap(a, bs) +
    treeSvg(a.id) +
    (function () {
      const u = ups(a.id),
        d = downs(a.id);
      if (!u.length && !d.length) return '<p class="hint quiet">' + t("noLines") + "</p>";
      if (u.length && d.length)
        return '<div class="two">' + lineBlock(t("up"), u, "") + lineBlock(t("down"), d, "") + "</div>";
      return (
        '<div class="one">' +
        (u.length ? lineBlock(t("up"), u, "") : lineBlock(t("down"), d, "")) +
        '<p class="hint">' +
        t(u.length ? "noDown" : "noUp") +
        "</p></div>"
      );
    })() +
    (t("noteLang") && (ups(a.id).length || downs(a.id).length) ? '<p class="hint">' + t("noteLang") + "</p>" : "") +
    (!bs.length && tr.length
      ? ""
      : "<section><h2>" +
        t("hisBooks") +
        ' <span class="count">' +
        bs.length +
        "</span></h2>" +
        (bs.length
          ? '<ul class="books">' +
            bs
              .map(
                (b) =>
                  "<li>" +
                  link(b) +
                  '<span class="by">' +
                  esc([alt(b), b.year].filter(Boolean).join(" · ")) +
                  "</span>" +
                  marks(b) +
                  "</li>",
              )
              .join("") +
            "</ul>"
          : '<p class="hint">' + t("noBooks") + "</p>") +
        "</section>") +
    (tr.length
      ? "<section><h2>" +
        t("translated") +
        ' <span class="count">' +
        tr.length +
        '</span></h2><ul class="books">' +
        tr.map((b) => bookRow(b)).join("") +
        "</ul></section>"
      : "")
  );
}
const themesOf = (id) => out(id, "theme").map((e) => N.get(e.target));
/* the questions a book's themes lead to (only those that are worded as a question) */
function questionsOf(th) {
  const ms = new Map();
  for (const x of th)
    for (const e of out(x.id, "motif")) {
      const q = N.get(e.target);
      if (q.question) ms.set(q.id, q);
    }
  return ms;
}
/* reading-alongside clues, worked out from the network: a theme two or three books share counts for more than one thirty books share;
   a shared question (motif) counts half; a line of influence between the two books counts 1 (cite .5, mention .25), one between their writers .5.
   Books by the same writer or in the same series are left out. */
function alongside(b) {
  const au = authorsOf(b.id),
    th = themesOf(b.id),
    ms = questionsOf(th);
  const sc = new Map(),
    get = (id) => {
      let o = sc.get(id);
      if (!o) sc.set(id, (o = { s: 0, th: [], ms: [], ln: [] }));
      return o;
    };
  for (const x of th) {
    const l = inn(x.id, "theme");
    if (l.length < 2) continue;
    const w = 1 / Math.log(1 + l.length);
    for (const e of l) {
      if (e.source === b.id) continue;
      const o = get(e.source);
      o.s += w;
      o.th.push(x);
    }
  }
  for (const m of ms.values()) {
    const l = motifBooks(m.id);
    if (l.length < 2) continue;
    const w = 0.5 / Math.log(1 + l.length);
    for (const o2 of l) {
      if (o2.id === b.id) continue;
      const o = get(o2.id);
      o.s += w;
      o.ms.push(m);
    }
  }
  const LW = { influence: 1, cite: 0.5, mention: 0.25 };
  for (const e of (OUT.get(b.id) || []).concat(IN.get(b.id) || [])) {
    if (!LW[e.type]) continue;
    const oid = e.source === b.id ? e.target : e.source;
    if (N.get(oid) && N.get(oid).type === "book") {
      const o = get(oid);
      o.s += LW[e.type];
      o.ln.push(e);
    }
  }
  for (const a of au)
    for (const e of (OUT.get(a.id) || []).concat(IN.get(a.id) || [])) {
      if (e.type !== "influence") continue;
      const other = e.source === a.id ? e.target : e.source;
      for (const ob of booksOf(other)) {
        const o = get(ob.id);
        o.s += 0.5;
        if (!o.ln.includes(e)) o.ln.push(e);
      }
    }
  const mine = new Set(au.map((a) => a.id));
  return [...sc]
    .map(([id, o]) => Object.assign({ b: N.get(id) }, o))
    .filter((x) => x.b && !authorsOf(x.b.id).some((a) => mine.has(a.id)) && !(b.series && x.b.series === b.series))
    .sort((x, y) => y.s - x.s)
    .slice(0, 8);
}
function bookPage(b) {
  const au = authorsOf(b.id),
    th = themesOf(b.id),
    fields = out(b.id, "field").map((e) => name(N.get(e.target)));
  const aw = out(b.id, "award")
    .map((e) => name(N.get(e.target)) + (e.note ? " " + e.note : ""))
    .concat(
      au.flatMap((a) =>
        out(a.id, "award").map(
          (e) => name(a) + (L === "zh" ? "：" : ": ") + name(N.get(e.target)) + (e.note ? " " + e.note : ""),
        ),
      ),
    );
  const ms = questionsOf(th);
  const rows = [];
  if (b.year) rows.push([t("year"), b.year]);
  if (b.lang) rows.push([t("lang"), lg(b.lang)]);
  if (fields.length) rows.push([t("field"), fields.join(L === "zh" ? "、" : ", ")]);
  if (aw.length) rows.push([t("award"), aw.join(L === "zh" ? "；" : "; ")]);
  const near = alongside(b);
  const lchip = (e) => '<li class="chip asp">' + esc(name(N.get(e.source)) + " → " + name(N.get(e.target))) + "</li>";
  const lin = ups(b.id).concat(downs(b.id));
  let h = head(
    "book",
    b,
    [alt(b) ? "<i>" + esc(alt(b)) + "</i>" : "", au.map(link).join(L === "zh" ? "、" : ", ")]
      .filter(Boolean)
      .join(" · "),
  );
  if (PRIVATE && b.byClaude)
    h +=
      '<p class="hint"><span class="mark pick">' +
      t("pick") +
      "</span>" +
      (b.pickWhy ? ' <span lang="zh-Hant">' + esc(b.pickWhy) + "</span>" : "") +
      "</p>";
  h += about(b);
  if (rows.length) h += "<dl>" + rows.map((r) => "<dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd>").join("") + "</dl>";
  h += myBook(b);
  h +=
    "<section><h2>" +
    t("themes") +
    "</h2>" +
    (th.length
      ? '<ul class="chips">' +
        th.map((x) => '<li><a class="chip" href="#' + esc(x.id) + '">' + esc(name(x)) + "</a></li>").join("") +
        "</ul>"
      : '<p class="hint">' + t("noThemes") + "</p>") +
    "</section>";
  if (ms.size)
    h +=
      "<section><h2>" +
      t("asks") +
      '</h2><ul class="books">' +
      [...ms.values()]
        .map(
          (m) =>
            '<li><a href="#' +
            esc(m.id) +
            '" lang="' +
            askLang(m) +
            '">' +
            esc(ask(m)) +
            '</a><span class="by">' +
            esc(name(m)) +
            "</span></li>",
        )
        .join("") +
      "</ul></section>";
  const al = au.filter((a) => ups(a.id).length + downs(a.id).length);
  if (al.length)
    h +=
      "<section><h2>" +
      t("authorLine") +
      '</h2><ul class="books">' +
      al
        .map(
          (a) =>
            "<li>" +
            link(a) +
            '<span class="by">' +
            [
              ups(a.id).length ? t("upN")(ups(a.id).length) : "",
              downs(a.id).length ? t("downN")(downs(a.id).length) : "",
            ]
              .filter(Boolean)
              .join(" · ") +
            "</span></li>",
        )
        .join("") +
      "</ul></section>";
  if (lin.length)
    h += lineBlock(t("lineage"), lin, "") + (t("noteLang") ? '<p class="hint">' + t("noteLang") + "</p>" : "");
  if (near.length)
    h +=
      "<section><h2>" +
      t("near") +
      '</h2><ul class="books">' +
      near
        .map((x) =>
          bookRow(
            x.b,
            '<ul class="chips" aria-label="' +
              esc(t("shared")) +
              '">' +
              x.ln.slice(0, 2).map(lchip).join("") +
              x.th
                .slice(0, 4)
                .map((y) => '<li class="chip">' + esc(name(y)) + "</li>")
                .join("") +
              (x.th.length
                ? ""
                : x.ms
                    .slice(0, 2)
                    .map((m) => '<li class="chip asp">' + esc(name(m)) + "</li>")
                    .join("")) +
              "</ul>",
          ),
        )
        .join("") +
      '</ul><p class="hint">' +
      t("nearHint") +
      "</p></section>";
  return h;
}
function themePage(x) {
  const bs = inn(x.id, "theme").map((e) => N.get(e.source)),
    ms = out(x.id, "motif").map((e) => N.get(e.target));
  return (
    head("theme", x, esc(alt(x))) +
    (ms.length
      ? '<ul class="chips">' +
        ms.map((m) => '<li><a class="chip asp" href="#' + esc(m.id) + '">' + esc(name(m)) + "</a></li>").join("") +
        "</ul>"
      : "") +
    "<section><h2>" +
    t("booksUnder") +
    ' <span class="count">' +
    bs.length +
    '</span></h2><ul class="books">' +
    bs.map((b) => bookRow(b)).join("") +
    "</ul></section>"
  );
}
function motifPage(m) {
  const th = inn(m.id, "motif").map((e) => N.get(e.source)),
    bs = motifBooks(m.id);
  return (
    head("motif", m, esc(alt(m))) +
    (m.question ? '<p class="bigq" lang="' + askLang(m) + '">' + esc(ask(m)) + "</p>" : "") +
    "<section><h2>" +
    t("themesUnder") +
    '</h2><ul class="chips">' +
    th.map((x) => '<li><a class="chip" href="#' + esc(x.id) + '">' + esc(name(x)) + "</a></li>").join("") +
    "</ul></section>" +
    "<section><h2>" +
    t("booksAsk") +
    ' <span class="count">' +
    bs.length +
    '</span></h2><ul class="books">' +
    bs.map((b) => bookRow(b)).join("") +
    "</ul></section>"
  );
}
