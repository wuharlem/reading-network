/* ---------- the page itself: which view an address shows, the language switch, loading the data ---------- */
const SB = document.querySelector(".search");
let first = true,
  dataVersion = "";
/* which code and which data this is: the released version of each, and the commit the page was built from */
function drawVersion() {
  const ext = (href, text) => '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(text) + "</a>";
  $("foot-version").innerHTML = [
    ext(REPO + "/releases/tag/v" + VERSION, t("code") + " v" + VERSION) +
      (COMMIT ? " (" + ext(REPO + "/commit/" + COMMIT, COMMIT.slice(0, 7)) + ")" : ""),
    dataVersion ? ext(DATA_REPO + "/releases/tag/v" + dataVersion, t("data") + " v" + dataVersion) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
function render() {
  const was = trailEnter();
  let id = hashId();
  if (id === "main") id = "";
  const n = N.get(id),
    main = $("main");
  document.documentElement.lang = L === "zh" ? "zh-Hant" : "en";
  $("skip").textContent = t("skip");
  $("brand").textContent = t("brand");
  $("q").placeholder = t("search");
  $("q").setAttribute("aria-label", t("searchLabel"));
  $("lang-btn").textContent = t("other");
  $("foot").textContent = t("foot");
  $("foot-links").innerHTML = [
    [REPO, t("code") + " (MIT)"],
    [DATA_REPO, t("data") + " (CC BY 4.0)"],
    [DATA_REPO && DATA_REPO + "/issues/new", t("report")],
  ]
    .filter((x) => x[0])
    .map((x) => '<a href="' + esc(x[0]) + '" target="_blank" rel="noopener">' + esc(x[1]) + "</a>")
    .join(" · ");
  drawVersion();
  $("lang-btn").parentNode.insertBefore(SB, $("lang-btn")); /* back to the header before the page is rebuilt */
  const shelf = SHELF.some((x) => x[0] === id);
  $("nav").innerHTML =
    (PRIVATE ? '<a href="#mine-reading"' + (shelf ? ' aria-current="page"' : "") + ">" + t("mine") + "</a>" : "") +
    '<a href="#map-lanes"' +
    (MAPS[id] ? ' aria-current="page"' : "") +
    ">" +
    t("maps") +
    '</a><a href="#path"' +
    (/^path(:|$)/.test(id) ? ' aria-current="page"' : "") +
    ">" +
    t("pathNav") +
    "</a>";
  main.innerHTML =
    !id || id === "top"
      ? home()
      : shelf
        ? shelfPage(id)
        : MAPS[id]
          ? mapPage(MAPS[id])
          : /^path(:|$)/.test(id)
            ? pathPage(id.slice(5))
            : !n
              ? '<div class="head"><a class="back" href="#top">' +
                t("home") +
                "</a><h1>" +
                t("notFound") +
                "</h1></div>"
              : n.type === "author"
                ? authorPage(n)
                : n.type === "book"
                  ? bookPage(n)
                  : n.type === "theme"
                    ? themePage(n)
                    : n.type === "motif"
                      ? motifPage(n)
                      : home();
  const slot = $("hero-search");
  if (slot) slot.replaceWith(SB);
  if (MAPS[id]) {
    if (was && was.map) mapBack(was.map);
    drawMap(MAPS[id]);
  }
  trailLink(main);
  if (n && (n.type === "author" || n.type === "book")) {
    const hd = main.querySelector(".head");
    if (hd)
      hd.insertAdjacentHTML(
        "beforeend",
        '<p class="fromhere"><a href="#path:' + encodeURIComponent(n.id) + '%3E">' + t("pathFromHere") + "</a></p>",
      );
  }
  /* a page opened just now starts at its top; one come back to is put where the reader left it; one drawn again in place stays put */
  if (was && !trailSame) window.scrollTo(0, was.y || 0);
  else if (!was && !first) window.scrollTo(0, 0);
  if (!first) main.focus({ preventScroll: true });
  first = false;
  /* each page gets its own tab title, so tabs, history and bookmarks can be told apart */
  const h1 = main.querySelector("h1");
  document.title =
    (id && id !== "top" && h1 ? h1.textContent.trim() + " · " : "") + (L === "zh" ? "閱讀網絡" : "Reading Network");
}
window.addEventListener("hashchange", render);
$("lang-btn").addEventListener("click", () => {
  L = L === "zh" ? "en" : "zh";
  try {
    localStorage.setItem(LANG_KEY, L);
  } catch (e) {}
  first = true;
  render();
});

fetch(DATA_URL, { cache: "no-cache" })
  .then((r) => {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  })
  .then((j) => {
    /* a data file that does not say its format is format 1; one newer than this page knows is not guessed at,
       and neither is one whose format is not a whole number */
    const format = j.format === undefined ? 1 : j.format;
    if (!Number.isInteger(format) || format < 1) throw new Error("format");
    if (format > DATA_FORMAT) throw new Error("newer");
    dataVersion = /^\d+\.\d+\.\d+$/.test(j.version) ? j.version : "";
    takeData(j);
    render();
    bootState();
  })
  .catch((err) => {
    $("boot").textContent = t(err && err.message === "newer" ? "dataNewer" : "loadFail");
    drawVersion(); /* a reader reporting this needs to say which page they have */
  });
