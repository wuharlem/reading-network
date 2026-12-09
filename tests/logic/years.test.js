const { test } = require("node:test");
const assert = require("node:assert/strict");
const { network, author, book } = require("./load.js");

test("birth year: read from the first half of `years`, whatever its length or era", () => {
  const p = network({}, []);
  const cases = [
    ["1883–1924", 1883],
    ["1929–", 1929],
    ["約 1976–", 1976],
    ["354–430", 354],
    ["約50–約135", 50],
    ["約前384–前322", -384],
    ["約前551–前479", -551],
    ["前63–14", -63],
    ["4–65", 4],
    ["c. 384–322 BC", -384],
    ["63 BC – 14 AD", -63],
    ["c. 50 – c. 135 AD", 50],
    ["1883-1924", 1883],
    ["-384–-322", -384],
    ["–1961", null],
    ["前5世紀", null],
    ["5th century BC", null],
    ["1883年-1924年", 1883],
    ["50年-135年", 50],
    ["1883?-1924", 1883],
    ["-1961", null],
    ["?-1961", null],
    ["不詳-1961", null],
    ["不詳–1961", null],
    ["d. 1961", null],
    ["卒於1961", null],
    ["b. c. 1340–1400", 1340],
    ["December 384–322 BC", -384],
    ["c. -384–-322", -384],
    ["約 -384–-322", -384],
    ["-384--322", -384],
    ["\u2212384–\u2212322", -384],
    ["3 July 1883 – 3 June 1924", 1883],
    ["1883年7月3日–1924年6月3日", 1883],
    ["12345–", null],
    ["384–322 BCE", -384],
    ["", null],
    [undefined, null],
  ];
  for (const [years, born] of cases) assert.equal(p.birthYear(years), born, String(years));
});

test("place on the timeline: the earliest dated book, else thirty years after birth, else nowhere", () => {
  const p = network(
    {
      epictetus: author({ years: "約50–約135" }),
      aristotle: author({ years: "約前384–前322" }),
      kafka: author({ years: "1883–1924" }),
      late: author({ years: "–1961" }),
      augustus: author({ years: "前63–14" }),
      ovid: author({ years: "前30–14" }),
      blank: author(),
      undated: book(),
      trial: book({ year: 1925 }),
      castle: book({ year: 1926 }),
    },
    ["wrote epictetus undated", "wrote kafka castle", "wrote kafka trial"],
  );
  const at = (id) => p.yearOfAuthor(p.N.get(id));
  assert.equal(at("epictetus"), 80);
  assert.equal(at("aristotle"), -354);
  assert.equal(at("kafka"), 1925);
  assert.equal(at("late"), null);
  assert.equal(at("blank"), null);
  assert.equal(at("augustus"), -33);
  assert.equal(at("ovid"), 1, "there is no year 0");
});

test("a year before the common era is written out in the reader's language", () => {
  assert.equal(network({}, []).yearText(-354), "前354");
  assert.equal(network({}, [], "en").yearText(-354), "354 BC");
  assert.equal(network({}, []).yearText(80), "80");
});
