// What makes a surface read as cloth, leather, wood or metal. All of it is worked out per
// pixel from the piece's own coordinates, so there are no texture files to download.
import type { MeshPhongMaterial } from 'three'

export type Finish = 'plain' | 'soft' | 'weave' | 'knit' | 'fluff' | 'leather' | 'wood' | 'straw' | 'metal' | 'gloss'

// h: height of the grain, tint: how it shades the colour. p is in scene units.
const GRAIN: Record<Finish, string> = {
  plain: 'float n = noise(p * 26.); h = n * .12; tint = .95 + n * .1;',
  soft: 'float n = noise(p * 42.), m = noise(p * 11.); h = n * .35; tint = .9 + n * .1 + m * .1;',
  weave: 'vec3 w = sin(p * 150.); float t = (w.x * w.y + w.y * w.z + w.z * w.x) / 3.; float m = noise(p * 9.); h = t * .5; tint = .93 + t * .12 + (m - .5) * .14;',
  knit: 'float col = abs(p.x) + abs(p.z) * .9; float rib = abs(fract(col * 9.) - .5) * 2.; float loop = abs(fract(p.y * 13. + rib * .55) - .5) * 2.; h = (1. - rib * rib) * 1.1 + loop * .55; tint = .72 + .26 * (1. - rib) + .14 * loop;',
  fluff: 'float n = noise(p * 58.), m = noise(p * 21.); h = (n + m) * 1.1; tint = .8 + n * .26 + m * .12;',
  leather: 'float n = noise(p * 34.), m = noise(p * 80.), big = noise(p * 6.); float crease = 1. - abs(n * 2. - 1.); h = crease * .65 + m * .22; tint = .8 + big * .3 + crease * .08;',
  wood: 'float ring = fract(length(p.xz + vec2(noise(p * 3.) * .25, p.y * .06)) * 14.); float grain = noise(vec3(p.x * 70., p.y * 7., p.z * 70.)); h = grain * .35 + ring * .12; tint = .74 + .26 * smoothstep(0., .7, ring) + grain * .22;',
  straw: 'vec2 q = vec2(atan(p.x, p.z) * 14., (length(p.xz) + p.y) * 17.); vec2 cell = floor(q), f = fract(q) - .5; float over = mod(cell.x + cell.y, 2.); float strand = over > .5 ? 1. - abs(f.y) * 2. : 1. - abs(f.x) * 2.; h = strand * 1.2; tint = .66 + .42 * strand + noise(p * 30.) * .12;',
  metal: 'float n = noise(vec3(p.x * 9., p.y * 90., p.z * 9.)), m = noise(p * 14.); h = n * .08 + m * .1; tint = .9 + m * .16;',
  gloss: 'h = noise(p * 30.) * .035;',
}
// how much the surroundings show in it, and how much light catches its fuzz
const LOOK: Record<Finish, [mirror: number, fuzz: number, bump: number]> = {
  plain: [.1, .1, .006], soft: [0, .45, .008], weave: [.02, .3, .006], knit: [0, .28, .016], fluff: [0, .7, .016],
  leather: [.16, .08, .01], wood: [.14, .04, .006], straw: [.06, .14, .012], metal: [1, 0, .004], gloss: [.55, 0, .003],
}

const COMMON = `
varying vec3 vGrain;
float hash13(vec3 q){ q = fract(q * .1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z); }
/* a little studio: bright ceiling, darker floor and two soft boxes */
vec3 studio(vec3 r){
  vec3 c = mix(vec3(.05, .09, .075), vec3(.42, .5, .47), smoothstep(-.5, .05, r.y));
  c = mix(c, vec3(1.05, 1.1, 1.08), smoothstep(.15, .9, r.y));
  c += vec3(2.3, 2.15, 1.9) * smoothstep(.84, .97, dot(r, vec3(.47, .56, .68)));
  c += vec3(.8, 1.15, 1.05) * smoothstep(.86, .98, dot(r, vec3(-.86, .2, .46)));
  return c;
}`

/** Gives a material its grain, its reflections and a soft light round the edges. */
export function finish<T extends MeshPhongMaterial>(m: T, kind: Finish): T {
  const [mirror, fuzz, bump] = LOOK[kind]
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vGrain;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      // scaled balls keep the same grain size as everything else
      '#include <begin_vertex>\nvGrain = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));')
    shader.fragmentShader = COMMON + '\n' + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
float h = 0., tint = 1.;
{ vec3 p = vGrain; ${GRAIN[kind]} }
// detail finer than a pixel would only shimmer, so it fades out
float fine = 1. - smoothstep(.012, .05, length(fwidth(vGrain)));
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  vec3 slope = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * ${bump.toFixed(4)} * fine;
  normal = normalize(abs(det) * normal - slope); }
diffuseColor.rgb *= mix(1., tint, .35 + .65 * fine);`)
      .replace('#include <opaque_fragment>', `
{ vec3 eye = normalize(vViewPosition);
  float edge = pow(1. - clamp(dot(normal, eye), 0., 1.), 3.);
  outgoingLight += vec3(.1, .15, .13) * edge + (diffuseColor.rgb * .7 + .16) * edge * ${fuzz.toFixed(3)};
  ${mirror ? `vec3 sky = studio(normalize(inverseTransformDirection(reflect(-eye, normal), viewMatrix)));
  ${kind === 'metal' ? 'outgoingLight = outgoingLight * .28 + sky * (diffuseColor.rgb * .82 + edge * .35);' : `outgoingLight += sky * ${mirror.toFixed(3)} * (.09 + .8 * edge);`}` : ''}
}
#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => `finish-${kind}`
  return m
}
