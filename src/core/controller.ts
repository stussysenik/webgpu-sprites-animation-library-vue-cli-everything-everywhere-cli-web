import { cloneConfig, mergeConfig, sanitizeConfig, type ConfigPatch } from "./config";
import { getPreset } from "./presets";
import { buildSpriteInstances } from "./spriteFactory";
import type {
  SpriteAnimationConfig,
  SpriteAnimationSnapshot,
  SpriteInstance,
} from "./types";

type Listener = (snapshot: SpriteAnimationSnapshot) => void;

interface ExportPayload {
  preset: string;
  config: SpriteAnimationConfig;
}

export class SpriteAnimationController {
  private config: SpriteAnimationConfig;
  private presetId: string;
  private sprites: SpriteInstance[];
  private listeners = new Set<Listener>();

  constructor(presetId: string) {
    const preset = getPreset(presetId);
    this.presetId = preset.id;
    this.config = cloneConfig(preset.config);
    this.sprites = buildSpriteInstances(this.config);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getConfig(): SpriteAnimationConfig {
    return cloneConfig(this.config);
  }

  getSnapshot(): SpriteAnimationSnapshot {
    return {
      presetId: this.presetId,
      config: cloneConfig(this.config),
      sprites: this.sprites,
    };
  }

  setConfig(patch: ConfigPatch, presetId = this.presetId): void {
    this.config = mergeConfig(this.config, patch);
    this.presetId = presetId;
    this.rebuild();
  }

  replaceConfig(config: SpriteAnimationConfig, presetId = this.presetId): void {
    this.config = sanitizeConfig(config, this.config);
    this.presetId = presetId;
    this.rebuild();
  }

  loadPreset(presetId: string): void {
    const preset = getPreset(presetId);
    this.presetId = preset.id;
    this.config = cloneConfig(preset.config);
    this.rebuild();
  }

  randomizeSeed(): void {
    this.config = {
      ...this.config,
      seed: Math.floor(Math.random() * 2_000_000_000) + 1,
    };
    this.rebuild();
  }

  importJson(serialized: string): void {
    const parsed = JSON.parse(serialized) as Partial<ExportPayload>;
    const nextPreset = typeof parsed.preset === "string" ? parsed.preset : this.presetId;
    this.presetId = nextPreset;
    this.config = sanitizeConfig(parsed.config ?? this.config, this.config);
    this.rebuild();
  }

  exportJson(): string {
    return JSON.stringify(
      {
        preset: this.presetId,
        config: this.getConfig(),
      },
      null,
      2,
    );
  }

  private rebuild(): void {
    this.sprites = buildSpriteInstances(this.config);
    const snapshot = this.getSnapshot();
    this.listeners.forEach((listener) => listener(snapshot));
  }
}
