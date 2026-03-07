export interface NumericRange {
  min: number;
  max: number;
}

export interface SpriteAnimationConfig {
  name: string;
  seed: number;
  spriteCount: number;
  speed: number;
  drift: number;
  swirl: number;
  twinkle: number;
  pointerForce: number;
  bloom: number;
  backdrop: string;
  palette: [string, string, string, string];
  size: NumericRange;
  alpha: NumericRange;
}

export interface SpriteInstance {
  position: [number, number];
  drift: [number, number];
  color: [number, number, number, number];
  size: number;
  phase: number;
  speed: number;
  spin: number;
  shimmer: number;
}

export interface PresetDefinition {
  id: string;
  title: string;
  description: string;
  config: SpriteAnimationConfig;
}

export interface SpriteAnimationSnapshot {
  presetId: string;
  config: SpriteAnimationConfig;
  sprites: SpriteInstance[];
}
