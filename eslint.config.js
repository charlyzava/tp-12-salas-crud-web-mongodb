const js = require("@eslint/js");
module.exports = [
  {
    // Referencias de clase no montadas: se conservan para consulta, pero no
    // forman parte del código activo que valida `npm run check`.
    ignores: [
      "src/controladores/reservas_clase.js",
      "src/middleware/errores1.js",
    ],
  },
  {
    files: ["src/**/*.js"],
    ...js.configs.recommended,
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        __dirname: "readonly",
        console: "readonly",
        module: "readonly",
        process: "readonly",
        require: "readonly",
      },
    },
  },
];
