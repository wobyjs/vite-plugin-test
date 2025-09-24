"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  default: () => index_default,
  testPlugin: () => testPlugin
});
module.exports = __toCommonJS(index_exports);

// src/plugin.ts
var import_glob = require("glob");
var import_chalk = __toESM(require("chalk"));
var html = `
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <title>chk Example Test Runner</title>
    <!-- <link href="./dist/index.css" rel="stylesheet"> -->
    <link href="./node_modules/chk/dist/index.css" rel="stylesheet">
</head>

<body>
    <h1 class="text-[2em] pl-4">test.html (configured patterns or ./*.test.(ts|tsx))</h1>
    <div id="test-container"></div>
    <!-- Enabled for debugging -->
    <!-- <script type="module" src="./src/test.tsx"></script> -->
    <script type="module">
        import { runTests, renderTestComponents } from './node_modules/chk'
        import * as tests from '../index.test'
        renderTestComponents(tests)
        runTests()
    </script>

    {combine}
</body>

</html>
`;
function testPlugin(options = {}) {
  const { testHtmlPath = "./test.html" } = options;
  let includePatterns = [];
  let excludePatterns = [];
  let htmlIncludePatterns = [];
  let htmlExcludePatterns = [];
  try {
    const fs = require("fs");
    const path = require("path");
    const commentJson = require("comment-json");
    const chkConfigPath = path.join(process.cwd(), "chk.json");
    if (fs.existsSync(chkConfigPath)) {
      const chkConfigContent = fs.readFileSync(chkConfigPath, "utf-8");
      const chkConfig = commentJson.parse(chkConfigContent);
      includePatterns = Array.isArray(chkConfig.include) ? chkConfig.include : [];
      excludePatterns = Array.isArray(chkConfig.exclude) ? chkConfig.exclude : [];
      htmlIncludePatterns = Array.isArray(chkConfig.htmlInclude) ? chkConfig.htmlInclude : [];
      htmlExcludePatterns = Array.isArray(chkConfig.htmlExclude) ? chkConfig.htmlExclude : [];
    } else {
      console.log(import_chalk.default.yellow("No chk.json configuration found. Using default patterns. ./**/*.test.{ts,tsx}, ./**/*.spec.*"));
    }
  } catch (error) {
    console.warn("Error reading chk.json configuration:", error);
  }
  if (options.include && options.include.length > 0) {
    includePatterns = options.include;
  } else if (includePatterns.length === 0) {
    includePatterns = ["./**/*.test.{ts,tsx}", "./**/*.spec.{ts,tsx}"];
  }
  if (options.exclude && options.exclude.length > 0) {
    excludePatterns = options.exclude;
  }
  if (options.htmlInclude && options.htmlInclude.length > 0) {
    htmlIncludePatterns = options.htmlInclude;
  } else if (htmlIncludePatterns.length === 0) {
    htmlIncludePatterns = ["./**/*.test.{htm,html}", "./**/*.spec.{htm,html}"];
  }
  if (options.htmlExclude && options.htmlExclude.length > 0) {
    htmlExcludePatterns = options.htmlExclude;
  }
  let testFiles = [];
  for (const pattern of includePatterns) {
    const files = import_glob.glob.sync(pattern, {
      cwd: process.cwd(),
      ignore: excludePatterns.length > 0 ? excludePatterns : void 0
    }).map((file) => file.replace(/\\/g, "/"));
    testFiles = [...testFiles, ...files];
  }
  testFiles = [...new Set(testFiles)];
  testFiles = testFiles.filter((file) => !file.endsWith("index.test.ts"));
  console.log("Test files found:", testFiles);
  return {
    name: "woby-test",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url === "/test" || req.url === "/test/" || req.url === "/test?") {
          try {
            const fs = (await import("fs")).default;
            const path = (await import("path")).default;
            const testHtmlPathResolved = path.join(server.config.root, testHtmlPath);
            if (fs.existsSync(testHtmlPathResolved))
              console.log(import_chalk.default.yellow(`testHtmlPath: ${testHtmlPathResolved}`));
            else
              console.log(import_chalk.default.yellow(`${testHtmlPathResolved} not found, use template.`));
            let testHtmlContent = fs.existsSync(testHtmlPathResolved) ? fs.readFileSync(testHtmlPathResolved, "utf-8") : html;
            if (testHtmlContent.includes("{combine}")) {
              let htmlFiles = [];
              for (const pattern of htmlIncludePatterns) {
                const files = import_glob.glob.sync(pattern, {
                  cwd: server.config.root,
                  ignore: htmlExcludePatterns.length > 0 ? htmlExcludePatterns : void 0
                }).map((file) => file.replace(/\\/g, "/"));
                htmlFiles = [...htmlFiles, ...files];
              }
              htmlFiles = [...new Set(htmlFiles)];
              let combinedContent = "";
              for (const file of htmlFiles) {
                const filePath = path.join(server.config.root, file);
                if (fs.existsSync(filePath)) {
                  const fileContent = fs.readFileSync(filePath, "utf-8");
                  const bodyMatch = fileContent.match(/<body[^>]*>([\s\S]*)<\/body>/i);
                  const content = bodyMatch && bodyMatch[1] ? bodyMatch[1].trim() : fileContent.trim();
                  const componentName = file.replace(/.*[\/\\]/, "").replace(/\.(html|htm)$/, "");
                  combinedContent += `
    <h3 class="text-[1.1em] pl-4 mt-4 font-bold text-white bg-black">HTML file: ${file}</h3>
`;
                  combinedContent += `    <div class="component-test-container pl-4">
`;
                  combinedContent += `        ${content}
`;
                  combinedContent += `    </div>
`;
                }
              }
              testHtmlContent = testHtmlContent.replace("{combine}", combinedContent);
              res.setHeader("Content-Type", "text/html");
              res.end(testHtmlContent);
              return;
            }
          } catch (error) {
            console.error("Error processing test.html:", error);
          }
        }
        if (req.url === "/" || req.url === "") {
          req.url = "/index.html";
        }
        next();
      });
    },
    config() {
      try {
        const fs = require("fs");
        const path = require("path");
        const commentJson = require("comment-json");
        const callerDir = process.cwd();
        const indexPath = path.join(callerDir, "index.test.ts");
        const exportStatements = testFiles.map((file) => {
          const normalizedPath = file.replace(/\.(ts|tsx|js|jsx)$/, "");
          const finalPath = normalizedPath.startsWith("./") ? normalizedPath : `./${normalizedPath}`;
          return `export * as '${finalPath}' from '${finalPath}'`;
        }).join("\n");
        const header = "// Auto-generated by vite-plugin-test, do not edit manually\n\n";
        const content = header + exportStatements;
        fs.writeFileSync(indexPath, content, "utf-8");
        console.log(`Generated ${indexPath} with ${testFiles.length} export statements`);
        const tsconfigPath = path.join(callerDir, "tsconfig.json");
        if (fs.existsSync(tsconfigPath)) {
          try {
            const tsconfigContent = fs.readFileSync(tsconfigPath, "utf-8");
            const tsconfig = commentJson.parse(tsconfigContent);
            if (!tsconfig.include) {
              tsconfig.include = [];
            }
            if (!tsconfig.include.includes("index.test.ts")) {
              tsconfig.include.push("index.test.ts");
              const updatedTsconfig = commentJson.stringify(tsconfig, null, 2);
              fs.writeFileSync(tsconfigPath, updatedTsconfig, "utf-8");
              console.log("Added index.test.ts to tsconfig.json include array");
            }
          } catch (error) {
            console.error("Error updating tsconfig.json:", error);
          }
        }
      } catch (error) {
        console.error("Error writing index.test.ts:", error);
      }
      return {
        define: {}
      };
    }
  };
}

// src/index.ts
var index_default = testPlugin;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  testPlugin
});
//# sourceMappingURL=index.js.map