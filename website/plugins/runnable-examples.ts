import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import type { Plugin } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));
const librarySource = path.resolve(root, "../../src") + path.sep;
const examplesTsconfig = path.resolve(root, "../src/content/docs/examples/tsconfig.json");

/**
 * Turns the `paths` of the examples tsconfig into Vite aliases, so the examples
 * run against the same library source they are typechecked against, without a build.
 */
function aliasesFromTsconfig(configPath: string) {
  const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);
  if (error) {
    throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
  }

  const paths: Record<string, string[]> = config.compilerOptions?.paths ?? {};
  return Object.entries(paths).map(([name, [target]]) => ({
    find: new RegExp(`^${name}$`),
    replacement: path.resolve(path.dirname(configPath), target),
  }));
}

/**
 * Wraps an example script as `export default async function run(console) { ... }`,
 * so the Run button can execute it any number of times and capture its output.
 * Imports are hoisted out of the function and must each fit on one line.
 */
function wrapExample(source: string, file: string): string {
  const imports: string[] = [];
  const body: string[] = [];

  for (const line of source.split("\n")) {
    if (/^import\s/.test(line)) {
      if (!line.trimEnd().endsWith(";")) {
        throw new Error(`${file}: imports in examples must fit on one line`);
      }
      imports.push(line);
    } else {
      body.push(line);
    }
  }

  return `${imports.join("\n")}\nexport default async function run(console) {\n${body.join("\n")}\n}\n`;
}

/**
 * Lets pages load `*.example.ts?run` as a runnable function, with `asn1js`
 * resolved to this repository's source instead of a published version.
 */
export default function runnableExamples(): Plugin {
  return {
    name: "runnable-examples",
    enforce: "pre",
    config() {
      return {
        resolve: { alias: aliasesFromTsconfig(examplesTsconfig) },
        // The library source lives outside the website root.
        server: { fs: { allow: [path.resolve(root, "../..")] } },
      };
    },
    transform(code, id) {
      const [file, query] = id.split("?");
      if (query === "run" && file.endsWith(".example.ts")) {
        return { code: wrapExample(code, file), map: null };
      }
      // Each type module registers itself in the shared type store when it runs.
      // The published build is one module, but the source is many, and
      // `"sideEffects": false` in the root package.json would let the bundler drop them.
      if (file.startsWith(librarySource)) {
        return { moduleSideEffects: true };
      }
      return null;
    },
  };
}
