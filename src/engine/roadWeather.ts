// Puddles, wet asphalt and ice drawn inside the one asphalt material: no extra meshes, passes or draw calls.
// Purely visual: grip and speed never depend on it.
import * as THREE from 'three';
import type { WeatherMood } from '../types/game';

const NOISE_SIZE = 128;

/** Small tileable two-channel noise: broad blotches in red, finer detail in green. */
function createNoiseTexture(): THREE.DataTexture {
  let seed = 60626;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const layer = (cells: number): Float32Array => {
    const grid = Float32Array.from({ length: cells * cells }, random);
    const out = new Float32Array(NOISE_SIZE * NOISE_SIZE);
    for (let y = 0; y < NOISE_SIZE; y++) {
      for (let x = 0; x < NOISE_SIZE; x++) {
        const gx = (x / NOISE_SIZE) * cells;
        const gy = (y / NOISE_SIZE) * cells;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        const sx = (gx - ix) ** 2 * (3 - 2 * (gx - ix));
        const sy = (gy - iy) ** 2 * (3 - 2 * (gy - iy));
        const at = (a: number, b: number) => grid[(b % cells) * cells + (a % cells)];
        const top = at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx;
        const bottom = at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx;
        out[y * NOISE_SIZE + x] = top * (1 - sy) + bottom * sy;
      }
    }
    return out;
  };
  const broad = layer(8);
  const medium = layer(16);
  const fine = layer(32);
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < broad.length; i++) {
    data[i * 4] = Math.round((broad[i] * 0.72 + medium[i] * 0.28) * 255);
    data[i * 4 + 1] = Math.round((medium[i] * 0.4 + fine[i] * 0.6) * 255);
    data[i * 4 + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, NOISE_SIZE, NOISE_SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const VERTEX = /* glsl */ `#include <begin_vertex>
  vRoadPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`;

const FRAGMENT = /* glsl */ `#include <opaque_fragment>
  if (uWet + uIce > 0.01) {
    vec2 rp = vRoadPos.xz;
    vec2 n = texture2D(uNoise, rp * 0.023).rg;
    float detail = texture2D(uNoise, rp * 0.041).g;
    vec3 view = normalize(cameraPosition - vRoadPos);
    float shape = n.r * 0.92 + detail * 0.08;
    vec3 road = gl_FragColor.rgb;

    // Wet asphalt: darker and cooler, with a broken sheen of sky.
    road = mix(road, road * vec3(0.66, 0.7, 0.78) + uSky * 0.07 * detail, uWet);

    float edge = mix(0.9, 0.635, uWet);
    float puddle = smoothstep(edge, edge + 0.022, shape) * step(0.02, uWet);
    float rim = puddle * (1.0 - smoothstep(edge + 0.022, edge + 0.05, shape));
    vec2 wave = (texture2D(uNoise, rp * 0.09 + uTime * vec2(0.021, 0.013)).rg - 0.5) * 0.22;
    if (uRain > 0.01) {
      vec2 cell = floor(rp * 0.55);
      vec2 f = fract(rp * 0.55) - 0.5;
      float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      float age = fract(uTime * 1.15 + h);
      float ring = abs(length(f + (h - 0.5) * 0.3) - age * 0.46);
      rim = max(rim, puddle * uRain * (1.0 - smoothstep(0.02, 0.06, ring)) * (1.0 - age) * step(0.45, h) * 0.6);
    }
    vec3 normalW = normalize(vec3(wave.x, 1.0, wave.y));
    vec3 bounce = reflect(-view, normalW);
    float facing = 1.0 - max(dot(view, normalW), 0.0);
    vec3 mirror = uSky * (0.72 + 0.5 * clamp(bounce.y, 0.0, 1.0)) + uGlow * smoothstep(0.35, 0.85, texture2D(uNoise, vec2(rp.x * 0.05, rp.y * 0.008) + wave * 0.12).g);
    float glint = pow(max(dot(bounce, uSunDir), 0.0), 48.0);
    road = mix(road, mirror, puddle * (0.5 + 0.4 * facing));
    road += rim * 0.2 * (uSky + 0.25) + puddle * glint * 0.5;

    // Ice: pale glassy patches with white fracture lines.
    float iceShape = (1.0 - n.r) * 0.92 + detail * 0.08;
    float iceEdge = mix(0.9, 0.645, uIce);
    float ice = smoothstep(iceEdge, iceEdge + 0.03, iceShape) * step(0.02, uIce);
    float crack = 1.0 - smoothstep(0.0, 0.022, abs(texture2D(uNoise, rp * 0.075).g - 0.5));
    float iceRim = ice * (1.0 - smoothstep(iceEdge + 0.03, iceEdge + 0.06, iceShape));
    vec3 iceColor = mix(vec3(0.42, 0.66, 0.82), uSky, 0.3) * (0.5 + 0.5 * uDay) + glint * 0.6;
    road = mix(road, iceColor, ice * 0.66);
    road += (iceRim * 0.16 + ice * crack * 0.2) * (0.45 + 0.55 * uDay);
    gl_FragColor.rgb = road;
  }`;

export class RoadWeather {
  wet = 0;
  ice = 0;
  private readonly uniforms = {
    uNoise: { value: createNoiseTexture() },
    uWet: { value: 0 },
    uIce: { value: 0 },
    uRain: { value: 0 },
    uTime: { value: 0 },
    uDay: { value: 1 },
    uSky: { value: new THREE.Color('#9fb7cf') },
    uGlow: { value: new THREE.Color(0, 0, 0) },
    uSunDir: { value: new THREE.Vector3(0.5, 0.76, 0.4).normalize() },
  };

  apply(material: THREE.MeshLambertMaterial): void {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = `varying vec3 vRoadPos;\n${shader.vertexShader.replace('#include <begin_vertex>', VERTEX)}`;
      shader.fragmentShader = `varying vec3 vRoadPos;
uniform sampler2D uNoise; uniform float uWet; uniform float uIce; uniform float uRain; uniform float uTime; uniform float uDay;
uniform vec3 uSky; uniform vec3 uGlow; uniform vec3 uSunDir;
${shader.fragmentShader.replace('#include <opaque_fragment>', FRAGMENT)}`;
    };
  }

  /** Surface state a weather settles to. Melting snow leaves the road damp. */
  static target(weather: WeatherMood, snow: number): { wet: number; ice: number } {
    if (weather === 'rain') return { wet: 1, ice: 0 };
    const ice = weather === 'snow_heavy' ? 1 : weather === 'snow_light' ? 0.7 : weather === 'ayaz' ? 0.8 : 0;
    return { wet: ice > 0 ? 0.3 : snow > 0.04 ? 0.6 : 0, ice };
  }

  setLight(sky: THREE.Color, nightFactor: number): void {
    this.uniforms.uDay.value = 1 - nightFactor;
    this.uniforms.uSky.value.copy(sky).lerp(new THREE.Color('#ffffff'), 0.18 * (1 - nightFactor));
    // Lit windows and street lamps shimmer in puddles after dark.
    this.uniforms.uGlow.value.set('#ffb84d').multiplyScalar(Math.max(0, nightFactor - 0.2) * 0.75);
  }

  snap(weather: WeatherMood, snow: number): void {
    Object.assign(this, RoadWeather.target(weather, snow));
    this.push(weather, 0);
  }

  update(weather: WeatherMood, snow: number, dt: number, elapsedSec: number): void {
    const goal = RoadWeather.target(weather, snow);
    const ease = (from: number, to: number, rate: number) => from + Math.max(-rate * dt, Math.min(rate * dt, to - from));
    this.wet = ease(this.wet, goal.wet, goal.wet > this.wet ? 0.09 : 0.03);
    this.ice = ease(this.ice, goal.ice, 0.05);
    this.push(weather, elapsedSec);
  }

  private push(weather: WeatherMood, elapsedSec: number): void {
    this.uniforms.uWet.value = this.wet;
    this.uniforms.uIce.value = this.ice;
    this.uniforms.uRain.value = weather === 'rain' ? 1 : 0;
    this.uniforms.uTime.value = elapsedSec % 600;
  }
}
