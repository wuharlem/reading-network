const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { network, author, book } = require("./load.js");

const ROOT = path.join(__dirname, "..", "..");
const read = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, name), "utf8"));
const was = read("data/format-1-values.json");
const plain = (x) => JSON.parse(JSON.stringify(x));

test("the page turns every old word into the code the conversion tool gives it", () => {
  const p = network({}, []);
  const nodes = [],
    want = [];
  for (const [word, code] of Object.entries(was.lang)) {
    nodes.push({ id: "b", lang: word });
    want.push({ id: "b", lang: code });
  }
  for (const [word, code] of Object.entries(was.country)) {
    nodes.push({ id: "a", country: word }, { id: "a", country: word + "（生於別處）" });
    want.push({ id: "a", country: code }, { id: "a", country: code, countryNote: "生於別處" });
  }
  for (const [note, en] of Object.entries(was.countryNote)) {
    nodes.push(
      { id: "a", country: note },
      { id: "a", country: "美國（" + note + "）" },
      { id: "a", country: "美國（" + note },
    );
    const both = { countryNote: note, countryNoteEn: en };
    want.push({ id: "a", ...both }, { id: "a", country: "US", ...both }, { id: "a", country: "US", ...both });
  }
  for (const [word, code] of Object.entries(was.level)) {
    nodes.push({ id: "f", level: word });
    want.push({ id: "f", level: code });
  }
  const j = { nodes, edges: [{ how: Object.keys(was.how), aspect: Object.keys(was.aspect) }] };
  p.upgrade1(j);
  assert.deepEqual(plain(j.nodes), want);
  assert.deepEqual(plain(j.edges[0].how), Object.values(was.how));
  assert.deepEqual(plain(j.edges[0].aspect), Object.values(was.aspect));
  assert.deepEqual(plain(p.NOTE_EN), was.countryNote);
});

test("a how or aspect written as one word instead of a list is turned into its code too", () => {
  const j = { nodes: [], edges: [{ how: "自述", aspect: "文體" }, { how: "聽說" }] };
  network({}, []).upgrade1(j);
  assert.deepEqual(plain(j.edges), [{ how: "own-account", aspect: "style" }, { how: "聽說" }]);
});

test("the old sample, read by the page, is the converted sample", () => {
  const old = read("tests/fixtures/sample-format-1.json"),
    now = read("data/sample/data.json");
  network({}, []).upgrade1(old);
  assert.deepEqual(plain(old.nodes), now.nodes);
  assert.deepEqual(plain(old.edges), now.edges);
});

test("a word the page does not know is left alone and shown as it is", () => {
  const p = network({ a: author({ country: "亞特蘭提斯" }), b: book({ lang: "火星文" }) }, ["wrote a b"]);
  assert.equal(p.place(p.N.get("a")), "亞特蘭提斯");
  assert.equal(p.lg("火星文"), "火星文");
});

test("every code has a word in both languages, and the page words match the old ones", () => {
  const p = network({}, []);
  for (const [name, old] of [
    ["LANG", was.lang],
    ["CTRY", was.country],
    ["HOW", was.how],
    ["ASP", was.aspect],
  ]) {
    const table = p[name];
    assert.deepEqual(Object.keys(table).sort(), [...new Set(Object.values(old))].sort(), name);
    for (const [word, code] of Object.entries(old)) {
      assert.ok(table[code][1], name + " " + code + " has English");
      if (word !== "俄羅斯") assert.equal(table[code][0], word, name);
    }
  }
});

test("country and language are named in the language of the page; a code without a word of our own is named by the browser", () => {
  const nodes = {
    us: author({ country: "US", countryNote: "生於德國", countryNoteEn: "born in Germany" }),
    note: author({ countryNote: "生於加拿大", countryNoteEn: "born in Canada" }),
    half: author({ country: "FR", countryNote: "只有中文的補充" }),
    rome: author({ country: "x-ancient-rome" }),
    pt: author({ country: "PT" }),
    odd: author({ country: "x-nowhere" }),
  };
  const zh = network(nodes, []),
    en = network(nodes, [], "en");
  const at = (p, id) => p.place(p.N.get(id));
  assert.equal(at(zh, "us"), "美國（生於德國）");
  assert.equal(at(en, "us"), "United States (born in Germany)");
  assert.equal(at(zh, "note"), "生於加拿大");
  assert.equal(at(en, "note"), "Born in Canada");
  assert.equal(at(en, "half"), "France");
  assert.equal(at(zh, "rome"), "古羅馬");
  assert.equal(at(en, "rome"), "Ancient Rome");
  assert.equal(at(en, "pt"), "Portugal");
  assert.equal(at(zh, "pt"), "葡萄牙");
  assert.equal(at(en, "odd"), "x-nowhere");
  assert.equal(zh.lg("grc"), "古希臘文");
  assert.equal(en.lg("grc"), "Ancient Greek");
  assert.equal(en.lg("fi"), "Finnish");
  assert.equal(zh.lg("fi"), "芬蘭文");
});
