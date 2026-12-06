/* ---------- a writer's lineage as a picture ----------
   five columns read left to right: two steps upstream, the writer, two steps downstream.
   The second step shows at most two names per branch; the lists under the picture carry everything, with sources,
   so the picture is hidden from screen readers and its links are skipped by the Tab key. */
function treeSvg(id) {
  const self = N.get(id),
    f = (v) => v.toFixed(1),
    R1 = 40,
    G = 64,
    M = 22,
    TOP = 40,
    BOT = 18;
  /* one mark per person on each side: someone who is both one and two steps away stays in the near column and gets an arc to the
     neighbour instead of a second mark, and a name two branches share is listed under the first of them and counted in the other's +n
     (the lists under the picture show it under both) */
  const side = (list, next) => {
    const seen = new Set([id]),
      l = list.filter((x) => !seen.has(x.o.id) && seen.add(x.o.id)),
      near = new Set(l.map((x) => x.o.id)),
      put = new Map();
    const out = l.map((x) => ({ o: x.o, dash: x.e.type !== "influence", kids: [], more: 0, sib: [] }));
    out.forEach((b) => {
      const k2 = new Set();
      for (const k of next(b.o.id)) {
        if (k.o.id === id || k.o.id === b.o.id || k2.has(k.o.id)) continue;
        k2.add(k.o.id);
        if (near.has(k.o.id)) b.sib.push(k);
        else if (!put.has(k.o.id) && b.kids.length < 2) {
          put.set(k.o.id, 1);
          b.kids.push(k);
        } else b.more++;
      }
    });
    return out;
  };
  const U = side(ups(id), ups),
    D = side(downs(id), downs);
  if (!U.length && !D.length) return "";
  const lab = (n) => clip(name(n), 10),
    w1 = (n) => tw(lab(n), 14) + 30,
    w2 = (n) => tw(lab(n), 13) + 26,
    rowW = (b) => b.kids.reduce((t, k) => t + w2(k.o), 0) + (b.more ? 30 : 0);
  const colW = (l, far) => Math.max(0, ...l.map((b) => (far ? rowW(b) : w1(b.o))));
  const wU1 = colW(U),
    wU2 = colW(U, true),
    wD1 = colW(D),
    wD2 = colW(D, true),
    selfLab = clip(name(self), 16),
    wC = tw(selfLab, 16) + 40;
  /* only the columns that hold someone are laid out, so a writer with one side gets a small picture, not half an empty one */
  let x = M;
  const X = {};
  if (wU2) {
    X.u2 = x + wU2;
    x = X.u2 + G;
  }
  if (wU1) {
    X.u1 = x;
    x += wU1 + G;
  }
  X.c = x;
  x += wC;
  if (wD1) {
    x += G;
    X.d1 = x;
    x += wD1;
  }
  if (wD2) {
    x += G;
    X.d2 = x;
    x += wD2;
  }
  const W = x + M;
  const tall = (l) => l.length * R1;
  const inner = Math.max(tall(U), tall(D), R1),
    H = TOP + inner + BOT,
    cy = TOP + inner / 2;
  const place = (l) => {
    let y = TOP + (inner - tall(l)) / 2;
    for (const b of l) {
      b.y = y + R1 / 2;
      y += R1;
    }
  };
  place(U);
  place(D);
  const st = (dash, soft) =>
    '" fill="none" stroke="' +
    (soft ? "var(--muted)" : "var(--accent)") +
    '" stroke-width="' +
    (soft ? 1.1 : 1.5) +
    '" stroke-opacity="' +
    (soft ? 0.55 : 0.6) +
    '"' +
    (dash ? ' stroke-dasharray="4 3"' : "") +
    "/>";
  const curve = (x1, y1, x2, y2, dash, soft) => {
    const m = (x1 + x2) / 2;
    return (
      '<path d="M' +
      f(x1) +
      " " +
      f(y1) +
      "C" +
      f(m) +
      " " +
      f(y1) +
      " " +
      f(m) +
      " " +
      f(y2) +
      " " +
      f(x2) +
      " " +
      f(y2) +
      st(dash, soft)
    );
  };
  const box = (n, x0, w, y) =>
    '<a href="#' +
    esc(n.id) +
    '" tabindex="-1"><title>' +
    esc(name(n)) +
    '</title><rect class="n1" x="' +
    f(x0) +
    '" y="' +
    f(y - 15) +
    '" width="' +
    f(w) +
    '" height="30"/><text x="' +
    f(x0 + w / 2) +
    '" y="' +
    f(y + 5) +
    '" text-anchor="middle">' +
    esc(lab(n)) +
    "</text></a>";
  const leaf = (n, x0, y, end) =>
    '<a href="#' +
    esc(n.id) +
    '" tabindex="-1"><title>' +
    esc(name(n)) +
    '</title><circle cx="' +
    f(x0) +
    '" cy="' +
    f(y) +
    '" r="2.5" fill="var(--muted)"/><text class="n2" x="' +
    f(x0 + (end ? -9 : 9)) +
    '" y="' +
    f(y + 4.5) +
    '" text-anchor="' +
    (end ? "end" : "start") +
    '">' +
    esc(lab(n)) +
    "</text></a>";
  const dsh = (k) => k.e.type !== "influence";
  let a = "",
    b = "";
  const draw = (list, dir) => {
    const arcs = list.reduce((n, v) => n + v.sib.length, 0) <= 3,
      at = new Map(list.map((v) => [v.o.id, v])),
      x1 = dir < 0 ? X.u1 : X.d1,
      w = dir < 0 ? wU1 : wD1,
      inX = dir < 0 ? x1 + w : x1,
      outX = dir < 0 ? x1 : x1 + w,
      x2 = dir < 0 ? X.u2 : X.d2;
    for (const v of list) {
      a += dir < 0 ? curve(inX, v.y, X.c, cy, v.dash) : curve(X.c + wC, cy, inX, v.y, v.dash);
      /* the next step out sits on the same row as small names: one row per branch, however many there are */
      if (v.kids.length || v.more) {
        a += '<path d="M' + f(outX) + " " + f(v.y) + "H" + f(x2) + st(false, true);
        let cx = x2;
        for (const k of v.kids) {
          b += leaf(k.o, cx, v.y, dir < 0);
          cx += dir * w2(k.o);
        }
        if (v.more)
          b +=
            '<text class="more" x="' +
            f(cx + dir * 2) +
            '" y="' +
            f(v.y + 4) +
            '" text-anchor="' +
            (dir < 0 ? "end" : "start") +
            '">+' +
            v.more +
            "</text>";
      }
      /* arcs between neighbours only while they stay readable: a column with many of them turns into a knot */
      if (arcs)
        for (const k of v.sib) {
          const o = at.get(k.o.id),
            bow = outX + dir * (16 + Math.min(22, Math.abs(o.y - v.y) / 8));
          a +=
            '<path d="M' +
            f(outX) +
            " " +
            f(v.y) +
            "C" +
            f(bow) +
            " " +
            f(v.y) +
            " " +
            f(bow) +
            " " +
            f(o.y) +
            " " +
            f(outX) +
            " " +
            f(o.y) +
            st(dsh(k), true);
        }
      b += box(v.o, x1, w, v.y);
    }
  };
  draw(U, -1);
  draw(D, 1);
  const cap = (x0, w, k) =>
    '<text class="cap" x="' + f(x0 + w / 2) + '" y="20" text-anchor="middle">' + esc(t(k)) + "</text>";
  const me =
    '<rect x="' +
    f(X.c) +
    '" y="' +
    f(cy - 19) +
    '" width="' +
    f(wC) +
    '" height="38" fill="var(--accent)"/><text x="' +
    f(X.c + wC / 2) +
    '" y="' +
    f(cy + 5.5) +
    '" text-anchor="middle" style="font-family:var(--display);font-size:16px;font-weight:700;fill:var(--on-accent)">' +
    esc(selfLab) +
    "</text>";
  const fl = (l) =>
    '<ul class="chips">' +
    l
      .map((v) => '<li><a class="chip" tabindex="-1" href="#' + esc(v.o.id) + '">' + esc(name(v.o)) + "</a></li>")
      .join("") +
    "</ul>";
  const flow =
    '<div class="flow">' +
    (U.length ? '<span class="cap">' + t("up") + "</span>" + fl(U) + '<span class="arrow">↓</span>' : "") +
    '<span class="self">' +
    esc(name(self)) +
    "</span>" +
    (D.length ? '<span class="arrow">↓</span>' + fl(D) + '<span class="cap">' + t("down") + "</span>" : "") +
    "</div>";
  const two = wU2 || wD2;
  return (
    '<section><div class="tree" aria-hidden="true">' +
    flow +
    '<svg viewBox="0 0 ' +
    f(W) +
    " " +
    f(H) +
    '" style="width:' +
    f(W) +
    'px">' +
    (U.length ? cap(X.u1, wU1, "up") : "") +
    (D.length ? cap(X.d1, wD1, "down") : "") +
    a +
    b +
    me +
    '</svg></div><p class="hint wideonly">' +
    t(two ? "treeHint" : "treeHint1") +
    '</p><p class="hint narrowonly">' +
    t("flowHint") +
    "</p></section>"
  );
}
