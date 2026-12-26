import { LEVEL_HEIGHT, HEX_SIZE } from "@aoh/rules";
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  MeshPhysicalMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderChunk,
  type Material,
} from "three";
import { HEX_GAP } from "./scale";
import { SHARP, tileArt, tileNormals, type Surface } from "./tileArt";

/**
 * One level of a hex stack: a six-sided prism whose index is ordered so that a material array
 * draws it in two calls, the sides and bottom with the first material and the top with the second.
 */
export function tileGeometry(): BufferGeometry {
  const g = new CylinderGeometry(HEX_SIZE * HEX_GAP, HEX_SIZE * HEX_GAP, LEVEL_HEIGHT, 6);
  const index = g.getIndex()!;
  const [sides, top, bottom] = g.groups as [{ start: number; count: number }, { start: number; count: number }, { start: number; count: number }];
  const src = index.array;
  const order: number[] = [];
  for (const part of [sides, bottom, top]) for (let i = part.start; i < part.start + part.count; i++) order.push(src[i]!);
  g.setIndex(order);
  g.clearGroups();
  g.addGroup(0, sides.count + bottom.count, 0);
  g.addGroup(sides.count + bottom.count, top.count, 1);
  return g;
}

/**
 * The detailed tiles' plastic is darkened a little, since the board's lights are brighter than
 * the light the textures were painted for.
 */
const TINT = new Color(0.86, 0.86, 0.86);

/**
 * The clock that moves water and lava at high quality, in seconds. `FlowClock` in `BoardScene`
 * winds it on while the board shows either; every flowing material reads it.
 */
export const FLOW_TIME = { value: 0 };

/** The terrains that move at high quality. */
export const FLOWING_TERRAIN: ReadonlySet<string> = new Set(["water", "lava"]);

/**
 * How each flowing terrain moves, in GLSL, from the point's place on the board (`aohW`, world x and z)
 * and the time (`aohT`): `aohShift` slides the painting about (texture units), and `aohGlow` scales
 * the glow. Positions on the board, not on the tile, drive it, so neighbouring tiles move together
 * whichever way their pictures are turned.
 */
const FLOWS: Record<string, string> = {
  // Ripples: a slow swell with a quicker shimmer on top.
  water: `
    aohShift = 0.018 * vec2(sin(aohW.x * 1.7 + aohW.y * 0.6 + aohT * 1.3), cos(aohW.y * 1.9 - aohW.x * 0.5 + aohT * 1.1))
             + 0.008 * vec2(sin(aohW.y * 4.3 + aohT * 2.4), cos(aohW.x * 3.7 + aohT * 2.0));
    aohGlow = 1.0;`,
  // Lava heaves and churns: the crust slides one way and back, its cracks boil, and waves of heat roll
  // across the pool, so the glow swells to half again as bright and sinks to half.
  lava: `
    aohShift = 0.03 * vec2(sin(aohW.x * 0.7 + aohT * 0.6), cos(aohW.y * 0.6 + aohT * 0.5))
             + 0.01 * vec2(sin(aohW.y * 3.1 + aohT * 2.2), cos(aohW.x * 2.7 + aohT * 1.9));
    float aohWave = 0.5 + 0.5 * sin(aohT * 1.8 - aohW.x * 0.9 - aohW.y * 0.5);
    float aohFlicker = 0.5 + 0.5 * sin(aohT * 5.3 + aohW.x * 4.1 + aohW.y * 3.3);
    aohGlow = 0.5 + 1.0 * aohWave + 0.2 * aohFlicker;`,
};

/**
 * A flowing terrain's shaders, edited so the painting slides and the glow breathes: the vertex
 * shader passes on each point's place on the board, and the fragment shader moves every texture
 * look-up by `aohShift` and scales the glow by `aohGlow`. Null for a terrain that does not flow.
 * Pure, so a test can check the edits still find their places in three.js's own shaders.
 */
export function flowShaders(terrainId: string, vertexShader: string, fragmentShader: string): { vertexShader: string; fragmentShader: string } | null {
  const flow = FLOWS[terrainId];
  if (!flow) return null;
  const uv = (chunk: string) => chunk.replace(/v(Map|NormalMap|BumpMap|EmissiveMap)Uv\b/g, "(v$1Uv + aohShift)");
  return {
    vertexShader: vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vAohWorld;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 aohAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          aohAt = instanceMatrix * aohAt;
        #endif
        vAohWorld = (modelMatrix * aohAt).xz;`,
      ),
    fragmentShader: fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uAohTime;\nvarying vec2 vAohWorld;\nvec2 aohShift;\nfloat aohGlow;")
      .replace("void main() {", `void main() {\n  vec2 aohW = vAohWorld; float aohT = uAohTime;${flow}`)
      .replace("#include <map_fragment>", uv(ShaderChunk.map_fragment))
      .replace("#include <bumpmap_pars_fragment>", uv(ShaderChunk.bumpmap_pars_fragment))
      .replace("#include <normal_fragment_maps>", uv(ShaderChunk.normal_fragment_maps))
      .replace("#include <emissivemap_fragment>", `${uv(ShaderChunk.emissivemap_fragment)}\n  totalEmissiveRadiance *= aohGlow;`),
  };
}

/** Make a material move as its terrain flows (`flowShaders`), on the clock `FLOW_TIME`. */
function flowing(material: MeshPhysicalMaterial, terrainId: string): void {
  if (!FLOWS[terrainId]) return;
  material.onBeforeCompile = (shader) => {
    const edited = flowShaders(terrainId, shader.vertexShader, shader.fragmentShader);
    if (!edited) return;
    shader.uniforms.uAohTime = FLOW_TIME;
    shader.vertexShader = edited.vertexShader;
    shader.fragmentShader = edited.fragmentShader;
  };
  material.customProgramCacheKey = () => `aoh-flow-${terrainId}`;
}

const cache = new Map<string, Material[] | null>();

/**
 * The detailed look's [sides, top] materials for a terrain, or null for a terrain with no art.
 * At high quality (`high`) the textures are painted at twice the size, the relief is a normal map
 * that catches the key light, and water and lava move (`FLOW_TIME`).
 */
export function detailedMaterials(terrainId: string, anisotropy: number, high = false): Material[] | null {
  const id = `${terrainId}:${high ? "high" : "low"}`;
  if (cache.has(id)) return cache.get(id)!;
  const k = high ? SHARP : 1;
  const art = tileArt(terrainId, k);
  if (!art) {
    cache.set(id, null);
    return null;
  }
  const texture = (canvas: HTMLCanvasElement, color: boolean, around: boolean) => {
    const t = new CanvasTexture(canvas);
    if (color) t.colorSpace = SRGBColorSpace;
    t.anisotropy = anisotropy;
    // The side texture goes once round each of the six faces.
    if (around) {
      t.wrapS = RepeatWrapping;
      t.repeat.set(6, 1);
    }
    return t;
  };
  const make = (s: Surface, around: boolean) => {
    const relief = high
      ? { normalMap: texture(tileNormals(terrainId, around ? "side" : "top"), false, around) }
      : { bumpMap: texture(s.height, false, around), bumpScale: around ? art.finish.bump * 0.4 : art.finish.bump };
    const m = new MeshPhysicalMaterial({
      color: TINT,
      map: texture(s.color, true, around),
      ...relief,
      roughness: art.finish.roughness,
      metalness: 0,
      clearcoat: art.finish.clearcoat,
      clearcoatRoughness: 0.35,
      // Lava's cracks give off their own light.
      ...(s.glowing ? { emissive: new Color(0xffffff), emissiveMap: texture(s.glow, true, around), emissiveIntensity: 1.2 } : {}),
      // Pushed back a little, so the outlines drawn on the tile's edges stay on top.
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    if (high) flowing(m, terrainId);
    return m;
  };
  const materials = [make(art.side, true), make(art.top, false)];
  cache.set(id, materials);
  return materials;
}
