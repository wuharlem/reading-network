/* ---------- going back (DESIGN.md section 26) ----------
   Every page the reader opens is one entry in the browser's history. On the entry being shown the page keeps
   (in history.state, under "rn") its place in the visit (n: 0 for the first page opened), how far down the reader
   had scrolled (y) and what a map was showing (map). Coming back to an entry, by the browser's own button or the
   page's "back" link, puts all three back. An entry with nothing written on it is a page opened just now.
   Where the browser will not let the page write on its history, none of this happens and the page works as before. */
const TRAIL = "rn";
let trailAt = -1 /* the place of the entry being shown */,
  trailHash = null /* the address the page last drew */,
  trailMem = null /* what is written on the entry being shown, kept here in case the browser blanks the entry */,
  trailSame = false /* the page is drawing again the entry it already shows: nothing has to be put back */,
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
/* called as a page is about to be drawn: what was kept for this entry, or null for a page opened just now.
   The page is also drawn again in place (the language changes, a reading status is saved); trailSame says so. */
function trailEnter() {
  const here = trailHash === location.hash && trailAt >= 0;
  if (here) trailFlush(); /* still the same page: a place not yet written down is written now */
  clearTimeout(trailT);
  trailT = 0;
  trailHash = location.hash;
  const s = trailRead();
  trailSame = here && (!s || s.n === trailAt);
  if (s) {
    trailAt = s.n;
    trailMem = Object.assign({}, s);
    return s;
  }
  if (trailSame) {
    trailWrite(trailMem);
    return trailMem;
  }
  trailAt += 1;
  trailMem = { n: trailAt };
  /* the very first write shows whether this browser allows it at all; a later refusal (some browsers allow only
     so many writes in a while) costs that one entry its place and nothing more */
  if (!trailWrite(trailMem) && trailAt === 0) {
    trailOk = false;
    try {
      history.scrollRestoration = "auto";
    } catch (e) {}
  }
  return null;
}
/* keep something more on the entry being shown. Nothing is written while the address has moved on but its page
   is not drawn yet, so a late call cannot land on the wrong entry. */
function trailKeep(part) {
  if (!trailOk || trailAt < 0 || location.hash !== trailHash) return;
  const s = trailRead();
  if (s && s.n !== trailAt) return;
  trailWrite(Object.assign(trailMem, part));
}
const trailScroll = () => {
  trailT = 0;
  trailKeep({ y: Math.round(window.scrollY) });
};
/* write the place down now if it is not the one already written */
function trailFlush() {
  clearTimeout(trailT);
  trailT = 0;
  if (trailMem && Math.round(window.scrollY) !== (trailMem.y || 0)) trailScroll();
}
window.addEventListener(
  "scroll",
  () => {
    clearTimeout(trailT);
    trailT = setTimeout(trailScroll, 150);
  },
  { passive: true },
);
/* the place is written down as soon as scrolling ends where the browser says when that is, and in any case before
   the reader follows a link, so the address never changes with a place still waiting to be written */
for (const ev of ["scrollend", "pointerdown", "keydown"]) window.addEventListener(ev, trailFlush, true);
/* two things the address alone does not tell the page. Following a link to the page already shown replaces its
   entry with a blank one: write on it again what the old one held. And a jump between two entries of the same page
   changes no address, so nothing else would draw it. */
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
