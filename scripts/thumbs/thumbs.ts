// Renders one picture of every wardrobe piece from the same code the panda wears.
import { Box3, DirectionalLight, HemisphereLight, type Mesh, type Object3D, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { Fur } from '../../src/panda/fur'
import { buildPanda } from '../../src/panda/model'
import { SLOTS } from '../../src/panda/outfit-names'
import { wardrobe } from '../../src/panda/outfits'

const run = async (skinUrl: string) => {
  const skin = await new Response((await fetch(skinUrl)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(576, 576, false)
  const rig = buildPanda(new Fur(8), skin)
  const closet = wardrobe({ ...rig, eyes: rig.eyes.map(e => e.root.position) })
  const scene = new Scene()
  scene.add(new HemisphereLight('#f4fff8', '#3c6a5a', 1.75))
  for (const [color, power, x, y, z] of [['#fff0da', 1.9, 2.2, 4, 4.5], ['#a5e8c0', 1.2, -5, 2, -1.5]] as const) {
    const l = new DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  const out: Record<string, string> = {}
  // seen slightly from the side and above; things worn on the back are seen from behind
  const views: Record<string, [number, number]> = { hat: [.4, .3], glasses: [.35, .08], neck: [.25, .3], top: [.3, .12], back: [2.6, .2], feet: [.7, .35] }
  for (const { id: slot, items } of SLOTS) for (const [id] of items) {
    let shown: Object3D[]
    if (id === 'scarf') shown = [rig.scarf]
    else { closet.wear({ [slot]: id }); shown = closet.parts(slot) }
    rig.root.updateMatrixWorld(true)
    const [turn, tip] = views[slot]!
    const from = new Vector3(Math.sin(turn) * Math.cos(tip), Math.sin(tip), Math.cos(turn) * Math.cos(tip))
    const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 100)
    camera.position.copy(from).multiplyScalar(20)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    // fit the frame to the piece as the camera sees it
    const box = new Box3(), p = new Vector3()
    for (const o of shown) o.traverseVisible(n => {
      const mesh = n as Mesh
      const position = mesh.isMesh ? mesh.geometry.getAttribute('position') : undefined
      if (!position) return
      for (let i = 0; i < position.count; i++) box.expandByPoint(p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse))
    })
    const half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2 * 1.08, cx = (box.max.x + box.min.x) / 2, cy = (box.max.y + box.min.y) / 2
    Object.assign(camera, { left: cx - half, right: cx + half, top: cy + half, bottom: cy - half })
    camera.updateProjectionMatrix()
    // draw only the piece: it gets a layer of its own and the camera looks at nothing else
    for (const o of shown) o.traverse(n => n.layers.enable(1))
    camera.layers.set(1)
    scene.traverse(n => { if ('isLight' in n) n.layers.enable(1) })
    scene.add(rig.root)
    renderer.render(scene, camera)
    for (const o of shown) o.traverse(n => n.layers.disable(1))
    const small = document.createElement('canvas')
    small.width = small.height = 192
    const c = small.getContext('2d')!
    c.imageSmoothingQuality = 'high'
    c.drawImage(renderer.domElement, 0, 0, 192, 192)
    out[id] = small.toDataURL('image/webp', .9)
  }
  return out
}
Object.assign(window, { run })
