/* ---------- personal layer ----------
   data.json holds the bibliography plus Claude's estimates (loadEst, diff, rec, pickWhy). What the reader sets himself
   (status, rating, finished, brain/emotion/time/notes, dlang/dform/dpre) lives outside it, one entry per node id: in the database
   collection "state" where the page runs inside Claude, otherwise in this browser's localStorage. ST is that collection. */
let ST = new Map(),
  db = null;
const LSO = "reading-network-overlay-v1";
/* what is stored are codes; the words shown for them are [Chinese, English] */
const STATUS = ["done", "reading", "paused", "to-read"],
  ST_W = {
    done: ["讀完", "Read"],
    reading: ["在讀", "Reading"],
    paused: ["擱置", "Paused"],
    "to-read": ["待讀", "To read"],
  };
const ln = (x) => x[L === "en" ? 1 : 0];
const tS = (s) => (ST_W[s] ? ln(ST_W[s]) : s);
const stOf = (n) => Object.assign(n.type === "book" ? { status: "to-read" } : {}, ST.get(n.id) || {});
const LOADK = ["brain", "emotion", "time", "notes"],
  LOADN = { brain: ["腦力", "Mind"], emotion: ["情緒", "Feeling"], time: ["時段", "Time"], notes: ["筆記", "Notes"] };
const DIFFK = ["lang", "form", "pre"],
  DIFFN = { lang: ["語言", "Language"], form: ["形式", "Form"], pre: ["前置", "Background"] };
const LV3 = ["low", "mid", "high"],
  LOADO = { brain: LV3, emotion: LV3, time: ["any", "block"], notes: ["skip", "take"] },
  OPT_W = {
    low: ["低", "Low"],
    mid: ["中", "Medium"],
    high: ["高", "High"],
    any: ["零碎可", "In spare moments"],
    block: ["要整塊", "Needs a stretch"],
    skip: ["不用記", "No notes"],
    take: ["要記", "Take notes"],
  };
const tO = (v) => (OPT_W[v] ? ln(OPT_W[v]) : v);
/* entries and estimates written before the codes carry the Chinese words: they are read as the codes they stand for */
const WAS = { 讀完: "done", 在讀: "reading", 擱置: "paused", 待讀: "to-read" };
for (const code of Object.keys(OPT_W)) WAS[OPT_W[code][0]] = code;
const CODED = ["status", "brain", "emotion", "time", "notes", "dlang", "dform", "dpre", "lang", "form", "pre"];
function coded(o) {
  if (!o || typeof o !== "object") return o;
  const r = Object.assign({}, o);
  for (const k of CODED) if (typeof r[k] === "string" && WAS[r[k]]) r[k] = WAS[r[k]];
  return r;
}
function upgradeMine1(j) {
  const lang = {};
  for (const code of Object.keys(LANG)) lang[LANG[code][0]] = code;
  for (const n of j.nodes) {
    if (lang[n.readLang]) n.readLang = lang[n.readLang];
    if (n.loadEst) n.loadEst = coded(n.loadEst);
    if (n.diff) n.diff = coded(n.diff);
  }
}
/* where to buy or borrow the reader's own edition, worked out from its ISBN (digits only go into the addresses) */
// 欄位裡可能不只有號碼（「9789573337515（平裝）」），所以是找出號碼，不是把其他字刪掉
function isbnOf(text) {
  const m = String(text)
    .toUpperCase()
    .match(/(?<![0-9])(?:97[89](?:[- ]?[0-9]){10}|(?:[0-9][- ]?){9}[0-9X])(?![0-9X])/);
  if (!m) return "";
  const n = m[0].replace(/[- ]/g, ""),
    d = [...n].map((c) => (c === "X" ? 10 : +c));
  const ok =
    n.length === 13
      ? d.reduce((s, x, i) => s + x * (i % 2 ? 3 : 1), 0) % 10 === 0
      : d.reduce((s, x, i) => s + x * (10 - i), 0) % 11 === 0;
  return ok ? n : "";
}
function findLinks(isbn) {
  const n = isbnOf(isbn);
  if (!n) return "";
  const a = (href, label) => '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(label) + "</a>";
  return (
    '<span class="est"> · ' +
    [
      a("https://search.books.com.tw/search/query/key/" + n, t("buy")),
      a("https://search.worldcat.org/search?q=bn%3A" + n, t("borrow")),
    ].join(" · ") +
    "</span>"
  );
}
function marks(b, withDate) {
  if (b.type !== "book") return "";
  const s = stOf(b);
  let h = "";
  if (s.status !== "to-read" || s.rating)
    h +=
      '<span class="mark' +
      (s.status === "reading" ? " on" : "") +
      '">' +
      esc(
        [
          s.status !== "to-read" ? tS(s.status) : "",
          s.rating ? "★" + s.rating : "",
          withDate && s.finished ? s.finished : "",
        ]
          .filter(Boolean)
          .join(" "),
      ) +
      "</span>";
  if (b.byClaude) h += '<span class="mark pick">' + t("pick") + "</span>";
  return h;
}
const finCmp = (x, y) =>
  String(stOf(y).finished || "").localeCompare(String(stOf(x).finished || "")) ||
  (stOf(y).rating || 0) - (stOf(x).rating || 0);
const SHELF = [
  ["mine-reading", "reading"],
  ["mine-paused", "paused"],
  ["mine-done", "done"],
  ["mine-toread", "to-read"],
  ["picks", ""],
];
function shelfBooks(key) {
  const bs = allBooks();
  if (key === "picks") return bs.filter((b) => b.byClaude).sort((x, y) => (x.year || 9999) - (y.year || 9999));
  const s = SHELF.find((x) => x[0] === key)[1],
    l = bs.filter((b) => stOf(b).status === s && !(s === "to-read" && b.byClaude));
  return s === "done" ? l.sort(finCmp) : l.sort((x, y) => (x.year || 9999) - (y.year || 9999));
}
const shelfName = (x) => (x[1] ? tS(x[1]) : t("pick"));
function shelfTabs(key) {
  return (
    '<ul class="chips">' +
    SHELF.map(
      (x) =>
        '<li><a class="chip" href="#' +
        x[0] +
        '"' +
        (x[0] === key ? ' aria-current="page"' : "") +
        ">" +
        esc(shelfName(x)) +
        '<span class="count">' +
        shelfBooks(x[0]).length +
        "</span></a></li>",
    ).join("") +
    "</ul>"
  );
}
function shelfPage(key) {
  const x = SHELF.find((v) => v[0] === key),
    bs = shelfBooks(key),
    rated = bs.filter((b) => stOf(b).rating);
  const avg =
    key === "mine-done" && rated.length
      ? t("avg") + " " + (rated.reduce((a, b) => a + Number(stOf(b).rating), 0) / rated.length).toFixed(2)
      : "";
  return (
    '<div class="head"><a class="back" href="#top">' +
    t("home") +
    '</a><span class="kind">' +
    t("mine") +
    "</span><h1>" +
    esc(shelfName(x)) +
    "</h1>" +
    (avg ? '<p class="sub">' + esc(avg) + "</p>" : "") +
    "</div>" +
    shelfTabs(key) +
    "<section><h2>" +
    esc(shelfName(x)) +
    ' <span class="count">' +
    bs.length +
    "</span></h2>" +
    (bs.length
      ? '<ul class="books">' + bs.map((b) => bookRow(b, "", true)).join("") + "</ul>"
      : '<p class="hint">' + t("noneHere") + "</p>") +
    "</section>"
  );
}
function myHome() {
  const reading = shelfBooks("mine-reading"),
    done = shelfBooks("mine-done").slice(0, 6);
  const col = (cap, l) =>
    '<div class="col"><span class="cap">' +
    esc(cap) +
    "</span>" +
    (l.length
      ? '<ul class="books">' + l.map((b) => bookRow(b, "", true)).join("") + "</ul>"
      : '<p class="hint">' + t("noneHere") + "</p>") +
    "</div>";
  return (
    "<section><h2>" +
    t("mine") +
    "</h2>" +
    shelfTabs("") +
    '<div class="two">' +
    col(tS("reading"), reading) +
    col(t("recent"), done) +
    "</div></section>"
  );
}
function myBook(b) {
  const s = stOf(b),
    rows = [],
    sep = L === "zh" ? "、" : ", ";
  rows.push([
    t("status"),
    '<span class="seg" role="group" aria-label="' +
      esc(t("status")) +
      '">' +
      STATUS.map(
        (v) =>
          '<button type="button" data-st="' +
          v +
          '" aria-pressed="' +
          (s.status === v) +
          '">' +
          esc(tS(v)) +
          "</button>",
      ).join("") +
      "</span>",
  ]);
  rows.push([
    t("rating"),
    '<input id="my-rating" type="number" inputmode="decimal" min="1" max="5" step="0.5" aria-label="' +
      esc(t("rating")) +
      '" value="' +
      esc(s.rating || "") +
      '">',
  ]);
  if (s.status === "done")
    rows.push([
      t("fin"),
      '<input id="my-fin" type="text" placeholder="2026-12-05" aria-label="' +
        esc(t("fin")) +
        '" value="' +
        esc(s.finished || "") +
        '">',
    ]);
  if (b.readLang) rows.push([t("readLang"), esc(lg(b.readLang))]);
  const tr = inn(b.id, "translated");
  if (tr.length)
    rows.push([
      t("translator"),
      tr
        .map((e) => link(N.get(e.source)) + (e.note ? '<span class="est">（' + esc(e.note) + "）</span>" : ""))
        .join(sep),
    ]);
  if (b.isbn) rows.push(["ISBN", esc(b.isbn) + findLinks(b.isbn)]);
  if (b.series) rows.push([t("series"), esc(b.series)]);
  const fm = out(b.id, "form").map((e) => name(N.get(e.target)));
  if (fm.length) rows.push([t("form"), esc(fm.join(sep))]);
  const pre = [],
    e = b.loadEst || {},
    d0 = b.diff || {};
  const row = (key, lab, opts, val, soft) =>
    '<div class="ovrow"><span class="cap">' +
    esc(lab) +
    '</span><span class="seg" role="group" aria-label="' +
    esc(lab) +
    '">' +
    opts
      .map(
        (v) =>
          '<button type="button" data-ov="' +
          key +
          '" data-v="' +
          v +
          '" class="' +
          (val === v && soft ? "soft" : "") +
          '" aria-pressed="' +
          (val === v && !soft) +
          '">' +
          esc(tO(v)) +
          "</button>",
      )
      .join("") +
    "</span></div>";
  pre.push([t("load"), LOADK.map((k) => row(k, ln(LOADN[k]), LOADO[k], s[k] || e[k], !s[k])).join("")]);
  pre.push([t("diff"), DIFFK.map((k) => row("d" + k, ln(DIFFN[k]), LV3, s["d" + k] || d0[k], !s["d" + k])).join("")]);
  if (b.rec)
    pre.push([
      t("rec"),
      esc(b.rec) + (b.recWhy ? '<span class="why" lang="zh-Hant">' + esc(b.recWhy) + "</span>" : ""),
    ]);
  const dl = (r) => "<dl>" + r.map((x) => "<dt>" + esc(x[0]) + "</dt><dd>" + x[1] + "</dd>").join("") + "</dl>";
  return (
    "<section><h2>" +
    t("myRead") +
    "</h2>" +
    dl(rows) +
    "</section>" +
    (pre.length
      ? "<section><h2>" + t("before") + "</h2>" + dl(pre) + '<p class="hint">' + t("editHint") + "</p></section>"
      : "")
  );
}
function note(msg) {
  const n = $("store-note");
  n.hidden = !msg;
  n.textContent = msg || "";
}
function saveLocal() {
  try {
    let j = JSON.parse(localStorage.getItem(LSO) || "null") || {};
    j.state = [...ST];
    localStorage.setItem(LSO, JSON.stringify(j));
  } catch (e) {}
}
/* empty values are not stored, and an entry left with nothing is removed */
/* quiet: store the change without drawing the page again. A field that was typed in is saved when focus leaves it, which is
   often a click on something else on the page; drawing the page again at that moment would replace the thing being clicked. */
async function save(id, patch, quiet) {
  const o = Object.assign({}, ST.get(id) || {}, patch);
  for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === null || o[k] === "" || o[k] === false) delete o[k];
  if (o.status === "to-read") delete o.status;
  if (o.status !== "done") delete o.finished;
  const has = Object.keys(o).length > 0;
  if (has) ST.set(id, o);
  else ST.delete(id);
  if (!quiet) {
    first = true;
    render();
  }
  if (db) {
    try {
      const ref = db.collection("state").doc(id);
      if (has) await ref.set(o);
      else await ref.delete();
      note("");
    } catch (e) {
      note(t("saveFail"));
    }
  } else saveLocal();
}
function curBook() {
  const n = N.get(hashId());
  return n && n.type === "book" ? n : null;
}
$("main").addEventListener("click", (ev) => {
  const n = curBook(),
    o = ev.target.closest("button[data-ov]");
  if (o && n) {
    const k = o.dataset.ov,
      v = o.dataset.v;
    save(n.id, { [k]: (ST.get(n.id) || {})[k] === v ? "" : v }).catch(() => {});
    const again = document.querySelector('button[data-ov="' + k + '"][data-v="' + v + '"]');
    if (again) again.focus({ preventScroll: true });
    return;
  }
  const b = ev.target.closest("button[data-st]");
  if (!b || !n) return;
  const v = b.dataset.st;
  save(n.id, { status: v }).catch(() => {});
  const again = document.querySelector('button[data-st="' + v + '"]');
  if (again) again.focus({ preventScroll: true });
});
$("main").addEventListener("change", (ev) => {
  const n = curBook();
  if (!n) return;
  if (ev.target.id === "my-rating") {
    const v = Number(ev.target.value),
      rating = ev.target.value === "" ? "" : v >= 1 && v <= 5 ? Math.round(v * 2) / 2 : stOf(n).rating || "";
    ev.target.value = rating;
    save(n.id, { rating }, true);
  }
  if (ev.target.id === "my-fin") {
    const v = ev.target.value.trim();
    if (v === "" || /^\d{4}(-\d{2}(-\d{2})?)?$/.test(v)) save(n.id, { finished: v }, true);
    else ev.target.value = stOf(n).finished || "";
  }
});
function useLocal(why) {
  try {
    const j = JSON.parse(localStorage.getItem(LSO) || "null");
    if (j && j.state) ST = new Map(j.state.map(([id, o]) => [id, coded(o)]));
  } catch (e) {}
  note(t(why || "localNote"));
  const sn = $("store-note");
  if (sn) sn.classList.toggle("pending", !why);
  first = true;
  render();
}
/* a state collection as one string, the same whatever order the entries and their fields arrive in */
function stateKey(m) {
  return JSON.stringify(
    [...m]
      .sort((x, y) => (x[0] < y[0] ? -1 : 1))
      .map(([id, o]) => [
        id,
        Object.keys(o)
          .sort()
          .map((k) => [k, o[k]]),
      ]),
  );
}
async function bootState() {
  const c = window.claude;
  db = c && c.use ? await c.use("db").catch(() => null) : null;
  if (!db) {
    useLocal(c && c.use ? "" : "localOnly");
    return;
  }
  const timer = setTimeout(() => note(t("localNote")), 10000);
  db.collection("state").onSnapshot(
    (snap) => {
      clearTimeout(timer);
      note("");
      const next = new Map(snap.docs.map((d) => [d.id, coded(d.data())])),
        same = stateKey(next) === stateKey(ST);
      ST = next;
      /* the database echoes every save back. When it only repeats what the page already shows there is nothing to draw,
         and drawing anyway would replace a button in the middle of a click on it */
      if (same) return;
      const a = document.activeElement;
      if (a && a.tagName === "INPUT" && $("main").contains(a))
        return; /* do not rebuild the page under a field being typed in */
      first = true;
      render();
    },
    () => {
      clearTimeout(timer);
      note(t("localNote"));
    },
  );
}
