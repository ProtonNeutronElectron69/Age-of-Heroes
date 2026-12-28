import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
  type Object3D,
} from "three";
import { glowing } from "./glow";
import { pingAt, type PingPose } from "./pingMotion";

/**
 * What a ping looks like, in hex sizes about its spot: a faceted crystal, point down, in the
 * player's colour; ripples and a ring on the ground, all in one flat square; and at high graphics
 * quality a trail of light and a few sparks. Two draw calls at Low, four at High.
 */

/** The crystal's length and how wide it is at its shoulder. */
const LENGTH = 1.25;
const WIDTH = 0.3;
/** How far the ripples reach. */
const REACH = 2.3;
/** How far over the spot the ripples lie, clear of the ground. */
const CLEAR = 0.04;
const SPARKS = 18;

const crystalGeometry = new LatheGeometry(
  [
    [0, 0],
    [WIDTH, LENGTH * 0.68],
    [WIDTH * 0.62, LENGTH * 0.88],
    [0, LENGTH],
  ].map(([x, y]) => new Vector2(x, y)),
  6,
);
/** The trail's tube, one unit tall, narrowing to its top. */
const trailGeometry = new CylinderGeometry(0.05, 0.2, 1, 20, 1, true).translate(0, 0.5, 0);
const groundGeometry = new PlaneGeometry(2 * REACH, 2 * REACH).rotateX(-Math.PI / 2);

/** The sparks: each one's speed outwards and up is its `position`, its size and life its `look`. */
const sparkGeometry = (() => {
  const speed = new Float32Array(SPARKS * 3);
  const look = new Float32Array(SPARKS * 2);
  for (let i = 0; i < SPARKS; i++) {
    // Spread evenly round the spot, and unevenly in speed (steps of the golden ratio look random but never bunch).
    const uneven = (i * 0.618034) % 1;
    const angle = (i / SPARKS) * Math.PI * 2 + uneven;
    const out = 1.6 + 1.8 * uneven;
    speed.set([Math.cos(angle) * out, 1.8 + 2.2 * ((i * 0.381966) % 1), Math.sin(angle) * out], i * 3);
    look.set([0.2 + 0.14 * uneven, 0.5 + 0.4 * ((i * 0.754878) % 1)], i * 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(speed, 3));
  geometry.setAttribute("look", new BufferAttribute(look, 2));
  return geometry;
})();

/** The end of every ping shader: the colour as the screen (or the post-processing) wants it. */
const FINISH = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

const GROUND_VERTEX = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GROUND_FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  uniform vec3 uColor;
  uniform float uSince;
  uniform float uRing;
  uniform float uMoving;
  const float REACH = ${REACH.toFixed(2)};

  void main() {
    float d = length(vAt);
    float soft = fwidth(d);
    float light = 0.0;
    float core = 0.0;
    if (uMoving > 0.5 && uSince > 0.0) {
      // Three ripples, one after another: a crisp front with a soft wake behind it, thinning and slowing as it goes.
      for (int i = 0; i < 3; i++) {
        float u = (uSince - float(i) * 0.24) / 1.05;
        if (u <= 0.0 || u >= 1.0) continue;
        float front = REACH * 0.96 * (1.0 - pow(1.0 - u, 2.6));
        float behind = front - d;
        float wake = behind > 0.0 ? exp(-behind / mix(0.12, 0.3, u)) : 1.0 - smoothstep(0.0, 0.03 + soft, -behind);
        float line = 1.0 - smoothstep(0.02, 0.07 + soft, abs(behind));
        float fade = pow(1.0 - u, 1.4) * (1.0 - 0.22 * float(i));
        light = max(light, wake * fade * 0.9);
        core = max(core, line * fade);
      }
      // The flash of the landing.
      light = max(light, exp(-d * d * 3.0) * exp(-4.0 * uSince));
    }
    // The ring that stays round the spot, and a little light inside it.
    float ring = 1.0 - smoothstep(0.03, 0.05 + soft, abs(d - 0.62));
    light = max(light, uRing * max(ring, 0.35 * smoothstep(0.62, 0.0, d)));
    core = max(core, uRing * ring * 0.5);
    float alpha = max(light, core);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.7), alpha);
    ${FINISH}
  }
`;

const TRAIL_VERTEX = /* glsl */ `
  varying float vUp;
  varying float vFacing;
  void main() {
    vUp = position.y;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * vec3(normal.x, 0.0, normal.z));
    vFacing = abs(dot(n, normalize(view.xyz)));
    gl_Position = projectionMatrix * view;
  }
`;

const TRAIL_FRAGMENT = /* glsl */ `
  varying float vUp;
  varying float vFacing;
  uniform vec3 uColor;
  uniform float uLight;
  void main() {
    // Brightest at the crystal and along the middle, fading out to nothing at the top and the sides.
    float alpha = uLight * pow(1.0 - vUp, 1.5) * pow(vFacing, 2.0);
    gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.35 * vFacing * (1.0 - vUp)), alpha);
    ${FINISH}
  }
`;

const SPARK_VERTEX = /* glsl */ `
  attribute vec2 look;
  varying float vAlpha;
  uniform float uSince;
  uniform float uViewport;
  void main() {
    float u = uSince / look.y;
    vAlpha = u > 0.0 && u < 1.0 ? 1.0 - u * u : 0.0;
    // Thrown out and up, slowed by the air, and pulled back down.
    float run = (1.0 - exp(-2.2 * uSince)) / 2.2;
    vec3 at = vec3(position.x * run, max(0.05, position.y * uSince - 4.0 * uSince * uSince), position.z * run);
    vec4 view = modelViewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * view;
    float size = look.x * length(modelMatrix[0].xyz) * (1.0 - 0.5 * clamp(u, 0.0, 1.0));
    gl_PointSize = size * uViewport * projectionMatrix[1][1] * 0.5 / -view.z;
  }
`;

const SPARK_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  uniform vec3 uColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0 || vAlpha <= 0.0) discard;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.6 * (1.0 - d)), vAlpha * (1.0 - d * d));
    ${FINISH}
  }
`;

const shader = (vertexShader: string, fragmentShader: string, uniforms: Record<string, number>): ShaderMaterial =>
  new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uColor: { value: new Color() }, ...Object.fromEntries(Object.entries(uniforms).map(([name, value]) => [name, { value }])) },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });

/** One ping's drawing. `paint` sets its colours, `show` puts it as `pingAt` says. */
export class PingDrawing {
  readonly group = new Group();
  private readonly gem = new MeshStandardMaterial({ flatShading: true, roughness: 0.25, metalness: 0.1, transparent: true });
  private readonly ground = shader(GROUND_VERTEX, GROUND_FRAGMENT, { uSince: 0, uRing: 0, uMoving: 1 });
  private readonly light = shader(TRAIL_VERTEX, TRAIL_FRAGMENT, { uLight: 0 });
  private readonly spray = shader(SPARK_VERTEX, SPARK_FRAGMENT, { uSince: 0, uViewport: 720 });
  private readonly crystal = new Mesh(crystalGeometry, this.gem);
  private readonly ripples = new Mesh(groundGeometry, this.ground);
  private readonly trail = new Mesh(trailGeometry, this.light);
  private readonly sparks = new Points(sparkGeometry, this.spray);
  private high = false;

  constructor() {
    this.light.blending = AdditiveBlending;
    this.ripples.position.y = CLEAR;
    // The ripples lie under the rest, whatever the order they are drawn in.
    this.ripples.renderOrder = 10;
    this.trail.renderOrder = 11;
    this.crystal.renderOrder = 12;
    this.sparks.renderOrder = 13;
    this.sparks.frustumCulled = false;
    const parts: Object3D[] = [this.ripples, this.trail, this.crystal, this.sparks];
    for (const part of parts) {
      // The pointer looks through a ping, and another ping does not land on it.
      part.raycast = () => {};
      part.userData.aohPing = true;
      this.group.add(part);
    }
    this.group.visible = false;
  }

  /** The player's colour; `glow` while the board blooms, `high` for the trail and the sparks. */
  paint(color: string, glow: boolean, high: boolean): void {
    this.gem.color.set(color);
    this.gem.emissive.set(color);
    this.gem.emissiveIntensity = 0.7;
    for (const m of [this.ground, this.light, this.spray]) (m.uniforms.uColor!.value as Color).copy(glowing(color, glow));
    this.high = high;
  }

  /** `viewport`: the canvas's height in its own pixels, for the sparks' size. */
  show(pose: PingPose, viewport: number): void {
    const { crystal, trail } = this;
    const across = pose.size / Math.sqrt(pose.stretch);
    crystal.position.y = pose.lift;
    crystal.rotation.y = pose.turn;
    crystal.scale.set(across, pose.size * pose.stretch, across);
    this.gem.opacity = pose.alpha;
    this.ground.uniforms.uSince!.value = pose.since;
    this.ground.uniforms.uRing!.value = pose.ring;
    this.ground.uniforms.uMoving!.value = pose.moving ? 1 : 0;
    // The trail starts at the crystal's shoulder.
    const from = pose.lift + LENGTH * 0.5;
    const tall = pose.trailTop + LENGTH - from;
    trail.visible = this.high && pose.trail > 0 && tall > 0;
    if (trail.visible) {
      trail.position.y = from;
      trail.scale.set(1, tall, 1);
      this.light.uniforms.uLight!.value = pose.trail;
    }
    this.sparks.visible = this.high && pose.moving && pose.since > 0 && pose.since < 1;
    this.spray.uniforms.uSince!.value = pose.since;
    this.spray.uniforms.uViewport!.value = viewport;
  }

  /** A first frame with every part drawn but nothing to be seen, so the graphics card has it all ready before it moves. */
  warm(viewport: number): void {
    this.show(pingAt(0), viewport);
    this.trail.visible = this.sparks.visible = this.high;
  }

  dispose(): void {
    for (const m of [this.gem, this.ground, this.light, this.spray]) m.dispose();
  }
}

/**
 * Drawings kept from ping to ping. A graphics card has to prepare a drawing's shaders the first time,
 * which can hold up a frame; kept, they are ready for every later ping.
 */
export class PingPool {
  private readonly spare: PingDrawing[] = [];

  take(): PingDrawing {
    return this.spare.pop() ?? new PingDrawing();
  }

  /** In use (again): not to be handed to another ping. */
  hold(drawing: PingDrawing): void {
    const at = this.spare.indexOf(drawing);
    if (at >= 0) this.spare.splice(at, 1);
  }

  giveBack(drawing: PingDrawing): void {
    drawing.group.visible = false;
    this.spare.push(drawing);
  }

  dispose(): void {
    for (const d of this.spare.splice(0)) d.dispose();
  }
}
