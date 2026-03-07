export const TAU = Math.PI * 2;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export function createRng(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state += 0x6d2b79f5;
    let next = Math.imul(state ^ (state >>> 15), 1 | state);
    next ^= next + Math.imul(next ^ (next >>> 7), 61 | next);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeHex(hex: string, fallback = "#ffffff"): string {
  const trimmed = hex.trim();
  const normalized = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  return /^#[0-9a-fA-F]{6}$/.test(normalized) ? normalized.toUpperCase() : fallback;
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHex(hex);
  const parsed = Number.parseInt(normalized.slice(1), 16);

  return [
    ((parsed >> 16) & 255) / 255,
    ((parsed >> 8) & 255) / 255,
    (parsed & 255) / 255,
  ];
}

export function mixColors(
  left: [number, number, number],
  right: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    lerp(left[0], right[0], t),
    lerp(left[1], right[1], t),
    lerp(left[2], right[2], t),
  ];
}

export function samplePalette(
  palette: readonly string[],
  t: number,
): [number, number, number] {
  if (palette.length === 0) {
    return [1, 1, 1];
  }

  const span = Math.max(palette.length - 1, 1);
  const clamped = clamp(t, 0, 0.9999) * span;
  const index = Math.floor(clamped);
  const localT = clamped - index;
  const left = hexToRgb(palette[index] ?? "#ffffff");
  const right = hexToRgb(palette[Math.min(index + 1, palette.length - 1)] ?? palette[index] ?? "#ffffff");
  return mixColors(left, right, localT);
}
