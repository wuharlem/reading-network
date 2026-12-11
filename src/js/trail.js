/* ---------- going back (DESIGN.md section 26) ----------
   Every page the reader opens is one entry in the browser's history. On the entry being shown the page keeps
   (in history.state, under "rn") its place in the visit (n: 0 for the first page opened), how far down the reader
   had scrolled (y) and what a map was showing (map). Coming back to an entry, by the browser's own button or the
   page's "back" link, puts all three back. An entry with nothing written on it is a page opened just now.
   Where the browser will not let the page write on its history, none of this happens and the page works as before. */
const TRAIL = "rn";
let trailAt = -1 /* the place of the entry being shown */,
  trailHash = null /* the address the page last drew */,
  trailOk = true,
  trailT = 0;
try {
  history.scrollRestoration =
    "manual"; /* the page puts the reader back itself, once the page they left is drawn again */
} catch (e) {}
function trailRead() {
  try {
    const s = history.state && history.state[TRAIL];
    return s && Number.isInteger(s.n) && s.n >= 0 ? s : null;
  } catch (e) {
    return null;
  }
}
function trailWrite(o) {
  try {
    history.replaceState(Object.assign({}, history.state, { [TRAIL]: o }), "");
    return true;
  } catch (e) {
    return false;
  }
}
/* called as a page is about to be drawn: what was kept for this entry, or null for a page opened just now */
function trailEnter() {
  clearTimeout(trailT);
  trailT = 0;
  const again =
    trailHash === location.hash && trailAt >= 0; /* the same page drawn again, as when the language changes */
  trailHash = location.hash;
  const s = trailRead();
  if (s) {
    trailAt = s.n;
    return s;
  }
  if (!again) trailAt += 1;
  trailOk = trailWrite({ n: trailAt });
  return null;
}
/* keep something more on the entry being shown. Nothing is written while the address has moved on but its page
   is not drawn yet, so a late call cannot land on the wrong entry. */
function trailKeep(part) {
  if (!trailOk || trailAt < 0 || location.hash !== trailHash) return;
  const s = trailRead();
  if (s && s.n !== trailAt) return;
  trailWrite(Object.assign({ n: trailAt }, s, part));
}
const trailScroll = () => {
  trailT = 0;
  trailKeep({ y: Math.round(window.scrollY) });
};
window.addEventListener(
  "scroll",
  () => {
    clearTimeout(trailT);
    trailT = setTimeout(trailScroll, 120);
  },
  { passive: true },
);
/* a reader about to follow a link has stopped scrolling: write the place down before the address changes */
for (const ev of ["pointerdown", "keydown"])
  window.addEventListener(
    ev,
    () => {
      if (!trailT) return;
      clearTimeout(trailT);
      trailScroll();
    },
    true,
  );
/* two things the address alone does not tell the page. Following a link to the page already shown replaces its
   entry with a blank one: write its place on it again. And a jump between two entries of the same page changes no
   address, so nothing else would draw it. */
window.addEventListener("popstate", () => {
  if (location.hash !== trailHash) return;
  const s = trailRead();
  if (!s) trailKeep({});
  else if (s.n !== trailAt) render();
});
/* the "back" link beside "home", on every page that is not the first one of the visit */
function trailLink(main) {
  const home = main.querySelector(".head > .back");
  if (!home || !trailOk || trailAt < 1) return;
  const row = document.createElement("p");
  row.className = "backs";
  row.innerHTML = '<button type="button" class="back" id="go-back">' + t("goBack") + "</button>";
  home.replaceWith(row);
  row.appendChild(home);
}
$("main").addEventListener("click", (ev) => {
  if (ev.target.closest("#go-back")) history.back();
});
