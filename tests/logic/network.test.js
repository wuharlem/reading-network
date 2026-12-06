const { test } = require("node:test");
const assert = require("node:assert/strict");
const { network, author, book, theme, motif } = require("./load.js");

const near = (p, id) => p.alongside(p.N.get(id));
const score = (list, id) => (list.find((x) => x.b.id === id) || { s: 0 }).s;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + " is not " + b);

test("a line whose end is missing from the file is dropped", () => {
  const p = network({ a: author(), b: book() }, ["wrote a b", "wrote a gone", "influence gone a"]);
  assert.equal(p.OUT.get("a").length, 1);
  assert.equal(p.IN.get("a"), undefined);
});

test("upstream and downstream: influence runs from source to target, a citation from the citing book to what it cites", () => {
  const p = network({ a: author(), b: author(), c: author(), k: book() }, [
    "influence a b",
    "influence b c",
    "cite k b",
    "mention b a",
  ]);
  assert.deepEqual([...p.ups("b").map((x) => x.o.id)].sort(), ["a", "a"]);
  assert.deepEqual([...p.downs("b").map((x) => x.o.id)].sort(), ["c", "k"]);
});

test("reading alongside: a theme two books share counts more than one many share, and a theme of one book counts nothing", () => {
  const nodes = { b: book(), two: book(), many: book(), rare: theme(), common: theme(), alone: theme() };
  const edges = ["theme b rare", "theme two rare", "theme b common", "theme many common", "theme b alone"];
  for (let i = 0; i < 10; i++) {
    nodes["o" + i] = book();
    edges.push("theme o" + i + " common");
  }
  const p = network(nodes, edges),
    list = near(p, "b");
  close(score(list, "two"), 1 / Math.log(3));
  close(score(list, "many"), 1 / Math.log(13));
  assert.equal(list[0].b.id, "two");
  assert.deepEqual([...list[0].th.map((x) => x.id)], ["rare"]);
  assert.ok(!list.some((x) => x.b.id === "b"), "a book is not its own companion");
});

test("reading alongside: a shared question counts half of what a shared theme would", () => {
  const p = network({ b: book(), o: book(), t1: theme(), t2: theme(), q: motif() }, [
    "theme b t1",
    "theme o t2",
    "motif t1 q",
    "motif t2 q",
  ]);
  const list = near(p, "b");
  close(score(list, "o"), 0.5 / Math.log(3));
  assert.deepEqual([...list[0].ms.map((m) => m.id)], ["q"]);
});

test("reading alongside: a theme's note that is not worded as a question does not count", () => {
  const p = network({ b: book(), o: book(), t1: theme(), t2: theme(), q: { type: "motif" } }, [
    "theme b t1",
    "theme o t2",
    "motif t1 q",
    "motif t2 q",
  ]);
  assert.equal(near(p, "b").length, 0);
});

test("reading alongside: lines between the books count 1, 0.5 and 0.25; a line between their writers 0.5", () => {
  const p = network({ b: book(), i: book(), c: book(), m: book(), w: book(), a: author(), z: author() }, [
    "influence i b",
    "cite b c",
    "mention m b",
    "wrote a b",
    "wrote z w",
    "influence z a",
  ]);
  const list = near(p, "b");
  assert.equal(score(list, "i"), 1);
  assert.equal(score(list, "c"), 0.5);
  assert.equal(score(list, "m"), 0.25);
  assert.equal(score(list, "w"), 0.5);
  assert.deepEqual([...list.map((x) => x.b.id)], ["i", "c", "w", "m"]);
});

test("reading alongside: books by the same writer or in the same series are left out, and the list stops at eight", () => {
  const nodes = { b: book({ series: "s" }), same: book(), vol2: book({ series: "s" }), a: author(), x: theme() };
  const edges = ["wrote a b", "wrote a same", "theme b x", "theme same x", "theme vol2 x"];
  for (let i = 0; i < 12; i++) {
    nodes["o" + i] = book();
    edges.push("theme o" + i + " x");
  }
  const got = near(network(nodes, edges), "b").map((x) => x.b.id);
  assert.equal(got.length, 8);
  assert.ok(!got.includes("same") && !got.includes("vol2"));
});

test("the longest chain follows writer-to-writer influence only and shows at most six names", () => {
  const p = network({ a: author(), b: author(), c: author(), d: author(), k: book(), lone: author() }, [
    "influence a b",
    "influence b c",
    "influence c d",
    "influence d k",
    "influence lone k",
  ]);
  assert.deepEqual([...p.longestChain().map((n) => n.id)], ["a", "b", "c", "d"]);
  const nodes = {},
    edges = [];
  for (let i = 0; i < 9; i++) {
    nodes["w" + i] = author();
    if (i) edges.push("influence w" + (i - 1) + " w" + i);
  }
  assert.deepEqual(
    [
      ...network(nodes, edges)
        .longestChain()
        .map((n) => n.id),
    ],
    ["w0", "w1", "w2", "w3", "w4", "w5"],
  );
});

test("the longest chain is the same whatever order the file lists the writers in, loop or not", () => {
  const edges = ["influence x a", "influence a b", "influence b a"];
  for (const order of [
    ["x", "a", "b"],
    ["b", "a", "x"],
    ["a", "b", "x"],
  ]) {
    const nodes = {};
    for (const id of order) nodes[id] = author();
    assert.deepEqual(
      [
        ...network(nodes, edges)
          .longestChain()
          .map((n) => n.id),
      ],
      ["x", "a", "b"],
      order.join(" "),
    );
  }
});

test("the longest chain ends on a loop instead of going round it", () => {
  const p = network({ a: author(), b: author(), c: author() }, ["influence a b", "influence b c", "influence c a"]);
  const chain = p.longestChain().map((n) => n.id);
  assert.equal(chain.length, 3);
  assert.equal(new Set(chain).size, 3);
  assert.deepEqual(
    [
      ...network({ a: author() }, [])
        .longestChain()
        .map((n) => n.id),
    ],
    ["a"],
  );
});

test("the books a question gathers come through its themes, each book once", () => {
  const p = network({ q: motif(), t1: theme(), t2: theme(), b1: book(), b2: book() }, [
    "motif t1 q",
    "motif t2 q",
    "theme b1 t1",
    "theme b1 t2",
    "theme b2 t2",
  ]);
  assert.deepEqual([...p.motifBooks("q").map((b) => b.id)].sort(), ["b1", "b2"]);
});

test("text is measured and cut by drawn width: a Chinese character counts one, a Latin letter about half", () => {
  const p = network({}, []);
  assert.equal(p.tw("中文", 10), 20);
  close(p.tw("ab", 10), 11.2);
  assert.equal(p.clip("一二三四五", 3), "一二三…");
  assert.equal(p.clip("一二三", 3), "一二三");
  assert.equal(p.clip("abcdef", 3), "abcde…");
  assert.equal(p.clip("𠮷𠮷𠮷", 2), "𠮷𠮷…");
});

const links = (svg, id) => svg.split('href="#' + id + '"').length - 1;

test("the lineage picture: nothing to draw without lineage", () => {
  assert.equal(network({ a: author(), b: book() }, ["wrote a b"]).treeSvg("a"), "");
});

test("the lineage picture: each person is drawn once per side, and a branch shows two further names and counts the rest", () => {
  const p = network(
    {
      me: author(),
      up: author({ label: "上游" }),
      g1: author(),
      g2: author(),
      g3: author(),
      g4: author(),
      dn: author(),
    },
    [
      "influence up me",
      "influence g1 up",
      "influence g2 up",
      "influence g3 up",
      "influence g4 up",
      "influence me dn",
      "influence g1 me",
    ],
  );
  const svg = p.treeSvg("me");
  assert.ok(svg.includes("上游"));
  /* up has four upstream names: g1 already has a box of its own, g2 and g3 are listed, g4 is the "+1" */
  assert.match(svg, /<text class="more"[^>]*>\+1</);
  assert.equal(links(svg, "g4"), 0);
  /* g1 is one step away and two steps away (through up): one mark in the picture, plus one chip in the narrow-screen list */
  assert.equal(links(svg, "g1"), 2);
  assert.equal(links(svg, "g2"), 1);
  assert.equal(links(svg, "dn"), 2);
  assert.ok(!svg.includes('href="#me"'), "the writer's own box is not a link to the same page");
});

test("the lineage picture: a name two branches share is listed under the first and counted under the other", () => {
  const p = network({ me: author(), u1: author(), u2: author(), s: author() }, [
    "influence u1 me",
    "influence u2 me",
    "influence s u1",
    "influence s u2",
  ]);
  const svg = p.treeSvg("me");
  assert.equal(links(svg, "s"), 1);
  assert.match(svg, /<text class="more"[^>]*>\+1</);
});
