<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { cloneConfig } from "./core/config";
import { SpriteAnimationController } from "./core/controller";
import { DEFAULT_PRESET_ID, PRESET_LIBRARY } from "./core/presets";
import type {
  SpriteAnimationConfig,
  SpriteAnimationSnapshot,
} from "./core/types";
import { WebGPUSpriteRenderer } from "./render/webgpuSpriteRenderer";

const controller = new SpriteAnimationController(DEFAULT_PRESET_ID);
const selectedPreset = ref(DEFAULT_PRESET_ID);
const config = reactive<SpriteAnimationConfig>(controller.getConfig());
const canvasRef = ref<HTMLCanvasElement | null>(null);
const jsonRef = ref(controller.exportJson());
const statusRef = ref("Initializing WebGPU preview…");
const rendererReady = ref(false);
const snapshotRef = ref<SpriteAnimationSnapshot>(controller.getSnapshot());
const spriteCountLabel = computed(() => snapshotRef.value.sprites.length.toLocaleString());
const cliCommand = computed(
  () =>
    `npm run cli -- export --preset ${selectedPreset.value} --count ${Math.round(config.spriteCount)} --seed ${config.seed}`,
);
const presetBlurb = computed(
  () =>
    PRESET_LIBRARY.find((preset) => preset.id === selectedPreset.value)?.description ??
    "Custom preset",
);
const stageStyle = computed(() => ({ "--stage-backdrop": config.backdrop }));

let renderer: WebGPUSpriteRenderer | null = null;
let resizeObserver: ResizeObserver | null = null;
let unsubscribe: (() => void) | null = null;
let syncingSnapshot = false;

function applyConfig(target: SpriteAnimationConfig, source: SpriteAnimationConfig): void {
  target.name = source.name;
  target.seed = source.seed;
  target.spriteCount = source.spriteCount;
  target.speed = source.speed;
  target.drift = source.drift;
  target.swirl = source.swirl;
  target.twinkle = source.twinkle;
  target.pointerForce = source.pointerForce;
  target.bloom = source.bloom;
  target.backdrop = source.backdrop;
  target.palette.splice(0, target.palette.length, ...source.palette);
  target.size.min = source.size.min;
  target.size.max = source.size.max;
  target.alpha.min = source.alpha.min;
  target.alpha.max = source.alpha.max;
}

function toPlainConfig(source: SpriteAnimationConfig): SpriteAnimationConfig {
  return cloneConfig(source);
}

function handleSnapshot(snapshot: SpriteAnimationSnapshot): void {
  syncingSnapshot = true;
  selectedPreset.value = snapshot.presetId;
  applyConfig(config, snapshot.config);
  snapshotRef.value = snapshot;
  jsonRef.value = controller.exportJson();
  renderer?.setScene(snapshot.config, snapshot.sprites);
  syncingSnapshot = false;
}

async function copyJson(): Promise<void> {
  try {
    await navigator.clipboard.writeText(jsonRef.value);
    statusRef.value = "Preset JSON copied to clipboard.";
  } catch {
    statusRef.value = "Clipboard access is unavailable in this browser.";
  }
}

function randomizeSeed(): void {
  controller.randomizeSeed();
}

function resetPreset(): void {
  controller.loadPreset(selectedPreset.value);
}

function applyPreset(presetId: string): void {
  if (presetId !== selectedPreset.value) {
    selectedPreset.value = presetId;
    controller.loadPreset(presetId);
  }
}

function updatePointer(event: PointerEvent): void {
  if (!canvasRef.value || !renderer) {
    return;
  }

  const bounds = canvasRef.value.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  renderer.setPointer(x, y);
}

function resetPointer(): void {
  renderer?.setPointer(0.5, 0.5);
}

watch(
  config,
  () => {
    if (syncingSnapshot) {
      return;
    }

    controller.replaceConfig(toPlainConfig(config), selectedPreset.value);
  },
  { deep: true, flush: "sync" },
);

onMounted(async () => {
  unsubscribe = controller.subscribe(handleSnapshot);

  if (!canvasRef.value) {
    statusRef.value = "Canvas is missing.";
    return;
  }

  renderer = new WebGPUSpriteRenderer(canvasRef.value);

  try {
    await renderer.init();
    renderer.setScene(snapshotRef.value.config, snapshotRef.value.sprites);
    renderer.start();
    rendererReady.value = true;
    statusRef.value = "WebGPU preview online.";
  } catch (error) {
    statusRef.value =
      error instanceof Error ? error.message : "WebGPU preview failed to start.";
  }

  resizeObserver = new ResizeObserver(() => renderer?.resize());
  resizeObserver.observe(canvasRef.value);
});

onBeforeUnmount(() => {
  unsubscribe?.();
  resizeObserver?.disconnect();
  renderer?.destroy();
});
</script>

<template>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand-row">
        <span class="brand-chip">Controller Layer</span>
        <span class="brand-chip muted">GUI + CLI + Vue</span>
      </div>

      <div class="hero-copy">
        <p class="eyebrow">Sprite Atelier</p>
        <h1>Compose a WebGPU sprite scene once and drive it everywhere.</h1>
        <p class="lede">
          Tune the animation live, export the same preset to JSON, and reuse it from the
          bundled CLI for scripted generation.
        </p>
      </div>

      <section class="panel">
        <div class="section-head">
          <div>
            <p class="section-kicker">Preset Library</p>
            <h2>{{ PRESET_LIBRARY.find((preset) => preset.id === selectedPreset)?.title }}</h2>
          </div>
          <button class="ghost-button" type="button" @click="resetPreset">Reset</button>
        </div>
        <p class="preset-blurb">{{ presetBlurb }}</p>

        <div class="preset-grid">
          <button
            v-for="preset in PRESET_LIBRARY"
            :key="preset.id"
            class="preset-pill"
            :class="{ active: preset.id === selectedPreset }"
            type="button"
            @click="applyPreset(preset.id)"
          >
            {{ preset.title }}
          </button>
        </div>
      </section>

      <section class="panel">
        <div class="section-head">
          <div>
            <p class="section-kicker">Motion</p>
            <h2>Flow Controls</h2>
          </div>
          <button class="ghost-button" type="button" @click="randomizeSeed">Randomize Seed</button>
        </div>

        <label class="control-row">
          <span>Sprite count</span>
          <input v-model.number="config.spriteCount" type="range" min="80" max="1600" step="10" />
          <strong>{{ Math.round(config.spriteCount) }}</strong>
        </label>

        <label class="control-row">
          <span>Speed</span>
          <input v-model.number="config.speed" type="range" min="0.1" max="3" step="0.01" />
          <strong>{{ config.speed.toFixed(2) }}</strong>
        </label>

        <label class="control-row">
          <span>Drift</span>
          <input v-model.number="config.drift" type="range" min="0" max="2.5" step="0.01" />
          <strong>{{ config.drift.toFixed(2) }}</strong>
        </label>

        <label class="control-row">
          <span>Swirl</span>
          <input v-model.number="config.swirl" type="range" min="0" max="2.5" step="0.01" />
          <strong>{{ config.swirl.toFixed(2) }}</strong>
        </label>

        <label class="control-row">
          <span>Twinkle</span>
          <input v-model.number="config.twinkle" type="range" min="0.1" max="3" step="0.01" />
          <strong>{{ config.twinkle.toFixed(2) }}</strong>
        </label>

        <label class="control-row">
          <span>Pointer force</span>
          <input
            v-model.number="config.pointerForce"
            type="range"
            min="0"
            max="1.5"
            step="0.01"
          />
          <strong>{{ config.pointerForce.toFixed(2) }}</strong>
        </label>

        <label class="control-row">
          <span>Bloom</span>
          <input v-model.number="config.bloom" type="range" min="0.2" max="2.5" step="0.01" />
          <strong>{{ config.bloom.toFixed(2) }}</strong>
        </label>
      </section>

      <section class="panel">
        <div class="section-head">
          <div>
            <p class="section-kicker">Appearance</p>
            <h2>Palette + Scale</h2>
          </div>
        </div>

        <label class="stack-field">
          <span>Scene title</span>
          <input v-model="config.name" type="text" maxlength="48" />
        </label>

        <label class="stack-field">
          <span>Backdrop</span>
          <div class="color-field">
            <input v-model="config.backdrop" type="color" />
            <code>{{ config.backdrop }}</code>
          </div>
        </label>

        <div class="color-grid">
          <label
            v-for="(swatch, index) in config.palette"
            :key="`${index}-${swatch}`"
            class="stack-field"
          >
            <span>Palette {{ index + 1 }}</span>
            <div class="color-field">
              <input v-model="config.palette[index]" type="color" />
              <code>{{ swatch }}</code>
            </div>
          </label>
        </div>

        <div class="dual-grid">
          <label class="stack-field">
            <span>Size min</span>
            <input v-model.number="config.size.min" type="number" min="4" max="80" step="1" />
          </label>
          <label class="stack-field">
            <span>Size max</span>
            <input v-model.number="config.size.max" type="number" min="8" max="160" step="1" />
          </label>
          <label class="stack-field">
            <span>Alpha min</span>
            <input v-model.number="config.alpha.min" type="number" min="0.05" max="1" step="0.01" />
          </label>
          <label class="stack-field">
            <span>Alpha max</span>
            <input v-model.number="config.alpha.max" type="number" min="0.1" max="1" step="0.01" />
          </label>
          <label class="stack-field">
            <span>Seed</span>
            <input
              v-model.number="config.seed"
              type="number"
              min="1"
              max="2147483647"
              step="1"
            />
          </label>
        </div>
      </section>
    </aside>

    <main class="stage">
      <section class="stage-card">
        <div class="stage-topline">
          <div>
            <p class="section-kicker">WebGPU Preview</p>
            <h2>{{ config.name }}</h2>
          </div>
          <div class="metric-row">
            <div class="metric-pill">
              <span>Sprites</span>
              <strong>{{ spriteCountLabel }}</strong>
            </div>
            <div class="metric-pill">
              <span>Seed</span>
              <strong>{{ config.seed }}</strong>
            </div>
            <div class="metric-pill">
              <span>Renderer</span>
              <strong>{{ rendererReady ? "WebGPU" : "Fallback" }}</strong>
            </div>
          </div>
        </div>

        <div
          class="canvas-stage"
          :style="stageStyle"
          @pointermove="updatePointer"
          @pointerleave="resetPointer"
        >
          <div class="orbital-ring ring-a"></div>
          <div class="orbital-ring ring-b"></div>
          <canvas ref="canvasRef"></canvas>
          <div class="status-panel" :class="{ visible: !rendererReady }">
            {{ statusRef }}
          </div>
        </div>

        <div class="stage-footer">
          <p>{{ statusRef }}</p>
          <button class="primary-button" type="button" @click="copyJson">Copy JSON</button>
        </div>
      </section>

      <section class="panel export-panel">
        <div class="section-head">
          <div>
            <p class="section-kicker">CLI Bridge</p>
            <h2>Reusable preset output</h2>
          </div>
        </div>

        <p class="cli-command">{{ cliCommand }}</p>
        <textarea :value="jsonRef" readonly spellcheck="false"></textarea>
      </section>
    </main>
  </div>
</template>
