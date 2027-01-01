import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const ASSET = /["'`(](\/[^"'`)\n]+\.(?:glb|png|jpg|ogg|wav|mp3|ttf|otf))/g;

/** Emits asset-manifest.json listing only the assets the game source references. */
export function assetManifest(): Plugin {
  const root = import.meta.dirname;
  return {
    name: "asset-manifest",
    apply: "build",
    generateBundle() {
      const used = new Set<string>();
      for (const file of readdirSync(path.join(root, "src"), { recursive: true, encoding: "utf8" })) {
        if (!/\.(tsx?|css)$/.test(file) || /Preview|TestModel/.test(file)) continue;
        const source = readFileSync(path.join(root, "src", file), "utf8");
        for (const match of source.matchAll(ASSET)) used.add(match[1]!);
      }
      const assets = [...used].sort().map((url) => {
        const data = readFileSync(path.join(root, "public", url));
        if (data.subarray(0, 40).toString().startsWith("version https://git-lfs")) {
          this.error(`${url} is a Git LFS pointer, not the file. Run: git lfs pull`);
        }
        const hash = createHash("sha1").update(data).digest("hex").slice(0, 12);
        return { url: encodeURI(url), size: data.length, hash };
      });
      this.emitFile({ type: "asset", fileName: "asset-manifest.json", source: JSON.stringify(assets) });
    },
  };
}
