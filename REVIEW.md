# Review guidance for this repository

What a reviewer of a pull request here should look for, beyond ordinary bugs. Claude Code Review reads this file; people can use it as a checklist.

## Always flag

- **Personal data.** Reading status, ratings, notes, ISBNs of someone's own copies, private `data.json` files, names or e-mail addresses of the people behind a dataset. Only the public layer described in `data/format.json` and `docs/DATA.md` belongs in this repository, including in tests, samples and screenshots.
- **Text put into the page without `esc()`.** Pages are built as HTML strings. Anything that comes from the data or from what a reader typed must pass through `esc()` before it reaches `innerHTML`. Links must be `http(s)`.
- **A change to code without a change to tests.** New behaviour needs a test; a bug fix needs a test that failed before the fix. Tests must not be skipped, deleted or loosened to make a check pass.
- **Interface words in one language only.** `src/js/i18n.js` and `i18n-personal.js` hold every word twice, Chinese and English, in the same order.
- **Personal-layer code or words in the public page.** The public build takes `personal-stub.js` instead of `personal.js` and `i18n-personal.js`; anything only the personal layer needs belongs in those two files or behind `PRIVATE`.
- **A change to the data format in only one place.** `data/format.json` is the description programs read. `docs/DATA.md`, the page's English tables for `how` and `aspect`, and the data repository's validator must follow it.
- **A new file under `src/js` or `src/css` that `src/build.py` does not list.**

## Worth a note, not a blocker

- Colours, type sizes or spacing that are not in `docs/DESIGN.md`.
- A visible change with no line added to `docs/DESIGN.md` about why.
- Keyboard and screen-reader behaviour of a new control (the maps have a list beside them for this reason).

## Skip

- Formatting: Prettier decides it and CI checks it.
- Files under `data/sample/`, `docs/img/`, `src/static/` and `package-lock.json`, unless the change is about them.
