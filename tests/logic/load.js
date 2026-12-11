/* Runs the page's own source files in Node, without a browser, so the parts that only work things out
   (routes, reading-alongside clues, the longest chain, the lineage picture) can be tested on small made-up networks.
   The files are the ones build.py joins for the public page, in the same order, minus those that need a page to draw on. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const JS = path.join(__dirname, "..", "..", "src", "js");
/* the order comes from build.py itself (the public page's files), so a file added or moved there reaches these tests too */
const NEEDS_A_PAGE = ["trail.js", "maps.js", "lanes.js", "sunburst.js", "search.js", "app.js"];
function buildOrder() {
  const py = fs.readFileSync(path.join(JS, "..", "build.py"), "utf8");
  const list = (name) => {
    const m = new RegExp("^" + name + " = \\[([^\\]]*)\\]", "m").exec(py);
    if (!m) throw new Error("build.py no longer has a list called " + name);
    return m[1].match(/[\w-]+\.js/g) || [];
  };
  return [...list("JS_START"), ...list("JS_PUBLIC"), ...list("JS_REST")];
}
const FILES = buildOrder().filter((f) => !NEEDS_A_PAGE.includes(f));
const NAMES = [
  "N",
  "IN",
  "OUT",
  "T",
  "LANG",
  "CTRY",
  "HOW",
  "ASP",
  "NOTE_EN",
  "lg",
  "place",
  "upgrade1",
  "ups",
  "downs",
  "authorsOf",
  "booksOf",
  "tw",
  "clip",
  "pickName",
  "byPick",
  "findPaths",
  "rel",
  "longestChain",
  "motifBooks",
  "themesOf",
  "questionsOf",
  "alongside",
  "treeSvg",
  "birthYear",
  "yearOfAuthor",
  "yearText",
];

/* nodes: {id: {type, label, …}}; edges: "type source target" or [type, source, target, {more fields}] */
function network(nodes, edges, lang = "zh") {
  const context = vm.createContext({
    /* paths.js listens for its form on the page as it loads; nothing here ever submits it */
    document: { getElementById: () => ({ addEventListener() {} }) },
    navigator: { language: lang === "zh" ? "zh-TW" : "en-GB" },
    localStorage: { getItem: () => null, setItem() {} },
  });
  const settings = 'const PRIVATE=false,DATA_URL="",DATA_FORMAT=1,VERSION="",COMMIT="",REPO="",DATA_REPO="";\n';
  const source = settings + FILES.map((f) => fs.readFileSync(path.join(JS, f), "utf8")).join("\n");
  vm.runInContext(source + "\n;globalThis.page = {" + NAMES.join(",") + ", takeData};", context, {
    filename: "page.js",
  });
  context.page.takeData({
    nodes: Object.entries(nodes).map(([id, n]) => Object.assign({ id, label: id }, n)),
    edges: edges.map((e) => {
      const [type, source, target, more] = typeof e === "string" ? e.split(" ") : e;
      return Object.assign({ type, source, target }, more);
    }),
  });
  return context.page;
}

const author = (more) => Object.assign({ type: "author" }, more);
const book = (more) => Object.assign({ type: "book" }, more);
const theme = (more) => Object.assign({ type: "theme" }, more);
const motif = (more) => Object.assign({ type: "motif", question: "?" }, more);

module.exports = { network, FILES, NEEDS_A_PAGE, buildOrder, author, book, theme, motif };
