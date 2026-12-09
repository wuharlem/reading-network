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
/* format 1 wrote Chinese words where format 2 writes codes. A format 1 file is still read: its words are turned into the codes
   here, once, so the rest of the page only ever sees codes. A word this page does not know is left as it is and shown as it is. */
function upgrade1(j) {
  const back = (table, more) => {
    const m = Object.assign({}, more);
    for (const code of Object.keys(table)) m[table[code][0]] = code;
    return m;
  };
  const lang = back(LANG),
    ctry = back(CTRY, { 俄羅斯: "RU" }),
    how = back(HOW),
    asp = back(ASP),
    level = { 大類: "broad", 文類: "genre" };
  for (const n of j.nodes) {
    if (lang[n.lang]) n.lang = lang[n.lang];
    if (level[n.level]) n.level = level[n.level];
    if (typeof n.country === "string") {
      const at = n.country.indexOf("（"),
        base = at < 0 ? n.country : n.country.slice(0, at),
        note = at < 0 ? "" : n.country.slice(at + 1).replace(/）$/, "");
      if (ctry[base]) {
        n.country = ctry[base];
        if (note) n.countryNote = note;
      } else if (NOTE_EN[n.country]) {
        /* a remark with no country in front of it */
        n.countryNote = n.country;
        delete n.country;
      }
      if (NOTE_EN[n.countryNote]) n.countryNoteEn = NOTE_EN[n.countryNote];
    }
  }
  for (const e of j.edges) {
    /* a list as a rule, but a single word is read too */
    const each = (v, table) => (Array.isArray(v) ? v.map((x) => table[x] || x) : table[v] || v);
    if (e.how) e.how = each(e.how, how);
    if (e.aspect) e.aspect = each(e.aspect, asp);
  }
}
/* put a data file into the three maps; a line whose end is not in the file is dropped */
function takeData(j) {
  if ((j.format === undefined ? 1 : j.format) < 2) {
    upgrade1(j);
    upgradeMine1(j);
  }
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
/* the word for a code in the reader's language: from the page's own list, else from the browser, else the code itself */
const word = (table, code) => (table[code] ? table[code][L === "en" ? 1 : 0] : "");
function named(type, code) {
  try {
    return new Intl.DisplayNames([L === "en" ? "en" : "zh-Hant"], { type }).of(code) || "";
  } catch (e) {
    return "";
  }
}
const lg = (k) => word(LANG, k) || (/^[a-z]{2,3}$/.test(k) ? named("language", k) : "") || k;
/* a writer's country with the note that goes with it (born in..., later settled in...); the note has its own English */
function place(a) {
  const c = a.country,
    where = c ? word(CTRY, c) || (/^[A-Z]{2}$/.test(c) ? named("region", c) : "") || c : "",
    note = L === "en" ? a.countryNoteEn : a.countryNote;
  if (!note) return where;
  if (!where) return note.charAt(0).toUpperCase() + note.slice(1);
  return L === "en" ? where + " (" + note + ")" : where + "（" + note + "）";
}
/* a question in the reader's language where the data has one (questionEn), with the lang attribute that matches */
const ask = (m) => (L === "en" && m.questionEn ? m.questionEn : m.question);
const askLang = (m) => (L === "en" && m.questionEn ? "en" : "zh-Hant");
/* the short text about a writer (bio) or a book (intro), in the reader's language where the data has it (bioEn, introEn) */
function about(n) {
  const k = n.type === "author" ? "bio" : "intro",
    en = L === "en" && n[k + "En"],
    text = en || n[k],
    host = /^https:\/\/([a-z-]+)\.wikipedia\.org\/wiki\/./.exec(n.wiki || ""),
    wiki = host ? n.wiki : "",
    other = host && host[1].split("-")[0] !== L ? t("wikiIn")[host[1].split("-")[0]] || host[1] : "";
  if (!text && !wiki) return "";
  return (
    '<div class="about">' +
    (text ? '<p lang="' + (en ? "en" : "zh-Hant") + '">' + esc(text) + "</p>" : "") +
    (wiki
      ? '<p class="more"><a href="' +
        esc(wiki) +
        '" target="_blank" rel="noopener">' +
        esc(t("wiki")(other)) +
        "</a></p>"
      : "") +
    "</div>"
  );
}
const life = (a) => [place(a), a.years].filter(Boolean).join(" · ");
/* the year a writer was born, read from `years`: 「1883–1924」 → 1883, 「約50–約135」 → 50, 「約前384–前322」 → -384, "384–322 BC" → -384.
   Years before the common era come back negative. No birth year (「–1961」, "d. 1961", an empty field, a century) → null.
   The two halves are split at a dash; a plain hyphen splits only after the first year, and one before it is a minus sign
   (「-384–-322」), unless the field has nothing else to split at (「?-1961」 is a death year). */
const ERA_BEFORE = /前|\bB\.?C\.?(?:E\.?)?(?![a-z])/i,
  ERA_COMMON = /\b(?:A\.?D\.?|C\.?E\.?)(?![a-z])/i,
  NOT_A_YEAR = "(?!\\d|\\s*(?:世紀|月|日|st\\b|nd\\b|rd\\b|th\\b))";
function birthYear(years) {
  const s = String(years || "").replace(/−/g, "-");
  const cut = /^(.*?)[–—](.*)$/.exec(s) || /^(.*?\d[^\d-]*)-(.*)$/.exec(s);
  const born = cut ? cut[1] : s,
    died = cut ? cut[2] : "";
  if (!cut && /^\D*-|\bd\.|died|before|卒|歿|逝/i.test(s)) return null;
  const found = [...born.matchAll(new RegExp("(?<!\\d)(\\d{1,4})" + NOT_A_YEAR, "gi"))].map((m) => m[1]);
  const y = found.find((v) => v.length > 2) || found[0];
  if (!y) return null;
  const before = ERA_BEFORE.test(born) || /-\s*\d/.test(born) || (ERA_BEFORE.test(died) && !ERA_COMMON.test(born));
  return before ? -y : +y;
}
/* where a writer sits on the timeline: the earliest book of theirs here that has a year, else thirty years after their birth
   (there is no year 0, so a count that crosses from before the common era skips it) */
function yearOfAuthor(a) {
  let y = Infinity;
  for (const b of booksOf(a.id)) if (b.year && b.year < y) y = b.year;
  if (y !== Infinity) return y;
  const born = birthYear(a.years);
  if (born == null) return null;
  return born < 0 && born + 30 >= 0 ? born + 31 : born + 30;
}
/* a year as the reader sees it: 1913, 前354 / 354 BC */
const yearText = (y) => (y < 0 ? t("bce")(-y) : String(y));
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
      .map((h) => '<li class="chip how"><span class="k">' + t("basis") + "</span>" + esc(word(HOW, h) || h) + "</li>")
      .join("") +
    asp
      .map((a) => '<li class="chip asp"><span class="k">' + t("asp") + "</span>" + esc(word(ASP, a) || a) + "</li>")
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
