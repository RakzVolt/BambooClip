// Things that hang, bob or float: each keeps a point with real inertia and gravity, and the
// object is turned to face it. Cheap enough to run dozens at once.
import { type Object3D, Quaternion, Vector3 } from 'three'

export interface Swing {
  /** distance from the pivot to the weight */
  len?: number
  /** how strongly it returns to its own shape */
  stiff?: number
  damp?: number
  /** negative for balloons and other things that float */
  weight?: number
  /** the direction it rests in, in its own space */
  rest?: [number, number, number]
  /** widest swing, radians */
  max?: number
}

const P = new Vector3(), R = new Vector3(), want = new Vector3(), now = new Vector3(), turn = new Quaternion()
const parentQ = new Quaternion(), back = new Quaternion(), DOWN = new Vector3(0, -1, 0), axis = new Vector3()

export function dangle(node: Object3D, { len = .35, stiff = 70, damp = 4.5, weight = 1, rest = [0, -1, 0], max = .9 }: Swing = {}) {
  const home = node.quaternion.clone(), local = new Vector3(...rest).normalize()
  const tip = new Vector3(), speed = new Vector3()
  let fresh = true
  return (dt: number) => {
    const parent = node.parent
    if (!parent || !node.visible) { fresh = true; return }
    node.getWorldPosition(P)
    parent.getWorldQuaternion(parentQ)
    R.copy(local).applyQuaternion(home).applyQuaternion(parentQ)
    want.copy(R).multiplyScalar(len).add(P)
    if (fresh) { tip.copy(want); speed.set(0, 0, 0); fresh = false }
    // small fixed steps keep the springs steady however slow the frame
    for (let left = Math.min(dt, .08); left > 0; left -= .016) {
      const h = Math.min(left, .016)
      speed.addScaledVector(now.subVectors(want, tip), stiff * h)
      speed.addScaledVector(DOWN, 9.8 * weight * .45 * h)
      speed.multiplyScalar(Math.max(0, 1 - damp * h))
      tip.addScaledVector(speed, h)
      tip.sub(P).setLength(len).add(P)
    }
    now.subVectors(tip, P).normalize()
    const angle = R.angleTo(now)
    if (angle > max) {
      now.copy(R).applyAxisAngle(axis.crossVectors(R, tip.clone().sub(P).normalize()).normalize(), max)
      tip.copy(now).multiplyScalar(len).add(P)
    }
    turn.setFromUnitVectors(R, now)
    node.quaternion.copy(back.copy(parentQ).invert()).multiply(turn).multiply(parentQ).multiply(home)
  }
}
