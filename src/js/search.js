/* ---------- search ---------- */
/* a search box with a list under it, used by the header and by the maps. q is the input, list its <ul>, prefix names the options.
   opts.items(v) returns the matches for the typed text (lower case) as [{id, k (kind label), name, o (second line)}], best first;
   opts.pick(id) is called with the chosen one; opts.none(text) is the line shown when nothing matches, as plain text: it is escaped here, like everything else in the list. */
function combobox(q, list, prefix, opts) {
  let hits = [],
    hi = 0;
  const shut = () => {
    list.hidden = true;
    q.setAttribute("aria-expanded", "false");
  };
  const draw = () => {
    const v = norm(q.value);
    if (!v) {
      shut();
      hits = [];
      return;
    }
    hits = opts.items(v).slice(0, 10);
    hi = Math.min(hi, Math.max(hits.length - 1, 0));
    list.innerHTML = hits.length
      ? hits
          .map(
            (h, i) =>
              '<li role="option" id="' +
              prefix +
              i +
              '" data-id="' +
              esc(h.id) +
              '" aria-selected="' +
              (i === hi) +
              '"><span class="k">' +
              esc(h.k) +
              "</span><span>" +
              esc(h.name) +
              "</span>" +
              (h.o ? '<span class="o">' + esc(h.o) + "</span>" : "") +
              "</li>",
          )
          .join("")
      : '<li class="none" role="option" aria-disabled="true">' + esc(opts.none(q.value.trim())) + "</li>";
    list.hidden = false;
    q.setAttribute("aria-expanded", "true");
    q.setAttribute("aria-activedescendant", hits.length ? prefix + hi : "");
  };
  const go = (id) => {
    q.value = "";
    draw();
    q.blur();
    opts.pick(id);
  };
  q.oninput = () => {
    hi = 0;
    draw();
  };
  q.onfocus = draw;
  q.onkeydown = (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      if (hits.length) {
        hi = (hi + (ev.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length;
        draw();
      }
    } else if (ev.key === "Enter") {
      /* Enter that confirms a word in an input method (Chinese, Japanese...) belongs to the input method, not to the list */
      if (ev.isComposing || ev.keyCode === 229) return;
      ev.preventDefault();
      if (hits[hi]) go(hits[hi].id);
    } else if (ev.key === "Escape") {
      q.value = "";
      draw();
    }
  };
  list.onmousedown = (ev) => ev.preventDefault();
  list.onclick = (ev) => {
    const li = ev.target.closest("li[data-id]");
    if (li) go(li.dataset.id);
  };
  q.onblur = () => setTimeout(shut, 120);
}
const SRANK = { author: 0, book: 1, theme: 2, motif: 3 };
combobox($("q"), $("q-list"), "q-o", {
  items: (q) => {
    const sc = (n) => {
      const a = norm(n.label),
        o = norm(n.original),
        k = norm(n.question) + " " + norm(n.questionEn);
      return a === q || o === q
        ? 0
        : a.startsWith(q) || o.startsWith(q)
          ? 1
          : a.includes(q) || o.includes(q)
            ? 2
            : k.includes(q)
              ? 3
              : 9;
    };
    return [...N.values()]
      .filter((n) => n.type in SRANK)
      .map((n) => [sc(n), n])
      .filter((x) => x[0] < 9)
      .sort((x, y) => x[0] - y[0] || SRANK[x[1].type] - SRANK[y[1].type])
      .slice(0, 10)
      .map((x) => ({ id: x[1].id, k: t(x[1].type), name: name(x[1]), o: alt(x[1]) }));
  },
  pick: (id) => {
    location.hash = id;
  },
  none: (v) => t("none") + (L === "zh" ? "「" + v + "」" : ' "' + v + '"'),
});
