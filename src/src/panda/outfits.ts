// Things the panda can wear. Each is built the first time it is chosen.
import type { BufferGeometry, Mesh, Object3D, ShaderMaterial, Skeleton, Vector3 } from 'three'
import { garment, type TopName } from './garments'
import { type Look, SLOTS, type Slot } from './outfit-names'
import { backs } from './wear/back'
import { feet as shoes } from './wear/feet'
import { glasses } from './wear/glasses'
import { hats } from './wear/hats'
import { compact, Group, type Tick } from './wear/kit'
import { necks } from './wear/neck'
import { dangle } from './wear/physics'

export type { Look }

/** What the wardrobe needs to know about the body it dresses. */
export interface Body {
  skull: Object3D; chest: Object3D; feet: Object3D[]
  /** The furry coat and what it is bound to; jackets are cut from the same skin. */
  coat: Object3D; skin: BufferGeometry; skeleton: Skeleton
  eyes: Vector3[]
}
interface Piece { parts: [Object3D, Object3D][]; moves: Tick[] }

/** Finds everything in a piece that swings or animates. */
function movers(roots: Object3D[]) {
  const moves: Tick[] = []
  for (const root of roots) root.traverse(o => {
    if (o.userData.swing) { const swing = dangle(o, o.userData.swing); moves.push((_, dt) => swing(dt)) }
    if (o.userData.tick) moves.push(o.userData.tick as Tick)
  })
  return moves
}

export function wardrobe(body: Body) {
  const { skull, chest, feet, coat, skin, skeleton, eyes } = body
  const on = (parent: Object3D, draw: (all: Group) => void): [Object3D, Object3D] => {
    const all = new Group()
    draw(all)
    compact(all)
    return [parent, all]
  }

  function build(slot: Slot, name: string): [Object3D, Object3D][] {
    switch (slot) {
      case 'hat': return [on(skull, hats[name]!)]
      case 'glasses': return [on(skull, g => glasses[name]!(g, eyes))]
      // the scarf is part of the panda already
      case 'neck': return name === 'scarf' ? [] : [on(chest, necks[name]!)]
      case 'back': return [on(chest, backs[name]!)]
      case 'feet': return feet.map((bone, i) => on(bone, g => shoes[name]!(g, i ? 1 : -1)))
      case 'top': {
        const { group, trimmings } = garment(skin, skeleton, name as TopName)
        const parts: [Object3D, Object3D][] = [[coat, group]]
        if (trimmings) { compact(trimmings); parts.push([chest, trimmings]) }
        return parts
      }
    }
  }

  const built = new Map<string, Piece>()
  const worn: Partial<Record<Slot, Piece>> = {}
  function make(slot: Slot, name: string) {
    const key = `${slot}-${name}`
    let piece = built.get(key)
    if (!piece) {
      const parts = build(slot, name)
      for (const [parent, object] of parts) parent.add(object)
      piece = { parts, moves: movers(parts.map(p => p[1])) }
      built.set(key, piece)
    }
    return piece
  }
  return {
    wear(look: Look) {
      built.forEach(p => p.parts.forEach(([, o]) => { o.visible = false }))
      for (const { id } of SLOTS) {
        const name = look[id]
        worn[id] = name ? make(id, name) : undefined
        worn[id]?.parts.forEach(([, o]) => { o.visible = true })
      }
      // the leg fur ends where a boot begins (the feet bones rest at y -.46)
      const shaft = worn.feet?.parts[0]?.[1].userData.shaft as number | undefined
      const fur = (coat as Mesh).material as ShaderMaterial
      if (fur.uniforms?.uShoe) fur.uniforms.uShoe.value = shaft === undefined ? -10 : -.46 + shaft - .06
    },
    /** The pieces worn in one slot, for the engine to hide or show. */
    parts: (slot: Slot) => worn[slot]?.parts.map(p => p[1]) ?? [],
    /** Whether anything worn moves by itself, which is worth a few more frames. */
    get busy() { return Object.values(worn).some(p => p?.moves.length) },
    tick(time: number, dt: number) { for (const slot in worn) for (const move of worn[slot as Slot]?.moves ?? []) move(time, dt) },
  }
}
