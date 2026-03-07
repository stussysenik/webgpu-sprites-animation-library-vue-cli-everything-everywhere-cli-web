import { cloneConfig, DEFAULT_CONFIG, mergeConfig, type ConfigPatch } from "./config";
import type { PresetDefinition } from "./types";

function definePreset(
  id: string,
  title: string,
  description: string,
  patch: ConfigPatch,
): PresetDefinition {
  return {
    id,
    title,
    description,
    config: mergeConfig(DEFAULT_CONFIG, {
      ...patch,
      name: patch.name ?? title,
    }),
  };
}

export const PRESET_LIBRARY: PresetDefinition[] = [
  definePreset(
    "sunset-bloom",
    "Sunset Bloom",
    "Warm coral sparks with a soft cinematic drift.",
    {
      seed: 912341,
      spriteCount: 480,
      speed: 0.92,
      drift: 1.25,
      swirl: 0.9,
      twinkle: 1.1,
      pointerForce: 0.34,
      bloom: 1.35,
      backdrop: "#07111F",
      palette: ["#FFD47E", "#FF866E", "#FF4D74", "#FFF7E1"],
      size: { min: 12, max: 40 },
      alpha: { min: 0.26, max: 0.92 },
    },
  ),
  definePreset(
    "mint-horizon",
    "Mint Horizon",
    "Cool aqua layers with airy movement and brighter bloom.",
    {
      seed: 423113,
      spriteCount: 360,
      speed: 1.18,
      drift: 0.86,
      swirl: 1.15,
      twinkle: 1.45,
      pointerForce: 0.28,
      bloom: 1.15,
      backdrop: "#03131D",
      palette: ["#E7FFF9", "#7FE7D5", "#1FB7A6", "#C6FFF0"],
      size: { min: 10, max: 28 },
      alpha: { min: 0.3, max: 0.84 },
    },
  ),
  definePreset(
    "ember-grid",
    "Ember Grid",
    "Dense ember particles with stronger parallax and pulse.",
    {
      seed: 761119,
      spriteCount: 720,
      speed: 1.06,
      drift: 1.42,
      swirl: 0.58,
      twinkle: 0.82,
      pointerForce: 0.48,
      bloom: 1.7,
      backdrop: "#130907",
      palette: ["#FFE2B8", "#FFB156", "#F4612E", "#FFDAD0"],
      size: { min: 8, max: 30 },
      alpha: { min: 0.22, max: 0.74 },
    },
  ),
  definePreset(
    "electric-tide",
    "Electric Tide",
    "High-contrast neon motion with a slightly sharper twinkle.",
    {
      seed: 672441,
      spriteCount: 520,
      speed: 1.34,
      drift: 0.92,
      swirl: 1.45,
      twinkle: 1.78,
      pointerForce: 0.52,
      bloom: 1.48,
      backdrop: "#040714",
      palette: ["#F2FFBF", "#00F0D5", "#00A8FF", "#F7FBFF"],
      size: { min: 9, max: 24 },
      alpha: { min: 0.28, max: 0.9 },
    },
  ),
];

export const DEFAULT_PRESET_ID = PRESET_LIBRARY[0].id;

export function getPreset(presetId: string): PresetDefinition {
  const match = PRESET_LIBRARY.find((preset) => preset.id === presetId) ?? PRESET_LIBRARY[0];
  return {
    ...match,
    config: cloneConfig(match.config),
  };
}
