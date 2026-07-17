module.exports = {
  env: {
    commonjs: true,
    jest: true,
    node: true,
    es2021: true,
  },
  extends: "eslint:recommended",
  overrides: [
    {
      env: {
        browser: true,
      },
      files: ["public/**/*.js"],
    },
    {
      env: {
        node: true,
      },
      files: [".eslintrc.{js,cjs}"],
      parserOptions: {
        sourceType: "script",
      },
    },
  ],
  parserOptions: {
    ecmaVersion: "latest",
  },
  rules: {
    indent: "off", // Turns off indent enforcement
    "linebreak-style": "off", // Turns off linebreak enforcement
    quotes: "off", // Turns off quote enforcement
    semi: "off", // Turns off semicolon enforcement
  },
};
