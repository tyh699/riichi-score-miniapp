import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "web");
const modules = [
  {
    id: "./tiles",
    file: path.join(rootDir, "utils", "riichi-engine", "tiles.js")
  },
  {
    id: "./index",
    file: path.join(rootDir, "utils", "riichi-engine", "index.js")
  }
];

function escapeSource(source) {
  return source.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
}

const definitions = modules.map(({ id, file }) => {
  const source = fs.readFileSync(file, "utf8");
  return `  "${id}": function(module, exports, require) {\n${source}\n  }`;
}).join(",\n");

const bundle = `;(function(global) {
  const moduleCache = {};
  const moduleDefinitions = {
${definitions}
  };

  function requireModule(id) {
    if (moduleCache[id]) {
      return moduleCache[id].exports;
    }
    const definition = moduleDefinitions[id];
    if (!definition) {
      throw new Error("Unknown module: " + id);
    }
    const module = { exports: {} };
    moduleCache[id] = module;
    definition(module, module.exports, requireModule);
    return module.exports;
  }

  global.RiichiEngine = requireModule("./index");
})(window);
`;

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "engine.bundle.js"), bundle, "utf8");
