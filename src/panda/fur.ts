// Shell fur: each furry part is drawn many times, a little further out each time,
// and the fragment shader keeps only the pixels that belong to a strand.
import { BufferAttribute, BufferGeometry, Color, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three'

export interface Paint { color: Color; len: number }
export type Painter = (p: Vector3) => Paint

const vertexShader = /* glsl */`
attribute vec3 tint;
attribute float furLen;
uniform float uLayers, uLength, uTime;
varying vec3 vTint, vNormal, vObjNormal, vView, vRoot;
varying float vT, vLen;

void main() {
  float t = float(gl_InstanceID) / (uLayers - 1.0);
  vec3 n = normalize(normal);
  vec3 down = vec3(0.0, -1.0, 0.0);
  vec3 comb = down - n * dot(down, n);
  float len = uLength * furLen;
  vec3 p = position + n * len * t + comb * len * t * t * 0.8;
  p.x += sin(uTime * 1.7 + position.y * 5.0 + position.z * 3.0) * len * t * t * 0.14;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vNormal = normalize(mat3(modelMatrix) * n);
  vObjNormal = n;
  vView = normalize(cameraPosition - world.xyz);
  vRoot = position;
  vT = t;
  vTint = tint;
  vLen = furLen;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const fragmentShader = /* glsl */`
uniform float uDensity;
varying vec3 vTint, vNormal, vObjNormal, vView, vRoot;
varying float vT, vLen;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

void main() {
  vec3 g = vRoot * uDensity;
  vec3 cell = floor(g);
  float h = hash(cell);
  if (vT > 0.0) {
    float height = 0.5 + 0.5 * h;
    if (vLen < 0.03 || vT > height) discard;
    vec3 jitter = vec3(hash(cell + 7.0), hash(cell + 13.0), hash(cell + 29.0)) - 0.5;
    vec3 f = fract(g) - 0.5 - jitter * 0.45;
    f -= vObjNormal * dot(f, vObjNormal);
    if (length(f) > 0.74 * (1.0 - vT / height) + 0.13) discard;
  }

  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  vec3 key = normalize(vec3(0.35, 0.65, 0.75));
  float wrap = clamp((dot(N, key) + 0.5) / 1.5, 0.0, 1.0);
  vec3 sky = vec3(0.50, 0.54, 0.52), ground = vec3(0.25, 0.31, 0.28);
  vec3 light = mix(ground, sky, N.y * 0.5 + 0.5) + vec3(0.66, 0.61, 0.52) * wrap;
  float ao = mix(0.68, 1.05, vT);
  vec3 color = vTint * (0.9 + 0.2 * hash(cell + 3.0)) * light * ao;

  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);
  vec3 mint = vec3(0.27, 0.54, 0.35), pale = vec3(0.50, 0.68, 0.53);
  vec3 rim = mint * clamp(dot(N, normalize(vec3(-1.0, 0.25, -0.1))), 0.0, 1.0)
           + pale * clamp(dot(N, normalize(vec3(1.0, 0.0, -0.1))), 0.0, 1.0);
  color += rim * fresnel * (0.25 + 0.6 * vT);

  // a soft sheen on the tips, strongest where the moonlight grazes them
  float sheen = pow(clamp(dot(N, normalize(key + V)), 0.0, 1.0), 14.0);
  color += vec3(0.07, 0.08, 0.074) * sheen * vT;

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`

export class Fur {
  readonly material: ShaderMaterial
  private readonly shells: InstancedBufferGeometry[] = []

  constructor(private layers: number) {
    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uLayers: { value: layers }, uLength: { value: .105 }, uTime: { value: 0 }, uDensity: { value: 44 } },
    })
  }

  get count() { return this.layers }

  setLayers(n: number) {
    this.layers = n
    this.material.uniforms.uLayers!.value = n
    for (const s of this.shells) s.instanceCount = n
  }

  tick(time: number) { this.material.uniforms.uTime!.value = time }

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
}
