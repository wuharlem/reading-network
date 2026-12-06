/* Runs the page's own source files in Node, without a browser, so the parts that only work things out
   (routes, reading-alongside clues, the longest chain, the lineage picture) can be tested on small made-up networks.
   The files are the ones build.py joins, in the same order, minus those that need a page to draw on. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const JS = path.join(__dirname, "..", "..", "src", "js");
const FILES = ["core.js", "i18n.js", "personal-stub.js", "paths.js", "pages.js", "tree.js"];
const NAMES = [
  "N",
  "IN",
  "OUT",
  "T",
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
  "alongside",
  "treeSvg",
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

module.exports = { network, author, book, theme, motif };
