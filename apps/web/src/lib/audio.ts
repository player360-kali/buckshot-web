const MAX_POOL_SIZE = 4;
const audioPool = new Map<string, HTMLAudioElement[]>();

function getPool(url: string): HTMLAudioElement[] {
  const pool = audioPool.get(url);
  if (pool) return pool;
  const created: HTMLAudioElement[] = [];
  audioPool.set(url, created);
  return created;
}

export function preloadAudio(urls: string[]): void {
  if (typeof Audio === "undefined") return;
  for (const url of urls) {
    const pool = getPool(url);
    if (pool.length > 0) continue;
    const audio = new Audio(url);
    audio.preload = "auto";
    audio.load();
    pool.push(audio);
  }
}

export function playSound(url: string, volume = 1): void {
  if (typeof Audio === "undefined") return;
  const pool = getPool(url);
  let audio = pool.find((candidate) => candidate.paused || candidate.ended);
  if (!audio && pool.length < MAX_POOL_SIZE) {
    audio = new Audio(url);
    audio.preload = "auto";
    pool.push(audio);
  }
  if (!audio) audio = pool[0];
  if (!audio) return;

  audio.pause();
  audio.currentTime = 0;
  audio.volume = Math.max(0, Math.min(1, volume));
  void audio.play().catch(() => undefined);
}
