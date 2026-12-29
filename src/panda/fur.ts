// Shell fur: each furry part is drawn many times, a little further out each time,
// and the fragment shader keeps only the pixels that belong to a strand.
import { BufferAttribute, BufferGeometry, Color, InstancedBufferGeometry, Mesh, ShaderMaterial, SkinnedMesh, Vector2, Vector3 } from 'three'

export interface Paint { color: Color; len: number }
export type Painter = (p: Vector3) => Paint

const vertexShader = /* glsl */`
attribute vec3 tint;
attribute float furLen;
attribute float face, belly, ink;
varying float vInk;
uniform float uLayers, uLength, uTime, uBreath, uRidge;
varying float vLeg;
uniform vec2 uBrowL, uBrowR;
#include <skinning_pars_vertex>
varying float vShade;
varying vec3 vTint, vNormal, vObjNormal, vView, vRoot;
varying float vT, vLen;

void main() {
  float t = float(gl_InstanceID) / (uLayers - 1.0);
  vec3 objectNormal = normalize(normal);
  vec3 transformed = position + objectNormal * uBreath * belly;

  // the brow is part of the skin: a soft ridge of fur that rises, drops and tilts
  vShade = 0.0;
  if (face > 0.0) {
    vec2 at = position.xy - vec2(0.0, 2.48);
    float side = at.x < 0.0 ? -1.0 : 1.0;
    vec2 lift = side < 0.0 ? uBrowL : uBrowR;
    vec2 a = vec2(0.24 * side, 0.45), b = vec2(0.64 * side, 0.36), ab = b - a;
    float s = clamp(dot(at - a, ab) / dot(ab, ab), 0.0, 1.0);
    vec2 away = at - a - ab * s;
    float g = face * exp(-dot(away, away) / 0.019);
    float off = mix(lift.x, lift.y, s);
    transformed.y += off * g * 1.25;
    transformed += objectNormal * uRidge * 1.2 * g;
    float below = (away.y + 0.09 - off) / 0.055;
    vShade = face * exp(-below * below - away.x * away.x / 0.01) * uRidge * 5.0;
  }

  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec3 n = normalize(objectNormal);
  vec3 down = vec3(0.0, -1.0, 0.0);
  vec3 comb = down - n * dot(down, n);
  float len = uLength * furLen;
  vec3 p = transformed + n * len * t + comb * len * t * t * 0.8;
  p.x += sin(uTime * 1.7 + position.y * 5.0 + position.z * 3.0) * len * t * t * 0.14;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vNormal = normalize(mat3(modelMatrix) * n);
  vObjNormal = n;
  vView = normalize(cameraPosition - world.xyz);
  vRoot = position;
  // only the skinned coat has legs that shoes can cover
  #ifdef USE_SKINNING
    vLeg = position.y;
  #else
    vLeg = 100.0;
  #endif
  vT = t;
  vTint = tint;
  vInk = ink;
  vLen = furLen;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragmentShader = /* glsl */`
uniform float uDensity, uShoe;
varying float vLeg;
varying vec3 vTint, vNormal, vObjNormal, vView, vRoot;
varying float vT, vLen, vShade, vInk;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

void main() {
  // the strand lattice is tipped over, so it never lines up into rows of squares on screen
  mat3 tip = mat3(0.80, 0.36, -0.48, -0.60, 0.48, -0.64, 0.0, 0.80, 0.60);
  vec3 g = tip * vRoot * uDensity;
  vec3 cell = floor(g);
  float h = hash(cell);
  if (vT > 0.0) {
    // hair does not stick out through the side of a boot
    if (vInk > 0.5 && vLeg < uShoe) discard;
    float lock = hash(floor(vRoot * 13.0) + 3.0);
    float height = 0.44 + 0.36 * h + 0.2 * lock;
    if (vLen < 0.03 || vT > height) discard;
    vec3 jitter = vec3(hash(cell + 7.0), hash(cell + 13.0), hash(cell + 29.0)) - 0.5;
    vec3 f = fract(g) - 0.5 - jitter * 0.45;
    vec3 along = tip * vObjNormal;
    f -= along * dot(f, along);
    if (length(f) > 0.8 * (1.0 - vT / height) + 0.11) discard;
  }

  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  vec3 key = normalize(vec3(0.35, 0.65, 0.75));
  float wrap = clamp((dot(N, key) + 0.5) / 1.5, 0.0, 1.0);
  vec3 sky = vec3(0.40, 0.47, 0.49), ground = vec3(0.15, 0.22, 0.21);
  vec3 light = mix(ground, sky, N.y * 0.5 + 0.5) + vec3(0.70, 0.62, 0.49) * wrap * wrap * (1.5 - 0.5 * wrap);
  float ao = mix(0.66, 1.09, sqrt(vT));
  // black or white per hair, never a grey smear; the white next to it sits in a soft shadow
  float black = step(0.5, vInk + (hash(cell + 41.0) - 0.5) * 0.2);
  vec3 coat = mix(vTint * (1.0 - 0.22 * smoothstep(0.05, 0.5, vInk)), vec3(0.0082, 0.012, 0.0108), black);
  // strand to strand differences show at the tips, not as squares on the skin underneath
  float grain = mix(1.0, 0.9 + 0.2 * hash(cell + 3.0), smoothstep(0.0, 0.3, vT));
  vec3 color = coat * grain * light * ao * (1.0 - min(vShade, 0.36));

  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);
  vec3 mint = vec3(0.27, 0.54, 0.35), pale = vec3(0.50, 0.68, 0.53);
  vec3 rim = mint * clamp(dot(N, normalize(vec3(-1.0, 0.25, -0.1))), 0.0, 1.0)
           + pale * clamp(dot(N, normalize(vec3(1.0, 0.0, -0.1))), 0.0, 1.0);
  color += rim * fresnel * (0.3 + 0.9 * vT);

  // a soft sheen on the tips, strongest where the moonlight grazes them
  float sheen = pow(clamp(dot(N, normalize(key + V)), 0.0, 1.0), 14.0);
  color += vec3(0.07, 0.08, 0.074) * sheen * vT;
  // black fur catches a cool shine, so arms and legs keep their round shape
  color += black * vec3(0.016, 0.027, 0.026) * vT * (pow(clamp(dot(N, normalize(key + V)), 0.0, 1.0), 4.0) + 0.6 * fresnel);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`

const to = new Vector2()

export class Fur {
  readonly material: ShaderMaterial
  private readonly shells: InstancedBufferGeometry[] = []

  constructor(private layers: number) {
    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uLayers: { value: layers }, uLength: { value: .105 }, uTime: { value: 0 }, uDensity: { value: 50 }, uShoe: { value: -10 },
        uBreath: { value: 0 }, uRidge: { value: .03 }, uBrowL: { value: new Vector2() }, uBrowR: { value: new Vector2() },
      },
    })
  }

  get count() { return this.layers }

  setLayers(n: number) {
    this.layers = n
    this.material.uniforms.uLayers!.value = n
    for (const s of this.shells) s.instanceCount = n
  }

  tick(time: number) { this.material.uniforms.uTime!.value = time }

  /** Moves the brows: each side is [inner end, outer end] up or down, `ridge` how far they stand out. */
  brows(left: readonly [number, number], right: readonly [number, number], ridge: number, k: number) {
    const u = this.material.uniforms
    ;(u.uBrowL!.value as Vector2).lerp(to.set(...left), k)
    ;(u.uBrowR!.value as Vector2).lerp(to.set(...right), k)
    u.uRidge!.value += (ridge - u.uRidge!.value) * k
  }

  breathe(amount: number) { this.material.uniforms.uBreath!.value = amount }

  /** Turns a plain geometry into a furry mesh, coloured and groomed by `paint`. */
  grow(source: BufferGeometry, paint: Painter) {
    const position = source.getAttribute('position')
    const tint = new Float32Array(position.count * 3), len = new Float32Array(position.count)
    const p = new Vector3()
    for (let i = 0; i < position.count; i++) {
      const c = paint(p.fromBufferAttribute(position, i))
      tint.set([c.color.r, c.color.g, c.color.b], i * 3)
      len[i] = c.len
    }
    const g = new InstancedBufferGeometry()
    g.setIndex(source.getIndex())
    g.setAttribute('position', position)
    g.setAttribute('normal', source.getAttribute('normal'))
    g.setAttribute('tint', new BufferAttribute(tint, 3))
    g.setAttribute('furLen', new BufferAttribute(len, 1))
    g.instanceCount = this.layers
    g.computeBoundingSphere()
    this.shells.push(g)
    const mesh = new Mesh(g, this.material)
    mesh.frustumCulled = false
    return mesh
  }

  /** The single skinned coat: its geometry already carries colour, fur length and weights. */
  coat(source: BufferGeometry) {
    const g = new InstancedBufferGeometry()
    g.setIndex(source.getIndex())
    for (const [name, attribute] of Object.entries(source.attributes)) g.setAttribute(name, attribute)
    g.instanceCount = this.layers
    this.shells.push(g)
    const mesh = new SkinnedMesh(g, this.material)
    mesh.frustumCulled = false
    return mesh
  }
}
