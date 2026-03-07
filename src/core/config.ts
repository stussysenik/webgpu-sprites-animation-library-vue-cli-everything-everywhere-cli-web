import type { NumericRange, SpriteAnimationConfig } from "./types";
import { clamp, normalizeHex } from "./utils";

export type ConfigPatch = Partial<
  Omit<SpriteAnimationConfig, "palette" | "size" | "alpha">
> & {
  palette?: string[];
  size?: Partial<NumericRange>;
  alpha?: Partial<NumericRange>;
};

export const DEFAULT_CONFIG: SpriteAnimationConfig = {
  name: "Sprite Atelier",
  seed: 284913,
  spriteCount: 420,
  speed: 1,
  drift: 1.1,
  swirl: 0.8,
  twinkle: 1.2,
  pointerForce: 0.35,
  bloom: 1.1,
  backdrop: "#07111F",
  palette: ["#F4E8C1", "#FF9A62", "#4BD3C3", "#EBFFF9"],
  size: {
    min: 10,
    max: 34,
  },
  alpha: {
    min: 0.28,
    max: 0.9,
  },
};

export function cloneConfig(config: SpriteAnimationConfig): SpriteAnimationConfig {
  return {
    ...config,
    palette: [...config.palette] as SpriteAnimationConfig["palette"],
    size: { ...config.size },
    alpha: { ...config.alpha },
  };
}

export function mergeConfig(
  base: SpriteAnimationConfig,
  patch: ConfigPatch,
): SpriteAnimationConfig {
  return sanitizeConfig({
    ...cloneConfig(base),
    ...patch,
    palette: patch.palette ? [...patch.palette] : [...base.palette],
    size: {
      ...base.size,
      ...patch.size,
    },
    alpha: {
      ...base.alpha,
      ...patch.alpha,
    },
  });
}

export function sanitizeConfig(
  input: ConfigPatch | SpriteAnimationConfig,
  fallback: SpriteAnimationConfig = DEFAULT_CONFIG,
): SpriteAnimationConfig {
  const base = cloneConfig(fallback);
  const rawPalette = Array.isArray(input.palette) ? input.palette : base.palette;

  const palette = [0, 1, 2, 3].map((index) =>
    normalizeHex(rawPalette[index] ?? base.palette[index], base.palette[index]),
  ) as SpriteAnimationConfig["palette"];

  const sizeMin = clamp(
    Number(input.size?.min ?? base.size.min),
    4,
    96,
  );
  const sizeMax = clamp(
    Number(input.size?.max ?? base.size.max),
    sizeMin + 1,
    160,
  );
  const alphaMin = clamp(
    Number(input.alpha?.min ?? base.alpha.min),
    0.05,
    1,
  );
  const alphaMax = clamp(
    Number(input.alpha?.max ?? base.alpha.max),
    alphaMin,
    1,
  );

  return {
    name: String(input.name ?? base.name),
    seed: Math.trunc(clamp(Number(input.seed ?? base.seed), 1, 2_147_483_647)),
    spriteCount: Math.trunc(clamp(Number(input.spriteCount ?? base.spriteCount), 32, 2400)),
    speed: clamp(Number(input.speed ?? base.speed), 0.1, 3),
    drift: clamp(Number(input.drift ?? base.drift), 0, 2.5),
    swirl: clamp(Number(input.swirl ?? base.swirl), 0, 2.5),
    twinkle: clamp(Number(input.twinkle ?? base.twinkle), 0.1, 3),
    pointerForce: clamp(Number(input.pointerForce ?? base.pointerForce), 0, 1.5),
    bloom: clamp(Number(input.bloom ?? base.bloom), 0.2, 2.5),
    backdrop: normalizeHex(String(input.backdrop ?? base.backdrop), base.backdrop),
    palette,
    size: {
      min: sizeMin,
      max: sizeMax,
    },
    alpha: {
      min: alphaMin,
      max: alphaMax,
    },
  };
}
