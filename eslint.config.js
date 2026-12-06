// The page's script is many files joined into one function by src/build.py, so the files share names
// that only exist once they are joined. scripts/lint.js therefore checks the joined script of each mode, not the files.
const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...globals.browser },
    },
    rules: {
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-unused-vars": ["error", { caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  /* the logic tests are ordinary Node files */
  {
    files: ["tests/logic/*.js"],
    languageOptions: { sourceType: "commonjs", globals: { ...globals.node } },
  },
];
