#!/usr/bin/env node

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { cloneConfig } from "../src/core/config";
import { SpriteAnimationController } from "../src/core/controller";
import { DEFAULT_PRESET_ID, PRESET_LIBRARY } from "../src/core/presets";
import type { SpriteAnimationConfig } from "../src/core/types";

type FlagMap = Record<string, string>;

function printHelp(): void {
  process.stdout.write(`Sprite Atelier CLI

Usage:
  npm run cli -- list
  npm run cli -- export --preset electric-tide --count 640 --seed 42
  npm run cli -- export --preset mint-horizon --out ./preset.json

Supported flags:
  --preset           preset id from the library
  --name             scene title override
  --count            sprite count
  --seed             deterministic seed
  --speed            global speed
  --drift            orbit drift
  --swirl            swirl strength
  --twinkle          twinkle multiplier
  --pointer-force    pointer interaction strength
  --bloom            glow intensity
  --backdrop         hex backdrop color
  --palette-0..3     palette colors
  --size-min         minimum sprite size
  --size-max         maximum sprite size
  --alpha-min        minimum alpha
  --alpha-max        maximum alpha
  --out              write JSON to a file
`);
}

function parseFlags(args: string[]): FlagMap {
  const flags: FlagMap = {};

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (!token.startsWith("--")) {
      continue;
    }

    const key = token.slice(2);
    const value = args[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for flag "${token}".`);
    }

    flags[key] = value;
    index += 1;
  }

  return flags;
}

function numeric(flags: FlagMap, key: string, fallback: number): number {
  const raw = flags[key];
  if (raw === undefined) {
    return fallback;
  }

  const value = Number(raw);
  if (Number.isNaN(value)) {
    throw new Error(`"${key}" expects a number.`);
  }

  return value;
}

function buildConfig(flags: FlagMap): { presetId: string; config: SpriteAnimationConfig } {
  const presetId = flags.preset ?? DEFAULT_PRESET_ID;
  const controller = new SpriteAnimationController(presetId);
  const base = cloneConfig(controller.getConfig());

  const palette: SpriteAnimationConfig["palette"] = [
    flags["palette-0"] ?? base.palette[0],
    flags["palette-1"] ?? base.palette[1],
    flags["palette-2"] ?? base.palette[2],
    flags["palette-3"] ?? base.palette[3],
  ];

  return {
    presetId,
    config: {
      ...base,
      name: flags.name ?? base.name,
      seed: Math.trunc(numeric(flags, "seed", base.seed)),
      spriteCount: Math.trunc(numeric(flags, "count", base.spriteCount)),
      speed: numeric(flags, "speed", base.speed),
      drift: numeric(flags, "drift", base.drift),
      swirl: numeric(flags, "swirl", base.swirl),
      twinkle: numeric(flags, "twinkle", base.twinkle),
      pointerForce: numeric(flags, "pointer-force", base.pointerForce),
      bloom: numeric(flags, "bloom", base.bloom),
      backdrop: flags.backdrop ?? base.backdrop,
      palette,
      size: {
        min: numeric(flags, "size-min", base.size.min),
        max: numeric(flags, "size-max", base.size.max),
      },
      alpha: {
        min: numeric(flags, "alpha-min", base.alpha.min),
        max: numeric(flags, "alpha-max", base.alpha.max),
      },
    },
  };
}

function listPresets(): void {
  PRESET_LIBRARY.forEach((preset) => {
    process.stdout.write(`${preset.id.padEnd(15)} ${preset.title} - ${preset.description}\n`);
  });
}

function exportPreset(flags: FlagMap): void {
  const { presetId, config } = buildConfig(flags);
  const controller = new SpriteAnimationController(presetId);
  controller.replaceConfig(config, presetId);
  const json = `${controller.exportJson()}\n`;

  if (flags.out) {
    writeFileSync(resolve(flags.out), json, "utf8");
    process.stdout.write(`Preset written to ${resolve(flags.out)}\n`);
    return;
  }

  process.stdout.write(json);
}

function main(): void {
  const args = process.argv.slice(2);
  const command =
    args[0] === "list" || args[0] === "export" || args[0] === "help" ? args[0] : "export";
  const flagArgs = command === "export" ? args : args.slice(1);

  try {
    if (command === "help") {
      printHelp();
      return;
    }

    if (command === "list") {
      listPresets();
      return;
    }

    const flags = parseFlags(command === "export" && args[0] === "export" ? args.slice(1) : args);
    exportPreset(flags);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : "Unknown CLI error."}\n\n`,
    );
    printHelp();
    process.exitCode = 1;
  }
}

main();
