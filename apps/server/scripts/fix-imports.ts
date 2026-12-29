import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("dist");

async function processDirectory(dir: string) {
  const entries = await readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      await processDirectory(fullPath);
      continue;
    }

    if (!entry.name.endsWith(".js")) continue;

    let content = await readFile(fullPath, "utf8");

    content = content.replace(
      /((?:from\s*|import\s*)["'])(\.\.?\/[^"']+)(["'])/g,
      (match, before, specifier, after) => {
        if (/\.(js|mjs|cjs|json)$/.test(specifier)) {
          return match;
        }

        return `${before}${specifier}.js${after}`;
      },
    );

    await writeFile(fullPath, content);
  }
}

await processDirectory(root);
console.log("ESM imports fixed.");
