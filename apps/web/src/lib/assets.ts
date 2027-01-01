import { create } from "zustand";

const CACHE_NAME = "buckshot-assets-v1";
const PARALLEL = 4;

interface Asset {
  url: string;
  size: number;
  hash: string;
}

interface AssetState {
  status: "loading" | "ready" | "error";
  loaded: number;
  total: number;
}

export const useAssetStore = create<AssetState>(() => ({ status: "loading", loaded: 0, total: 0 }));

async function download(cache: Cache, asset: Asset): Promise<void> {
  const key = `${asset.url}?v=${asset.hash}`;
  if (await cache.match(key)) return;
  const response = await fetch(asset.url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${asset.url}: HTTP ${response.status}`);
  const body = await response.arrayBuffer();
  // Never store an HTML fallback or a truncated file as a model.
  const isGlb = new TextDecoder().decode(body.slice(0, 4)) === "glTF";
  if (body.byteLength !== asset.size || (asset.url.endsWith(".glb") && !isGlb)) {
    throw new Error(`${asset.url}: unexpected content`);
  }
  await cache.delete(asset.url, { ignoreSearch: true });
  await cache.put(key, new Response(body, { headers: response.headers }));
}

export async function loadAssets(): Promise<void> {
  // Dev server or plain http on LAN: no cache available, load normally.
  if (!import.meta.env.PROD || !("caches" in window)) {
    useAssetStore.setState({ status: "ready" });
    return;
  }
  useAssetStore.setState({ status: "loading", loaded: 0 });
  try {
    await navigator.storage?.persist?.();
    const manifest = (await (await fetch("/asset-manifest.json", { cache: "no-store" })).json()) as Asset[];
    useAssetStore.setState({ total: manifest.reduce((sum, a) => sum + a.size, 0) });
    const cache = await caches.open(CACHE_NAME);
    const queue = [...manifest];
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let asset = queue.shift(); asset; asset = queue.shift()) {
          await download(cache, asset);
          const { size } = asset;
          useAssetStore.setState((s) => ({ loaded: s.loaded + size }));
        }
      }),
    );
    const wanted = new Set(manifest.map((a) => new URL(a.url, location.origin).pathname));
    for (const request of await cache.keys()) {
      if (!wanted.has(new URL(request.url).pathname)) await cache.delete(request);
    }
    useAssetStore.setState({ status: "ready" });
  } catch (error) {
    console.error("[assets]", error);
    useAssetStore.setState({ status: "error" });
  }
}
