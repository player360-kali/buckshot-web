// Keyframes from Godot move up animation (json export)
export const SHELL_DURATION = 1.8;
export const CHAIN_SPACING = 1 / 2.22;
export const SEGMENT_COUNT = 10; // 0=first, 1..8=middle, 9=last

export function sampleNum(
  times: readonly number[],
  vals: readonly number[],
  t: number,
): number {
  if (t <= times[0]!) return vals[0]!;
  const last = times.length - 1;
  if (t >= times[last]!) return vals[last]!;
  for (let i = 0; i < last; i++) {
    const a = times[i]!;
    const b = times[i + 1]!;
    if (t <= b) {
      const p = (t - a) / (b - a);
      return vals[i]! + (vals[i + 1]! - vals[i]!) * p;
    }
  }
  return vals[last]!;
}

/** Sample a track that has an implicit zero pose before its first key. */
export function sampleNumFromZero(
  times: readonly number[],
  vals: readonly number[],
  t: number,
): number {
  if (t < times[0]!) return 0;
  return sampleNum(times, vals, t);
}

export const LIDS_T = [0, 0.05, 0.3] as const;
export const LIDS_Z = [0, -0.109572, 1.5708] as const;

export const SEC1_T = [0, 0.3, 0.55] as const;
export const SEC1_Y = [-2.92475, -2.92475, -0.035] as const;
export const SEC2_T = [0, 0.3, 0.55] as const;
export const SEC2_Y = [-2.46276, -2.46276, 0] as const;

export const BRIDGE_ROT_T = [0.42, 0.84, 0.87] as const;
export const BRIDGE_ROT_Z = [0.0034, 2.4714, Math.PI] as const;
export const BRIDGE_POS_T = [0.65, 0.87] as const;
export const BRIDGE_POS_Y = [0.608975, 0.489293] as const;

export const SUPPORT_T = [0.55, 0.62] as const;
export const SUPPORT_X = [-0.176811, -0.05] as const;

export const PLATE_T = [0.55, 0.63] as const;
export const PLATE1_Z = [-0.302351, -0.48] as const;
export const PLATE2_Z = [0.315388, 0.48] as const;

export const MAIN_T = [1.25, 1.78] as const;
export const MAIN_X = [-0.099944, -3.864] as const;
export const MAIN_Y = 0.585;
export const POLES_T = [0.94, 1.15] as const;
export const POLES_X = [0.9634, -0.04] as const;

export const SEG0_T = [
  0.3, 0.44, 0.47, 0.49, 0.53, 0.54, 0.55, 0.94, 1.01, 1.04, 1.15, 1.25, 1.26,
  1.27, 1.28, 1.29, 1.3, 1.31, 1.32, 1.33, 1.34, 1.35, 1.36, 1.43, 1.51, 1.57,
  1.6, 1.63, 1.66, 1.68, 1.71, 1.75, 1.78,
] as const;

export const SEG0_RAW_X = [
  0, 0, 0, 0, 0, 0, 0, 0, -0.184967, -0.264238, -0.710148, -0.710148, -0.718422,
  -0.727819, -0.733406, -0.766711, -0.806202, -0.836009, -0.882569, -0.932359,
  -0.985765, -1.0563, -1.12937, -1.72906, -2.5361, -3.16815, -3.45997, -3.72923,
  -3.97711, -4.11109, -4.28578, -4.42546, -4.51355,
] as const;

export const SEG0_RAW_Y = [
  -3.71402, -1.85104, -1.4371, -1.21947, -0.920849, -0.87196, -0.854364,
  -0.854364, -0.734335, -0.638075, -0.574534, -0.574534, -0.574534, -0.574534,
  -0.574534, -0.574534, -0.574534, -0.574534, -0.574534, -0.574534, -0.574534,
  -0.574534, -0.574534, -0.574534, -0.574534, -0.574534, -0.574534, -0.574534,
  -0.574534, -0.574534, -0.574534, -0.574534, -0.574534,
] as const;

// Anchor: Godot open → our manual open (-2, 0.1)
export const SEG0_OPEN_RAW_X = -4.51355;
export const SEG0_OPEN_RAW_Y = -0.574534;
export const SEG0_OPEN_X = -2.2;
export const SEG0_OPEN_Y = 0.1;

// Godot's X Euler key in YXZ order (0 → π/2, 0.94–1.15s).
// Relative to the converted closed pose this is a local +Y hinge.
export const SEG0_ROT_T = [0.94, 1.01, 1.02, 1.04, 1.15] as const;

export const SEG0_ROT_X = [
  0,
  0.770328,
  0.891543,
  1.10654,
  Math.PI / 2,
] as const;

export interface FloatTrack {
  times: number[];
  vals: number[];
}

// Staggered Y whip for middle wagons (Godot nested segments 1..8)
export const MIDDLE_ROT: FloatTrack[] = [
  {
    times: [0.94, 1, 1.02, 1.04, 1.15, 1.28, 1.33, 1.36, 1.39],
    vals: [
      0, -0.827286, -1.11177, -1.2906, -0.820305, -0.820305, -0.524384,
      -0.233542, 0,
    ],
  },
  {
    times: [1.04, 1.05, 1.06, 1.15, 1.28, 1.33, 1.39, 1.43],
    vals: [
      0, -0.214676, -0.485202, -0.780162, -0.780162, -1.02474, -0.570723, 0,
    ],
  },
  {
    times: [1.33, 1.35, 1.36, 1.39, 1.42, 1.43, 1.44, 1.45, 1.48],
    vals: [
      0, -0.323218, -0.47438, -0.954695, -0.846485, -0.836013, -0.537561,
      -0.307178, 0,
    ],
  },
  {
    times: [1.39, 1.41, 1.42, 1.43, 1.45, 1.46, 1.47, 1.48, 1.5, 1.51, 1.52],
    vals: [
      0, -0.397935, -0.567232, -0.724312, -1.01229, -0.977384, -0.837758,
      -0.640536, -0.235619, -0.0959931, 0,
    ],
  },
  {
    times: [
      1.43, 1.44, 1.45, 1.46, 1.47, 1.48, 1.49, 1.5, 1.51, 1.52, 1.53, 1.54,
      1.55, 1.56,
    ],
    vals: [
      0, -0.15708, -0.244346, -0.331613, -0.532325, -0.884882, -0.977384,
      -1.04371, -0.975639, -0.776672, -0.453786, -0.270526, -0.113446, 0,
    ],
  },
  {
    times: [1.5, 1.51, 1.52, 1.53, 1.54, 1.55, 1.56, 1.57, 1.58, 1.59, 1.6],
    vals: [
      -0.226893, -0.488692, -0.750492, -1.03847, -1.05592, -0.986111, -0.776672,
      -0.488692, -0.296706, -0.165806, 0,
    ],
  },
  {
    times: [
      1.52, 1.54, 1.55, 1.56, 1.57, 1.58, 1.6, 1.61, 1.62, 1.63, 1.64, 1.65,
      1.66,
    ],
    vals: [
      0, -0.18326, -0.410152, -0.759218, -1.01229, -1.07338, -0.933751,
      -0.706858, -0.445059, -0.244346, -0.15708, -0.0785398, 0,
    ],
  },
  {
    times: [
      1.54, 1.58, 1.59, 1.6, 1.61, 1.62, 1.63, 1.64, 1.66, 1.68, 1.69, 1.72,
      1.73,
    ],
    vals: [
      0, -0.139626, -0.305433, -0.567232, -0.767945, -1.02102, -1.09083,
      -0.951204, -0.706858, -0.357792, -0.200713, -0.0872665, 0,
    ],
  },
];
