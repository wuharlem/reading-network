// Checks the page's script the way the browser gets it: builds both modes, takes the script out of each page and runs ESLint on it.
// usage: node scripts/lint.js
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { ESLint } = require("eslint");

const root = path.join(__dirname, "..");

(async () => {
  const eslint = new ESLint({ cwd: root });
  let problems = 0;
  for (const mode of ["public", "personal"]) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "rn-lint-"));
    execFileSync("python3", ["-I", path.join(root, "src", "build.py"), out, mode]);
    const page = fs.readFileSync(path.join(out, "index.html"), "utf8");
    fs.rmSync(out, { recursive: true, force: true });
    const script = page.slice(page.lastIndexOf("<script>") + 8, page.lastIndexOf("</script>"));
    // each file starts with a "===== name =====" line, which is how a line of the joined script is traced back to its file
    const lines = script.split("\n");
    const where = (n) => {
      for (let i = n - 1; i >= 0; i--) {
        const m = /^\/\* ===== (\S+) ===== \*\/$/.exec(lines[i]);
        if (m) return `src/js/${m[1]}:${n - 1 - i}`;
      }
      return `script:${n}`;
    };
    const [result] = await eslint.lintText(script, { filePath: path.join(root, `${mode}.bundle.js`) });
    for (const m of result.messages) {
      problems++;
      console.log(`${mode}  ${where(m.line)}  ${m.message}  (${m.ruleId})`);
    }
  }
  console.log(problems ? `${problems} problems` : "lint ok");
  process.exit(problems ? 1 : 0);
})();
