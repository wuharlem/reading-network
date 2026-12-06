/* ---------- the basics every other file leans on: the data, names in the reader's language, small pieces of a page ----------
   build.py puts PRIVATE, DATA_URL, DATA_FORMAT, VERSION, COMMIT, REPO and DATA_REPO in front of this file. */
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
/* the public page follows the browser's language until the reader picks one; a personal page starts in Chinese */
const LANG_KEY = PRIVATE ? "rn-lang" : "rn-public-lang";
let L = PRIVATE || /^zh/i.test(navigator.language || "") ? "zh" : "en";
try {
  const s = localStorage.getItem(LANG_KEY);
  if (s === "en" || s === "zh") L = s;
} catch (e) {}
const t = (k) => T[L][k];
const N = new Map(),
  IN = new Map(),
  OUT = new Map();
/* put a data file into the three maps; a line whose end is not in the file is dropped */
function takeData(j) {
  for (const n of j.nodes) N.set(n.id, n);
  for (const e of j.edges) {
    if (!N.has(e.source) || !N.has(e.target)) continue;
    if (!OUT.has(e.source)) OUT.set(e.source, []);
    OUT.get(e.source).push(e);
    if (!IN.has(e.target)) IN.set(e.target, []);
    IN.get(e.target).push(e);
  }
}
const isLin = (x) => x === "influence" || x === "cite" || x === "mention";
/* a name in the reader's language: the Chinese label, or the original where there is one */
const name = (n) => (L === "en" && n.original ? n.original : n.label);
const alt = (n) => {
  const o = L === "en" ? n.label : n.original;
  return o && o !== name(n) ? o : "";
};
const link = (n) => '<a href="#' + esc(n.id) + '">' + esc(name(n)) + "</a>";
const out = (id, type) => (OUT.get(id) || []).filter((e) => e.type === type),
  inn = (id, type) => (IN.get(id) || []).filter((e) => e.type === type);
/* lines above and below a node. influence runs source -> target; cite and mention run from the citing book to what it cites */
function ups(id) {
  return (IN.get(id) || [])
    .filter((e) => e.type === "influence")
    .map((e) => ({ e, o: N.get(e.source) }))
    .concat(
      (OUT.get(id) || [])
        .filter((e) => e.type === "cite" || e.type === "mention")
        .map((e) => ({ e, o: N.get(e.target) })),
    );
}
function downs(id) {
  return (OUT.get(id) || [])
    .filter((e) => e.type === "influence")
    .map((e) => ({ e, o: N.get(e.target) }))
    .concat(
      (IN.get(id) || [])
        .filter((e) => e.type === "cite" || e.type === "mention")
        .map((e) => ({ e, o: N.get(e.source) })),
    );
}
const authorsOf = (id) => inn(id, "wrote").map((e) => N.get(e.source)),
  booksOf = (id) => out(id, "wrote").map((e) => N.get(e.target));
const place = (c) => {
  if (L !== "en" || !c) return c;
  return CTRY[c] || CTRY[String(c).split("（")[0]] || c;
};
const lg = (k) => (L === "en" && LANG[k] ? LANG[k] : k);
/* a question in the reader's language where the data has one (questionEn), with the lang attribute that matches */
const ask = (m) => (L === "en" && m.questionEn ? m.questionEn : m.question);
const askLang = (m) => (L === "en" && m.questionEn ? "en" : "zh-Hant");
const life = (a) => [place(a.country), a.years].filter(Boolean).join(" · ");
function host(u) {
  try {
    return new URL(u).hostname.replace(/^www\./i, "");
  } catch (e) {
    return u;
  }
}
function sources(e) {
  const r = [].concat(e.ref || []).filter((u) => /^https?:\/\//.test(u));
  if (r.length)
    return (
      '<p class="src">' +
      t("source") +
      (L === "zh" ? "：" : ": ") +
      r
        .map((u) => '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(host(u)) + "</a>")
        .join(L === "zh" ? "、" : ", ") +
      "</p>"
    );
  return '<p class="src pending">' + t("pending") + "</p>";
}
function lineItem(x) {
  const o = x.o,
    e = x.e,
    how = [].concat(e.how || []),
    asp = [].concat(e.aspect || []);
  const meta =
    o.type === "author"
      ? life(o)
      : authorsOf(o.id)
          .map(name)
          .join(L === "zh" ? "、" : ", ");
  const more =
    o.type === "author"
      ? [ups(o.id).length ? t("upN")(ups(o.id).length) : "", downs(o.id).length ? t("downN")(downs(o.id).length) : ""]
          .filter(Boolean)
          .join(" · ")
      : "";
  return (
    '<li><span class="who">' +
    link(o) +
    "</span>" +
    (meta || more ? '<span class="meta">' + esc([alt(o), meta, more].filter(Boolean).join(" · ")) + "</span>" : "") +
    '<ul class="chips">' +
    (e.type !== "influence" ? '<li class="chip kindtag">' + t(e.type) + "</li>" : "") +
    how
      .map(
        (h) =>
          '<li class="chip how"><span class="k">' +
          t("basis") +
          "</span>" +
          esc(L === "en" ? HOW[h] || h : h) +
          "</li>",
      )
      .join("") +
    asp
      .map(
        (a) =>
          '<li class="chip asp"><span class="k">' + t("asp") + "</span>" + esc(L === "en" ? ASP[a] || a : a) + "</li>",
      )
      .join("") +
    "</ul>" +
    (e.note ? '<p class="note" lang="zh-Hant">' + esc(e.note) + "</p>" : "") +
    sources(e) +
    "</li>"
  );
}
function lineBlock(title, list, empty) {
  return (
    "<section><h2>" +
    title +
    ' <span class="count">' +
    list.length +
    "</span></h2>" +
    (list.length ? '<ul class="lines">' + list.map(lineItem).join("") + "</ul>" : '<p class="hint">' + empty + "</p>") +
    "</section>"
  );
}
function bookRow(b, extra, withDate) {
  const au = authorsOf(b.id);
  return (
    "<li>" +
    link(b) +
    '<span class="by">' +
    [au.map(link).join(L === "zh" ? "、" : ", "), b.year ? esc(b.year) : ""].filter(Boolean).join(" · ") +
    "</span>" +
    marks(b, withDate) +
    (extra || "") +
    "</li>"
  );
}
const head = (kind, n, sub) =>
  '<div class="head"><a class="back" href="#top">' +
  t("home") +
  '</a><span class="kind">' +
  t(kind) +
  "</span><h1>" +
  esc(name(n)) +
  "</h1>" +
  (sub ? '<p class="sub">' + sub + "</p>" : "") +
  "</div>";
/* the node id or view name in the address, "" for the start page. A "#" part that is not valid percent-encoding
   (index.html#100%) names nothing, so it comes back as written and the page says it is not there. */
function hashId() {
  const raw = (location.hash || "").slice(1);
  try {
    return decodeURIComponent(raw);
  } catch (e) {
    return raw;
  }
}
const allBooks = () => [...N.values()].filter((n) => n.type === "book");
/* how wide a string will be drawn at font size fs, and a string cut to a width (a Chinese character counts 1, a Latin letter about half) */
function tw(s, fs) {
  let w = 0;
  for (const ch of String(s)) w += ch.charCodeAt(0) > 255 ? fs : fs * 0.56;
  return w;
}
function clip(s, max) {
  s = String(s);
  let w = 0,
    i = 0;
  for (const ch of s) {
    w += ch.charCodeAt(0) > 255 ? 1 : 0.56;
    if (w > max) return s.slice(0, i) + "…";
    i += ch.length;
  }
  return s;
}
const norm = (s) =>
  String(s || "")
    .trim()
    .toLowerCase();
