import { loadAssets, useAssetStore } from "@/lib/assets";

const mb = (bytes: number) => Math.round(bytes / 1e6);

export function AssetProgress() {
  const { status, loaded, total } = useAssetStore();
  if (status === "ready") return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 bg-black/90 px-4 py-2 text-center text-sm text-white">
      {status === "error" ? (
        <>
          Asset download failed.{" "}
          <button type="button" className="underline" onClick={() => void loadAssets()}>
            Retry
          </button>{" "}
          <button type="button" className="underline" onClick={() => useAssetStore.setState({ status: "ready" })}>
            Continue without saving
          </button>
        </>
      ) : (
        <>
          Downloading assets {mb(loaded)}/{mb(total)} MB
          <progress className="ml-3" value={loaded} max={total || 1} />
        </>
      )}
    </div>
  );
}
