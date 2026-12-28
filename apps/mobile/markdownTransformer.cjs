// ADR-326: a `.md` import is the file's text, as Vite's `?raw` in the web app. Everything else goes to Expo's transformer.
const { getDefaultConfig } = require('expo/metro-config');

const upstream = require(getDefaultConfig(__dirname).transformer.babelTransformerPath);

module.exports = {
  ...upstream,
  transform: (args) =>
    upstream.transform(
      args.filename.endsWith('.md')
        ? { ...args, src: `module.exports = ${JSON.stringify(args.src)};` }
        : args,
    ),
};
