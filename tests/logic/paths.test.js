const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { network, author, book, theme, motif, FILES, NEEDS_A_PAGE, buildOrder } = require("./load.js");

/* what the page hands back was made in its own world, so copy it into plain arrays before comparing */
const ids = (steps) => Array.from(steps, (s) => s.to);
const none = (routes) => assert.equal(routes.length, 0);

test("there is no route from a node to itself, to an unknown node, or across a gap", () => {
  const p = network({ a: author(), b: book(), c: author(), d: book() }, ["wrote a b", "wrote c d"]);
  none(p.findPaths("a", "a", 3));
  none(p.findPaths("a", "nobody", 3));
  none(p.findPaths("a", "d", 3));
});

test("a route lists its steps in order, each with the line it used", () => {
  const p = network({ a: author(), b: book(), c: author() }, ["wrote a b", ["cite", "b", "c", { note: "n" }]]);
  const [route] = p.findPaths("a", "c", 1);
  assert.deepEqual(ids(route), ["b", "c"]);
  assert.equal(route[0].from, "a");
  assert.equal(route[1].e.type, "cite");
  assert.equal(route[1].e.note, "n");
});

test("lines run both ways for a route", () => {
  const p = network({ a: author(), b: book() }, ["wrote a b"]);
  assert.deepEqual(ids(p.findPaths("b", "a", 1)[0]), ["a"]);
});

test("a theme few books share is preferred to one many books share", () => {
  const nodes = { x: book(), y: book(), rare: theme(), common: theme() };
  const edges = ["theme x rare", "theme y rare", "theme x common", "theme y common"];
  for (let i = 0; i < 20; i++) {
    nodes["o" + i] = book();
    edges.push("theme o" + i + " common");
  }
  const p = network(nodes, edges);
  const routes = p.findPaths("x", "y", 2);
  assert.deepEqual(ids(routes[0]), ["rare", "y"]);
  assert.deepEqual(ids(routes[1]), ["common", "y"]);
});

test("a shared question costs half as much again as another node with as many lines", () => {
  /* two roads from a to z. m has three lines (ln 4 ≈ 1.39), the question q has two (ln 3 ≈ 1.10, times 1.5 ≈ 1.65):
     without the weight on questions q would be the cheaper one */
  const p = network({ a: author(), z: author(), m: author(), other: author(), q: motif() }, [
    "influence a m",
    "influence m z",
    "influence m other",
    "motif a q",
    "motif z q",
  ]);
  const routes = p.findPaths("a", "z", 2);
  assert.deepEqual(ids(routes[0]), ["m", "z"]);
  assert.deepEqual(ids(routes[1]), ["q", "z"]);
});

test("a book is a cheap step however many lines it has", () => {
  const nodes = { a: author(), z: author(), m: author(), b: book() };
  const edges = ["influence a m", "influence m z", "wrote a b", "wrote z b"];
  for (let i = 0; i < 10; i++) {
    nodes["o" + i] = book();
    edges.push("cite o" + i + " b");
  }
  assert.deepEqual(ids(network(nodes, edges).findPaths("a", "z", 1)[0]), ["b", "z"]);
});

test("awards and fields are not roads", () => {
  const p = network({ a: author(), c: author(), prize: { type: "award" } }, ["award a prize", "award c prize"]);
  none(p.findPaths("a", "c", 3));
});

test("it gives up to k routes and never the same one twice", () => {
  const p = network({ a: author(), z: author(), m1: author(), m2: author(), m3: author() }, [
    "influence a m1",
    "influence m1 z",
    "influence a m2",
    "influence m2 z",
    "influence a m3",
    "influence m3 z",
  ]);
  const three = p.findPaths("a", "z", 3).map((r) => ids(r).join(">"));
  assert.equal(three.length, 3);
  assert.equal(new Set(three).size, 3);
  assert.equal(p.findPaths("a", "z", 2).length, 2);
  /* only one road exists: asking for three still gives one */
  const q = network({ a: author(), b: book() }, ["wrote a b"]);
  assert.equal(q.findPaths("a", "b", 3).length, 1);
});

test("a step is worded from the node the reader comes from", () => {
  const p = network({ a: author(), b: book(), c: author() }, ["wrote a b", "influence a c"]);
  const wrote = p.OUT.get("a")[0],
    shaped = p.OUT.get("a")[1];
  assert.equal(p.rel({ from: "a", to: "b", e: wrote }), p.T.zh.relWrote);
  assert.equal(p.rel({ from: "b", to: "a", e: wrote }), p.T.zh.relWrittenBy);
  assert.equal(p.rel({ from: "c", to: "a", e: shaped }), p.T.zh.relShapedBy);
  const en = network({ a: author(), b: book() }, ["wrote a b"], "en");
  assert.equal(en.rel({ from: "a", to: "b", e: en.OUT.get("a")[0] }), en.T.en.relWrote);
});

test("a name typed into the route boxes finds its node, the full choice first", () => {
  const p = network(
    {
      a: author({ label: "卡繆" }),
      b1: book({ label: "異鄉人" }),
      o: author({ label: "另一位" }),
      b2: book({ label: "異鄉人" }),
    },
    ["wrote a b1", "wrote o b2"],
  );
  assert.equal(p.pickName(p.N.get("b1")), "異鄉人 · 卡繆 · " + p.T.zh.book);
  assert.equal(p.byPick("異鄉人 · 另一位 · " + p.T.zh.book).id, "b2");
  assert.equal(p.byPick(" 卡繆 ").id, "a");
  assert.equal(p.byPick("沒有這個名字"), null);
  assert.equal(p.byPick(""), null);
});

test("these tests run every file of the page except the ones known to need a page", () => {
  const all = fs.readdirSync(path.join(__dirname, "..", "..", "src", "js")).filter((f) => f.endsWith(".js"));
  const personal = ["i18n-personal.js", "personal.js"];
  assert.deepEqual([...FILES, ...NEEDS_A_PAGE, ...personal].sort(), all.sort());
  for (const f of NEEDS_A_PAGE) assert.ok(buildOrder().includes(f), f + " is no longer in build.py");
});
