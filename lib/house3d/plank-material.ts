/**
 * Подът от истински дъски в 3D къщата (DECISIONS Фаза 5 №15). Същата наредба като във визуализатора
 * (`lib/visualizer/renderer.ts`): ред по ред, отместени челни фуги, случайно парче от атласа за всяка дъска,
 * понякога завъртяно на 180°, плавен преход между парчета. Разликата: тук мястото върху пода идва направо от
 * 3D модела (метри → мм), а светлината и изпеченото засенчване са от материала на three.js.
 */
import { ClampToEdgeWrapping, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, type MeshStandardMaterial, NearestFilter, RGBAFormat, SRGBColorSpace, type Texture } from "three";
import type { FloorPlanks } from "@/lib/visualizer/types";

const MAX_PIECES = 64;

const PARS = /* glsl */ `
uniform sampler2D uAtlas;
uniform sampler2D uPieces;
uniform vec2 uAtlasSize;
uniform float uW;
uniform float uL;
uniform float uMmPerPx;
uniform int uCount;
uniform float uPieceLen[${MAX_PIECES}];
uniform float uAngle;
uniform float uSeed;
varying vec2 vFloorMm;

float plankHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.13) * 43758.5453); }
vec4 plankPiece(int i) { return texelFetch(uPieces, ivec2(i, 0), 0); }
// цвят от парче i: x мм по дължината, t мм напречно (0..uW)
vec3 plankSample(int i, float x, float t, vec2 gx, vec2 gy) {
  vec4 p = plankPiece(i);
  vec2 px = vec2(p.x + clamp(x / uMmPerPx, 0.5, p.z - 0.5), p.y + clamp(t / uW * p.w, 0.5, p.w - 0.5));
  return textureGrad(uAtlas, px / uAtlasSize, gx, gy).rgb;
}
vec3 plankColor() {
  vec2 ut = uAngle > 45.0 ? vec2(vFloorMm.y, vFloorMm.x) : vFloorMm;
  float u = ut.x, t = ut.y;
  float row = floor(t / uW);
  float tr = t - row * uW;
  float off = fract(row * 0.618034 + plankHash(vec2(row, 3.1)) * 0.3) * uL;
  float k = floor((u + off) / uL);
  float ul = u + off - k * uL;
  vec2 dux = dFdx(ut), duy = dFdy(ut);
  vec2 gx = vec2(dux.x / uMmPerPx, dux.y / uW * plankPiece(0).w) / uAtlasSize;
  vec2 gy = vec2(duy.x / uMmPerPx, duy.y / uW * plankPiece(0).w) / uAtlasSize;
  float h0 = plankHash(vec2(row, k));
  bool flip = plankHash(vec2(k, row) + 7.7) > 0.5;
  float x = flip ? uL - ul : ul;
  float tt = flip ? uW - tr : tr;
  int idx = int(floor(h0 * float(uCount))) % uCount;
  float len = uPieceLen[idx];
  float start = plankHash(vec2(row, k) + 1.3) * max(0.0, len - uL);
  float pos = start + x;
  float remain = uL - x;
  const float BLEND = 60.0;
  vec3 albedo = vec3(0.0);
  for (int s = 0; s < 24; s++) {
    if (pos < len) {
      albedo = plankSample(idx, pos, tt, gx, gy);
      float left = len - pos;
      if (left < BLEND && remain > left) {
        int nxt = int(floor(plankHash(vec2(row, k) + float(s) + 9.1) * float(uCount))) % uCount;
        vec3 b = plankSample(nxt, BLEND - left, tt, gx, gy);
        albedo = mix(b, albedo, smoothstep(0.0, BLEND, left));
      }
      break;
    }
    pos -= len - BLEND;
    idx = int(floor(plankHash(vec2(row, k) + float(s) + 9.1) * float(uCount))) % uCount;
    len = uPieceLen[idx];
  }
  // фугите: тънка тъмна линия по ръба на дъската, изгладена според размера на пиксела в мм
  float fw = max(fwidth(u), fwidth(t)) * 0.75 + 0.35;
  float dSide = min(tr, uW - tr);
  float dEnd = min(ul, uL - ul);
  float seam = (1.0 - smoothstep(0.0, fw, dSide)) * 0.42 + (1.0 - smoothstep(0.0, fw, dEnd)) * 0.42;
  return albedo * (1.0 - clamp(seam, 0.0, 0.55));
}
`;

/** Атласът за шейдъра: ред 0 е горе (както във визуализатора), sRGB, с mipmap */
export function prepareAtlas(t: Texture, anisotropy: number): Texture {
  t.flipY = false;
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/**
 * Материал за пода: копие на материала от модела (със същото изпечено засенчване), но цветът идва от дъските.
 * angle: 0 = дъските са по оста x на къщата (ширината на стаята), 90 = в дълбочина.
 */
export function plankMaterial(base: MeshStandardMaterial, floor: FloorPlanks, atlas: Texture, opts: { angle: 0 | 90; seed: number }): MeshStandardMaterial {
  const n = Math.min(MAX_PIECES, floor.pieces.length);
  const data = new Float32Array(n * 4);
  floor.pieces.slice(0, n).forEach((p, i) => data.set([p.x, p.y, p.w, p.h], i * 4));
  const pieces = new DataTexture(data, n, 1, RGBAFormat, FloatType);
  pieces.minFilter = pieces.magFilter = NearestFilter;
  pieces.needsUpdate = true;
  const lens = new Float32Array(MAX_PIECES);
  floor.pieces.slice(0, n).forEach((p, i) => (lens[i] = p.lengthMm));

  const m = base.clone();
  m.name = `${base.name}:planks`;
  m.map = null;
  m.color.set(0xffffff);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uAtlas: { value: atlas },
      uPieces: { value: pieces },
      uAtlasSize: { value: floor.atlasSize },
      uW: { value: floor.widthMm },
      uL: { value: floor.lengthMm },
      uMmPerPx: { value: floor.mmPerPx },
      uCount: { value: n },
      uPieceLen: { value: lens },
      uAngle: { value: opts.angle },
      uSeed: { value: opts.seed },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vFloorMm;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  { vec4 wp = modelMatrix * vec4(position, 1.0); vFloorMm = vec2(wp.x, -wp.z) * 1000.0; }");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${PARS}`)
      .replace("#include <map_fragment>", "diffuseColor.rgb *= plankColor();");
  };
  // един и същ шейдър за всички подове; различни са само стойностите
  m.customProgramCacheKey = () => "m2-planks";
  m.userData.dispose = () => pieces.dispose();
  m.needsUpdate = true;
  return m;
}
