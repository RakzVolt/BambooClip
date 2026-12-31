// The skeleton, and the unpacking of the one continuous skin (head, neck, torso, arms and
// legs) that skin.bake.ts generates at build time.
import { Bone, BufferAttribute, BufferGeometry, Skeleton, type Vector3 } from 'three'
import { v3 } from './shapes'

export const HEAD_AT = v3(0, 2.48, .1)
/** How far the standing panda is raised so that its soles meet the floor. */
export const LIFT = .76
/** Bind positions. Sides are -1 (viewer's left, the free arm) and 1 (the bamboo arm). */
export const JOINT = {
  hips: v3(0, .6, -.08), spine: v3(0, 1.0, -.08), chest: v3(0, 1.32, -.02), neck: v3(0, 1.6, .06), head: v3(0, 1.76, .1),
  shoulder: (s: number) => v3(s * .68, 1.52, .12), elbow: (s: number) => v3(s * 1.34, 1.43, .2), hand: (s: number) => v3(s * 2.0, 1.36, .28),
  hip: (s: number) => v3(s * .46, .6, -.06), knee: (s: number) => v3(s * .54, .05, .02), foot: (s: number) => v3(s * .58, -.46, .06),
}

/** Names of the bones, in skinning order. */
export const NAMES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'footL', 'legR', 'footR'] as const
export type BoneName = (typeof NAMES)[number]

function skeleton() {
  const bones = {} as Record<BoneName, Bone>, world = {} as Record<BoneName, Vector3>
  const add = (name: BoneName, at: Vector3, parent?: BoneName) => {
    const bone = new Bone()
    bone.name = name
    bone.position.copy(at)
    if (parent) { bone.position.sub(world[parent]); bones[parent].add(bone) }
    bones[name] = bone
    world[name] = at
  }
  add('hips', JOINT.hips)
  add('spine', JOINT.spine, 'hips')
  add('chest', JOINT.chest, 'spine')
  add('neck', JOINT.neck, 'chest')
  add('head', JOINT.head, 'neck')
  for (const [s, L] of [[-1, 'L'], [1, 'R']] as const) {
    add(`arm${L}`, JOINT.shoulder(s), 'chest')
    add(`fore${L}`, JOINT.elbow(s), `arm${L}`)
    add(`hand${L}`, JOINT.hand(s), `fore${L}`)
    add(`leg${L}`, JOINT.hip(s), 'hips')
    add(`foot${L}`, JOINT.foot(s), `leg${L}`)
  }
  return { bones, skeleton: new Skeleton(NAMES.map(n => bones[n])) }
}

export function unpackSkin(data: ArrayBuffer) {
  const [count, indices] = new Uint32Array(data, 0, 2) as unknown as [number, number]
  let at = 8
  const take = <T>(Type: { new (b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, n: number) => {
    const view = new Type(data, at, n)
    at += n * Type.BYTES_PER_ELEMENT
    return view
  }
  const position = take(Int16Array, count * 3), tint = take(Uint16Array, count * 3), len = take(Uint16Array, count)
  const index = take(Uint16Array, indices), normal = take(Int8Array, count * 3)
  const face = take(Uint8Array, count), belly = take(Uint8Array, count), weights = take(Uint8Array, count * 4), joints = take(Uint8Array, count * 4)
  const ink = take(Uint8Array, count)
  const floats = (from: ArrayLike<number>, scale: number) => {
    const to = new Float32Array(from.length)
    for (let i = 0; i < to.length; i++) to[i] = from[i]! / scale
    return to
  }
  const skinWeight = floats(weights, 255)
  for (let i = 0; i < skinWeight.length; i += 4) {
    const sum = skinWeight[i]! + skinWeight[i + 1]! + skinWeight[i + 2]! + skinWeight[i + 3]!
    for (let k = 0; k < 4; k++) skinWeight[i + k]! /= sum
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(new BufferAttribute(index, 1))
  for (const [name, array, size] of [['position', floats(position, 8000), 3], ['normal', floats(normal, 127), 3], ['tint', floats(tint, 65535), 3], ['furLen', floats(len, 20000), 1], ['face', floats(face, 255), 1], ['belly', floats(belly, 255), 1], ['ink', floats(ink, 255), 1], ['skinWeight', skinWeight, 4]] as const)
    geometry.setAttribute(name, new BufferAttribute(array, size))
  geometry.setAttribute('skinIndex', new BufferAttribute(Uint16Array.from(joints), 4))
  return { geometry, ...skeleton() }
}
