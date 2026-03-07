import type { SpriteAnimationConfig, SpriteInstance } from "./types";
import { clamp, createRng, lerp, samplePalette, TAU } from "./utils";

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function buildSpriteInstances(
  config: SpriteAnimationConfig,
): SpriteInstance[] {
  const rng = createRng(config.seed);
  const centerX = 0.5 + (rng() - 0.5) * 0.08;
  const centerY = 0.5 + (rng() - 0.5) * 0.08;
  const sprites: SpriteInstance[] = [];

  for (let index = 0; index < config.spriteCount; index += 1) {
    const progress = (index + 0.5) / config.spriteCount;
    const radius = Math.sqrt(progress) * 0.48;
    const angle = index * GOLDEN_ANGLE + rng() * 0.4 + config.swirl * 0.8;
    const jitter = lerp(0.02, 0.004, progress);
    const orbitX = Math.cos(angle) * radius;
    const orbitY = Math.sin(angle) * radius * lerp(0.72, 1, rng());
    const positionX = clamp(centerX + orbitX + (rng() - 0.5) * jitter, 0.02, 0.98);
    const positionY = clamp(centerY + orbitY + (rng() - 0.5) * jitter, 0.02, 0.98);
    const driftMagnitude = config.drift * lerp(0.25, 1.1, rng()) * 0.016;
    const driftAngle = angle + Math.PI * 0.5 + (rng() - 0.5) * 1.1;
    const color = samplePalette(config.palette, (progress * 0.65 + rng() * 0.35) % 1);
    const alpha = lerp(config.alpha.min, config.alpha.max, Math.pow(rng(), 0.65));

    sprites.push({
      position: [positionX, positionY],
      drift: [
        Math.cos(driftAngle) * driftMagnitude,
        Math.sin(driftAngle) * driftMagnitude,
      ],
      color: [color[0], color[1], color[2], alpha],
      size: lerp(config.size.min, config.size.max, Math.pow(rng(), 0.55)),
      phase: rng() * TAU,
      speed: config.speed * lerp(0.65, 1.35, rng()),
      spin: lerp(-1.4, 1.4, rng()),
      shimmer: lerp(0.65, 1.85, rng()),
    });
  }

  return sprites;
}
