export interface Keyframe {
  t: number;
  v: number;
}
export type Track = readonly Keyframe[];

export function sampleTrack(track: Track, t: number): number {
  if (t <= track[0]!.t) return track[0]!.v;
  const last = track[track.length - 1]!;
  if (t >= last.t) return last.v;
  for (let i = 0; i < track.length - 1; i++) {
    const a = track[i]!;
    const b = track[i + 1]!;
    if (t <= b.t) {
      const p = (t - a.t) / (b.t - a.t);
      return a.v + (b.v - a.v) * p;
    }
  }
  return last.v;
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function sampleTrackEased(track: Track, t: number): number {
  if (t <= track[0]!.t) return track[0]!.v;
  const last = track[track.length - 1]!;
  if (t >= last.t) return last.v;
  for (let i = 0; i < track.length - 1; i++) {
    const a = track[i]!;
    const b = track[i + 1]!;
    if (t <= b.t) {
      const p = easeOutCubic((t - a.t) / (b.t - a.t));
      return a.v + (b.v - a.v) * p;
    }
  }
  return last.v;
}
