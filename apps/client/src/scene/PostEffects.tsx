import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Color, DepthTexture, HalfFloatType, Vector2, WebGLRenderTarget, type ColorRepresentation } from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { useDisplay, useGraphics } from "../settings";

/**
 * The board's post-processing at High in the detailed look: ambient occlusion, soft shadows where
 * figures, scenery and raised tiles meet the ground; and bloom, a gentle glow round the brightest
 * things. Only what is brighter than white glows: lava's cracks, and the markers that ask for it
 * with `useGlow` (selection rings and arrow, glyph runes, the move outline). Low and the classic
 * look draw straight to the screen as before.
 */
export function usePostEffects(): boolean {
  const high = useGraphics() === "high";
  const detailed = useDisplay().tiles === "detailed";
  return high && detailed;
}

/** How much brighter than white a glowing marker is drawn while bloom is on: what is over 1 glows. */
export const GLOW = 2.2;

/** The factor for a glowing marker's colour: `GLOW` while the board blooms, else 1 (drawn as before). */
export function useGlow(): number {
  return usePostEffects() ? GLOW : 1;
}

/** A colour made `glow` times brighter (in linear light), for a marker that should bloom. */
export function glowing(color: ColorRepresentation, glow: number): Color {
  return new Color(color).multiplyScalar(glow);
}

/** Bloom: how strong, how wide and from how bright (linear light; white is 1). */
const BLOOM = { strength: 0.45, radius: 0.35, threshold: 1.05 } as const;
/** Ambient occlusion: how far it reaches (world units; a hex is 2 across) and how dark it gets. */
const AO = { radius: 0.5, thickness: 1, distanceExponent: 1.5, samples: 8, blend: 0.85 } as const;

/**
 * Ambient occlusion worked out at half the screen's resolution and smoothed back up when it is
 * blended in: it is soft anyway, and that makes it about four times cheaper, which matters most
 * where the graphics card is slow or missing.
 */
class HalfGTAOPass extends GTAOPass {
  override setSize(width: number, height: number): void {
    super.setSize(Math.max(1, Math.round(width / 2)), Math.max(1, Math.round(height / 2)));
  }
}

/**
 * Takes over drawing the board (a frame callback with priority 1): the scene goes into an
 * anti-aliased half-float target with a depth texture, ambient occlusion works from that depth at
 * half resolution (normals rebuilt from it, so the scene is not drawn twice), bloom adds its glow, and the output
 * pass tone maps the result onto the screen. Each drawn frame adds about fifteen full-screen
 * passes and no scene draws. `renderer.info` counts the whole frame's draw calls, so the budget
 * stays true; its frame number goes up once a pass, so the test hook counts frames itself.
 */
export function PostEffects() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const passes = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(1, 1) });
    const composer = new EffectComposer(gl, target);
    // The scene is drawn into the composer's read buffer; ambient occlusion reads that buffer's depth.
    const drawn = composer.renderTarget2;
    composer.addPass(new RenderPass(scene, camera));
    const ao = new HalfGTAOPass(scene, camera, 1, 1, { depthTexture: drawn.depthTexture ?? undefined });
    ao.updateGtaoMaterial({ radius: AO.radius, thickness: AO.thickness, distanceExponent: AO.distanceExponent, samples: AO.samples, scale: 1 });
    ao.blendIntensity = AO.blend;
    composer.addPass(ao);
    composer.addPass(new UnrealBloomPass(new Vector2(1, 1), BLOOM.strength, BLOOM.radius, BLOOM.threshold));
    composer.addPass(new OutputPass());
    return { composer, drawn, target };
  }, [gl, scene, camera]);
  useEffect(() => {
    passes.composer.setPixelRatio(gl.getPixelRatio());
    passes.composer.setSize(size.width, size.height);
    invalidate();
  }, [passes, gl, size.width, size.height, invalidate]);
  useEffect(
    () => () => {
      passes.composer.dispose();
      passes.target.depthTexture?.dispose();
      passes.drawn.depthTexture?.dispose();
      invalidate();
    },
    [passes, invalidate],
  );
  useFrame((_, delta) => {
    const { composer, drawn } = passes;
    // Passes that swap buffers can leave the scene's buffer as the write buffer: put it back.
    if (composer.readBuffer !== drawn) composer.swapBuffers();
    // One count for the whole frame, as a frame drawn straight to the screen has.
    gl.info.autoReset = false;
    gl.info.reset();
    composer.render(delta);
  }, 1);
  useEffect(
    () => () => {
      gl.info.autoReset = true;
    },
    [gl],
  );
  return null;
}
