# Sprite Atelier

WebGPU sprite animation workspace with three layers sharing the same configuration model:

- A reusable controller and sprite generator in [`src/core`](/Users/s3nik/Desktop/webgpu-sprites-animation-library-vue-cli-everything-everywhere-cli-web/src/core)
- A WebGPU preview renderer for the Vue app in [`src/render/webgpuSpriteRenderer.ts`](/Users/s3nik/Desktop/webgpu-sprites-animation-library-vue-cli-everything-everywhere-cli-web/src/render/webgpuSpriteRenderer.ts)
- A small CLI for scripted preset export in [`cli/sprites.ts`](/Users/s3nik/Desktop/webgpu-sprites-animation-library-vue-cli-everything-everywhere-cli-web/cli/sprites.ts)

## Install

```bash
npm install
```

Or use the included wrappers:

```bash
./build.sh
./dev.sh
```

On Windows:

```bat
build.bat
dev.bat
```

## Run the Vue app

```bash
npm run dev
```

Pinned local review server:

```bash
npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
```

## Build

```bash
npm run build
```

## CLI examples

List presets:

```bash
npm run cli -- list
```

Export a preset to stdout:

```bash
npm run cli -- export --preset sunset-bloom --count 640 --seed 42
```

Write a customized preset to a file:

```bash
npm run cli -- export --preset electric-tide --palette-0 '#FFF7BD' --out ./preset.json
```

## Notes

- WebGPU support is required for the live preview. The UI still loads if WebGPU is unavailable and shows the initialization error.
- GUI edits and CLI exports use the same config sanitizer and sprite generation code, so both surfaces stay in sync.
- `.gitignore` excludes `node_modules` and `dist`, so the published repo stays clean.
- Root launchers are included for both Unix shells and Windows batch usage: [`build.sh`](/Users/s3nik/Desktop/webgpu-sprites-animation-library-vue-cli-everything-everywhere-cli-web/build.sh), [`build.bat`](/Users/s3nik/Desktop/webgpu-sprites-animation-library-vue-cli-everything-everywhere-cli-web/build.bat), [`dev.sh`](/Users/s3nik/Desktop/webgpu-sprites-animation-library-vue-cli-everything-everywhere-cli-web/dev.sh), and [`dev.bat`](/Users/s3nik/Desktop/webgpu-sprites-animation-library-vue-cli-everything-everywhere-cli-web/dev.bat).
