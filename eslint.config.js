import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["**/node_modules/", "releases/", "propuesta*"] },
  js.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    rules: {
      eqeqeq: "error",
      "no-var": "error",
      "prefer-const": "error",
      // Reading an optional file that does not exist is not an error.
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
];
