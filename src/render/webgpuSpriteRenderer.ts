import type { SpriteAnimationConfig, SpriteInstance } from "../core/types";
import { hexToRgb } from "../core/utils";

const QUAD_VERTICES = new Float32Array([
  -1, -1,
  1, -1,
  -1, 1,
  -1, 1,
  1, -1,
  1, 1,
]);

const INSTANCE_FLOATS = 13;
const INSTANCE_STRIDE = INSTANCE_FLOATS * Float32Array.BYTES_PER_ELEMENT;
const UNIFORM_FLOATS = 12;

const SHADER_CODE = /* wgsl */ `
struct Globals {
  resolution_time: vec4<f32>,
  pointer_bloom: vec4<f32>,
  motion: vec4<f32>,
};

@group(0) @binding(0)
var<uniform> globals: Globals;

struct VertexInput {
  @location(0) quad: vec2<f32>,
  @location(1) position: vec2<f32>,
  @location(2) drift: vec2<f32>,
  @location(3) color: vec4<f32>,
  @location(4) size: f32,
  @location(5) phase: f32,
  @location(6) speed: f32,
  @location(7) spin: f32,
  @location(8) shimmer: f32,
};

struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) local: vec2<f32>,
  @location(1) color: vec4<f32>,
};

@vertex
fn vs_main(input: VertexInput) -> VertexOutput {
  let time = globals.resolution_time.z;
  let twinkle = 0.82 + 0.18 * sin(time * globals.resolution_time.w * input.shimmer + input.phase);

  var sprite_position = input.position;
  sprite_position += vec2<f32>(
    sin(time * input.speed + input.phase),
    cos(time * input.speed * 0.83 + input.phase)
  ) * input.drift;

  let center = vec2<f32>(0.5, 0.5);
  var relative = sprite_position - center;
  let swirl_angle = globals.motion.x * (0.08 + length(relative) * 0.15)
    * sin(time * 0.22 + input.phase);
  let swirl_cos = cos(swirl_angle);
  let swirl_sin = sin(swirl_angle);
  relative = vec2<f32>(
    relative.x * swirl_cos - relative.y * swirl_sin,
    relative.x * swirl_sin + relative.y * swirl_cos
  );
  sprite_position = center + relative;

  let pointer_delta = globals.pointer_bloom.xy - sprite_position;
  let pointer_distance = max(length(pointer_delta), 0.05);
  if (globals.pointer_bloom.z > 0.001) {
    sprite_position += normalize(pointer_delta)
      * globals.pointer_bloom.z * 0.015
      / (1.0 + pointer_distance * 12.0);
  }

  let rotation = time * input.spin * 0.18 + input.phase * 0.35;
  let rot_cos = cos(rotation);
  let rot_sin = sin(rotation);
  let rotated_quad = vec2<f32>(
    input.quad.x * rot_cos - input.quad.y * rot_sin,
    input.quad.x * rot_sin + input.quad.y * rot_cos
  );

  let sprite_size = input.size * twinkle;
  let offset = vec2<f32>(
    rotated_quad.x * sprite_size / globals.resolution_time.x,
    rotated_quad.y * sprite_size / globals.resolution_time.y
  ) * 2.0;
  let clip = vec2<f32>(
    sprite_position.x * 2.0 - 1.0,
    1.0 - sprite_position.y * 2.0
  ) + offset;

  var output: VertexOutput;
  output.position = vec4<f32>(clip, 0.0, 1.0);
  output.local = input.quad;
  output.color = input.color;
  return output;
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4<f32> {
  let radius = clamp(1.0 - dot(input.local, input.local) * 0.5, 0.0, 1.0);
  let aura = pow(radius, 1.6);
  let core = pow(radius, 4.5) * (1.0 + globals.pointer_bloom.w * 0.55);
  let color = input.color.rgb * (0.62 + core * 0.95);
  let alpha = (aura * 0.48 + core) * input.color.a;
  return vec4<f32>(color, alpha);
}
`;

export class WebGPUSpriteRenderer {
  private readonly canvas: HTMLCanvasElement;

  private context: GPUCanvasContext | null = null;
  private device: GPUDevice | null = null;
  private format: GPUTextureFormat | null = null;
  private pipeline: GPURenderPipeline | null = null;
  private uniformBuffer: GPUBuffer | null = null;
  private quadBuffer: GPUBuffer | null = null;
  private instanceBuffer: GPUBuffer | null = null;
  private bindGroup: GPUBindGroup | null = null;
  private instanceCapacity = 0;
  private animationFrame = 0;
  private startTime = 0;
  private spriteCount = 0;
  private currentConfig: SpriteAnimationConfig | null = null;
  private pointer = { x: 0.5, y: 0.5 };
  private clearColor: GPUColor = { r: 0.03, g: 0.05, b: 0.08, a: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  async init(): Promise<void> {
    if (!("gpu" in navigator)) {
      throw new Error("WebGPU is not available in this browser.");
    }

    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      throw new Error("No compatible GPU adapter was found.");
    }

    this.device = await adapter.requestDevice();
    this.context = this.canvas.getContext("webgpu");
    if (!this.context) {
      throw new Error("The canvas could not create a WebGPU context.");
    }

    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: "premultiplied",
    });

    this.quadBuffer = this.device.createBuffer({
      label: "sprite-quad-buffer",
      size: QUAD_VERTICES.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      mappedAtCreation: true,
    });
    new Float32Array(this.quadBuffer.getMappedRange()).set(QUAD_VERTICES);
    this.quadBuffer.unmap();

    this.uniformBuffer = this.device.createBuffer({
      label: "sprite-uniform-buffer",
      size: UNIFORM_FLOATS * Float32Array.BYTES_PER_ELEMENT,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    const shader = this.device.createShaderModule({
      label: "sprite-shader",
      code: SHADER_CODE,
    });

    this.pipeline = this.device.createRenderPipeline({
      label: "sprite-pipeline",
      layout: "auto",
      vertex: {
        module: shader,
        entryPoint: "vs_main",
        buffers: [
          {
            arrayStride: 2 * Float32Array.BYTES_PER_ELEMENT,
            stepMode: "vertex",
            attributes: [
              {
                shaderLocation: 0,
                offset: 0,
                format: "float32x2",
              },
            ],
          },
          {
            arrayStride: INSTANCE_STRIDE,
            stepMode: "instance",
            attributes: [
              { shaderLocation: 1, offset: 0, format: "float32x2" },
              { shaderLocation: 2, offset: 8, format: "float32x2" },
              { shaderLocation: 3, offset: 16, format: "float32x4" },
              { shaderLocation: 4, offset: 32, format: "float32" },
              { shaderLocation: 5, offset: 36, format: "float32" },
              { shaderLocation: 6, offset: 40, format: "float32" },
              { shaderLocation: 7, offset: 44, format: "float32" },
              { shaderLocation: 8, offset: 48, format: "float32" },
            ],
          },
        ],
      },
      fragment: {
        module: shader,
        entryPoint: "fs_main",
        targets: [
          {
            format: this.format,
            blend: {
              color: {
                srcFactor: "src-alpha",
                dstFactor: "one",
                operation: "add",
              },
              alpha: {
                srcFactor: "one",
                dstFactor: "one-minus-src-alpha",
                operation: "add",
              },
            },
          },
        ],
      },
      primitive: {
        topology: "triangle-list",
      },
    });

    this.bindGroup = this.device.createBindGroup({
      layout: this.pipeline.getBindGroupLayout(0),
      entries: [
        {
          binding: 0,
          resource: {
            buffer: this.uniformBuffer,
          },
        },
      ],
    });

    this.resize();
  }

  resize(): void {
    if (!this.device || !this.context) {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.context.configure({
        device: this.device,
        format: this.format ?? navigator.gpu.getPreferredCanvasFormat(),
        alphaMode: "premultiplied",
      });
    }
  }

  setScene(config: SpriteAnimationConfig, sprites: SpriteInstance[]): void {
    this.currentConfig = config;
    const [red, green, blue] = hexToRgb(config.backdrop);
    this.clearColor = { r: red, g: green, b: blue, a: 1 };
    this.uploadSprites(sprites);
  }

  setPointer(normalizedX: number, normalizedY: number): void {
    this.pointer = {
      x: Math.min(Math.max(normalizedX, 0), 1),
      y: Math.min(Math.max(normalizedY, 0), 1),
    };
  }

  start(): void {
    if (!this.device || this.animationFrame !== 0) {
      return;
    }

    this.startTime = performance.now();
    const frame = (timestamp: number) => {
      this.render((timestamp - this.startTime) / 1000);
      this.animationFrame = window.requestAnimationFrame(frame);
    };
    this.animationFrame = window.requestAnimationFrame(frame);
  }

  stop(): void {
    if (this.animationFrame !== 0) {
      window.cancelAnimationFrame(this.animationFrame);
      this.animationFrame = 0;
    }
  }

  destroy(): void {
    this.stop();
    this.instanceBuffer?.destroy();
    this.quadBuffer?.destroy();
    this.uniformBuffer?.destroy();
  }

  private uploadSprites(sprites: SpriteInstance[]): void {
    if (!this.device) {
      return;
    }

    const data = new Float32Array(sprites.length * INSTANCE_FLOATS);

    sprites.forEach((sprite, index) => {
      const offset = index * INSTANCE_FLOATS;
      data.set(
        [
          sprite.position[0],
          sprite.position[1],
          sprite.drift[0],
          sprite.drift[1],
          sprite.color[0],
          sprite.color[1],
          sprite.color[2],
          sprite.color[3],
          sprite.size,
          sprite.phase,
          sprite.speed,
          sprite.spin,
          sprite.shimmer,
        ],
        offset,
      );
    });

    if (!this.instanceBuffer || sprites.length > this.instanceCapacity) {
      this.instanceBuffer?.destroy();
      this.instanceCapacity = Math.max(sprites.length, 1);
      this.instanceBuffer = this.device.createBuffer({
        label: "sprite-instance-buffer",
        size: this.instanceCapacity * INSTANCE_STRIDE,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }

    this.device.queue.writeBuffer(this.instanceBuffer, 0, data);
    this.spriteCount = sprites.length;
  }

  private render(elapsedSeconds: number): void {
    if (
      !this.device ||
      !this.context ||
      !this.pipeline ||
      !this.uniformBuffer ||
      !this.quadBuffer ||
      !this.instanceBuffer ||
      !this.bindGroup ||
      !this.currentConfig
    ) {
      return;
    }

    this.resize();

    const uniforms = new Float32Array([
      this.canvas.width,
      this.canvas.height,
      elapsedSeconds,
      this.currentConfig.twinkle,
      this.pointer.x,
      this.pointer.y,
      this.currentConfig.pointerForce,
      this.currentConfig.bloom,
      this.currentConfig.swirl,
      0,
      0,
      0,
    ]);
    this.device.queue.writeBuffer(this.uniformBuffer, 0, uniforms);

    const commandEncoder = this.device.createCommandEncoder({
      label: "sprite-command-encoder",
    });
    const view = this.context.getCurrentTexture().createView();
    const pass = commandEncoder.beginRenderPass({
      colorAttachments: [
        {
          view,
          clearValue: this.clearColor,
          loadOp: "clear",
          storeOp: "store",
        },
      ],
    });

    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, this.bindGroup);
    pass.setVertexBuffer(0, this.quadBuffer);
    pass.setVertexBuffer(1, this.instanceBuffer);
    pass.draw(6, this.spriteCount);
    pass.end();

    this.device.queue.submit([commandEncoder.finish()]);
  }
}
