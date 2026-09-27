// app/(marketing)/_components/landing/tenant-model/tenant-model-engine.ts

import {
  BoxGeometry,
  EdgesGeometry,
  GridHelper,
  Group,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  Object3D,
  OrthographicCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from 'three'
import { CALLOUTS } from './callouts'
import type { ModelPalette } from './use-theme-palette'

type Room = { x: number; z: number; w: number; d: number; lit?: boolean; members?: number }
type Floor = { tenant: string; rooms: Room[] }
type Role = keyof ModelPalette

// Each floor is an organization (tenant); rooms are its workspaces; points are members.
const FLOORS: Floor[] = [
  {
    tenant: 'Initech',
    rooms: [
      { x: -1.6, z: -0.9, w: 3, d: 1.8, members: 2 },
      { x: 1.6, z: -0.9, w: 2.6, d: 1.8 },
      { x: 0, z: 1.1, w: 5.6, d: 1.4, lit: true, members: 4 },
    ],
  },
  {
    tenant: 'Globex',
    rooms: [
      { x: -1.9, z: 0, w: 2.2, d: 3.6, lit: true, members: 3 },
      { x: 1.1, z: -0.9, w: 3.4, d: 1.8, members: 1 },
      { x: 1.1, z: 1.1, w: 3.4, d: 1.4 },
    ],
  },
  {
    tenant: 'Acme Inc.',
    rooms: [
      { x: -1.9, z: -0.9, w: 1.8, d: 1.8, lit: true, members: 3 },
      { x: 0.1, z: -0.9, w: 1.8, d: 1.8 },
      { x: -1.4, z: 1.1, w: 2.8, d: 1.4, members: 1 },
      { x: 1.9, z: 0.6, w: 1.8, d: 2.4, lit: true, members: 2 },
    ],
  },
]

const PLATE = { w: 6.4, d: 4.4, h: 0.08 }
const ROOM_H = 0.55
const FLOOR_GAP = 1.15
/** Extra separation per floor at the peak of the exploded-view cycle. */
const EXPLODE = 0.75
const BASE_ANGLE = -Math.PI / 4
const RISER_CORNERS: [number, number][] = [
  [-3, -2],
  [3, -2],
  [3, 2],
  [-3, 2],
]
/** Faces meeting at more than this angle (degrees) get an outline; for boxes, every edge. */
const EDGE_THRESHOLD = 15
const MAX_PIXEL_RATIO = 1.75
/** Longest frame step we animate across, so a stalled tab resumes smoothly instead of jumping. */
const MAX_FRAME_SECONDS = 0.1

function smoothstep(value: number) {
  return value * value * (3 - 2 * value)
}

function memberPositions(room: Room) {
  const count = room.members ?? 0
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 1) / (count + 1)
    return [room.x - room.w / 2 + room.w * t, 0.2, room.z + (i % 2 === 0 ? -0.2 : 0.2) * (room.d / 2)] as const
  })
}

export function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

interface EngineOptions {
  palette: ModelPalette
  /** Continuous animation; false holds a single static pose (reduced motion). */
  animate: boolean
  /** DOM labels in CALLOUTS order, positioned over their 3D anchors every rendered frame. */
  getLabels: () => (HTMLElement | null)[] | null
}

/**
 * Framework-free renderer for the tenant model: scene graph, render loop, resize, pointer
 * parallax, live recolouring and callout projection. Plain three.js keeps React Three Fiber
 * (~55KB gzipped with its helpers) out of the lazily loaded chunk.
 */
export class TenantModelEngine {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  private readonly root = new Group()
  private readonly floors: Group[] = []
  private readonly risers: Mesh[] = []
  private readonly pulses: Mesh[] = []
  private readonly anchors: (Object3D | null)[] = CALLOUTS.map(() => null)
  private readonly materialsByRole: Record<Role, (MeshBasicMaterial | LineBasicMaterial)[]> = {
    ink: [],
    paper: [],
    accent: [],
    muted: [],
  }
  private readonly resizeObserver: ResizeObserver
  private readonly projected = new Vector3()
  private readonly pointer = { x: 0, y: 0 }
  private readonly getLabels: EngineOptions['getLabels']
  private grid: GridHelper | null = null
  private palette: ModelPalette
  private animate: boolean
  private visible = false
  private width = 0
  private height = 0
  private frameId = 0
  /** Animation time only advances while running, so pausing freezes the model in place. */
  private elapsed = 0
  private lastNow: number | null = null

  constructor(
    private readonly container: HTMLElement,
    { palette, animate, getLabels }: EngineOptions
  ) {
    this.palette = palette
    this.animate = animate
    this.getLabels = getLabels

    this.renderer = new WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))
    // Flat colours straight from the CSS tokens: no filmic tone mapping shifting them.
    this.renderer.toneMapping = NoToneMapping
    const canvas = this.renderer.domElement
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    container.appendChild(canvas)

    this.camera.position.set(10, 8, 10)
    this.camera.lookAt(0, 0, 0)
    this.buildScene()

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    container.addEventListener('pointermove', this.onPointerMove)
    this.resize()
  }

  setPalette(palette: ModelPalette) {
    const previous = this.palette
    this.palette = palette
    for (const role of Object.keys(this.materialsByRole) as Role[]) {
      if (previous[role] === palette[role]) continue
      for (const material of this.materialsByRole[role]) material.color.set(palette[role])
    }
    // Grid line colours are baked into its vertex colours, so a new colour means a new grid.
    if (previous.muted !== palette.muted) this.buildGrid()
    this.renderIfIdle()
  }

  setAnimate(animate: boolean) {
    if (this.animate === animate) return
    this.animate = animate
    this.syncLoop()
  }

  /** Whether the model is on screen and not paused by the visitor. */
  setVisible(visible: boolean) {
    if (this.visible === visible) return
    this.visible = visible
    this.syncLoop()
  }

  dispose() {
    cancelAnimationFrame(this.frameId)
    this.resizeObserver.disconnect()
    this.container.removeEventListener('pointermove', this.onPointerMove)
    const geometries = new Set<BufferGeometry>()
    const materials = new Set<Material>()
    this.scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof LineSegments) {
        geometries.add(object.geometry)
        const material = object.material as Material | Material[]
        for (const m of Array.isArray(material) ? material : [material]) materials.add(m)
      }
    })
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  private get running() {
    return this.animate && this.visible
  }

  private syncLoop() {
    cancelAnimationFrame(this.frameId)
    this.frameId = 0
    this.lastNow = null
    if (this.running) this.frameId = requestAnimationFrame(this.tick)
    else this.renderFrame(0)
  }

  private renderIfIdle() {
    if (!this.running) this.renderFrame(0)
  }

  private readonly tick = (now: number) => {
    this.frameId = requestAnimationFrame(this.tick)
    const delta = this.lastNow === null ? 0 : Math.min((now - this.lastNow) / 1000, MAX_FRAME_SECONDS)
    this.lastNow = now
    this.renderFrame(delta)
  }

  private readonly onPointerMove = (event: PointerEvent) => {
    const rect = this.container.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
  }

  private resize() {
    const width = this.container.clientWidth
    const height = this.container.clientHeight
    if (!width || !height) return
    this.width = width
    this.height = height
    this.renderer.setSize(width, height, false)
    // Pixel-space frustum; zoom (pixels per world unit) fits the model to the canvas.
    this.camera.left = -width / 2
    this.camera.right = width / 2
    this.camera.top = height / 2
    this.camera.bottom = -height / 2
    this.camera.zoom = Math.min(width / 11.5, height / 9.5)
    this.camera.updateProjectionMatrix()
    this.renderIfIdle()
  }

  private renderFrame(delta: number) {
    if (!this.width || !this.height) return
    this.elapsed += delta
    const t = this.elapsed

    // Slow breathe between assembled and exploded axonometric; mid-point when static.
    const explode = this.animate ? smoothstep((Math.sin(t * 0.45 - Math.PI / 2) + 1) / 2) : 0.55
    const step = FLOOR_GAP + explode * EXPLODE
    this.floors.forEach((floor, index) => {
      floor.position.y = index * step
    })

    const height = step * (FLOORS.length - 1) + ROOM_H
    for (const riser of this.risers) {
      riser.scale.y = height
      riser.position.y = height / 2
    }
    // Data pulses climbing the risers, staggered per corner.
    this.pulses.forEach((pulse, index) => {
      const progress = this.animate ? (t * 0.35 + index * 0.27) % 1 : 0.5
      pulse.position.y = progress * height
    })

    const ease = Math.min(1, delta * 3)
    const targetY = BASE_ANGLE + (this.animate ? Math.sin(t * 0.12) * 0.25 : 0) + this.pointer.x * 0.3
    this.root.rotation.y = MathUtils.lerp(this.root.rotation.y, targetY, ease)
    this.root.rotation.x = MathUtils.lerp(this.root.rotation.x, -this.pointer.y * 0.06, ease)

    this.renderer.render(this.scene, this.camera)
    this.placeLabels()
  }

  /** Pin the DOM callouts to their 3D anchors (screen-space projection). */
  private placeLabels() {
    const labels = this.getLabels()
    if (!labels) return
    this.anchors.forEach((anchor, index) => {
      const label = labels[index]
      if (!anchor || !label) return
      anchor.getWorldPosition(this.projected).project(this.camera)
      const x = ((this.projected.x + 1) / 2) * this.width
      const y = ((1 - this.projected.y) / 2) * this.height
      label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      label.dataset.placed = 'true'
    })
  }

  private surface(role: Role, options: { opacity?: number; depthWrite?: boolean } = {}) {
    const { opacity, depthWrite = true } = options
    const material = new MeshBasicMaterial({
      color: this.palette[role],
      transparent: opacity !== undefined,
      opacity: opacity ?? 1,
      depthWrite,
    })
    this.materialsByRole[role].push(material)
    return material
  }

  private line(role: Role) {
    const material = new LineBasicMaterial({ color: this.palette[role] })
    this.materialsByRole[role].push(material)
    return material
  }

  private buildGrid() {
    if (this.grid) {
      this.root.remove(this.grid)
      this.grid.geometry.dispose()
      ;(this.grid.material as Material).dispose()
    }
    const grid = new GridHelper(18, 18, this.palette.muted, this.palette.muted)
    const material = grid.material as Material
    material.transparent = true
    material.opacity = 0.25
    grid.position.y = -0.02
    this.root.add(grid)
    this.grid = grid
  }

  private buildScene() {
    this.root.position.set(0, -1.4, 0)
    this.root.rotation.y = BASE_ANGLE
    this.scene.add(this.root)
    this.buildGrid()

    // Shared materials: one per visual role, so recolouring touches a handful of objects.
    const riserMaterial = this.surface('muted', { opacity: 0.5 })
    const accentMaterial = this.surface('accent')
    const inkMaterial = this.surface('ink')
    const plateMaterial = this.surface('paper', { opacity: 0.92 })
    const litRoomMaterial = this.surface('accent', { opacity: 0.2, depthWrite: false })
    const roomMaterial = this.surface('paper', { opacity: 0.12, depthWrite: false })
    const inkLine = this.line('ink')
    const accentLine = this.line('accent')
    const mutedLine = this.line('muted')

    const riserGeometry = new BoxGeometry(0.015, 1, 0.015)
    const pulseGeometry = new SphereGeometry(0.07, 12, 12)
    for (const [x, z] of RISER_CORNERS) {
      const riser = new Mesh(riserGeometry, riserMaterial)
      const pulse = new Mesh(pulseGeometry, accentMaterial)
      riser.position.set(x, 0, z)
      pulse.position.set(x, 0, z)
      this.root.add(riser, pulse)
      this.risers.push(riser)
      this.pulses.push(pulse)
    }

    const memberGeometry = new SphereGeometry(0.075, 12, 12)
    FLOORS.forEach((floor, floorIndex) => {
      const group = new Group()

      const plateGeometry = new BoxGeometry(PLATE.w, PLATE.h, PLATE.d)
      const plate = new Mesh(plateGeometry, plateMaterial)
      plate.position.y = PLATE.h / 2
      plate.renderOrder = 1
      plate.add(new LineSegments(new EdgesGeometry(plateGeometry, EDGE_THRESHOLD), inkLine))
      group.add(plate)

      for (const room of floor.rooms) {
        const roomGeometry = new BoxGeometry(room.w - 0.12, ROOM_H, room.d - 0.12)
        const box = new Mesh(roomGeometry, room.lit ? litRoomMaterial : roomMaterial)
        box.position.set(room.x, PLATE.h + ROOM_H / 2, room.z)
        box.renderOrder = 2
        box.add(new LineSegments(new EdgesGeometry(roomGeometry, EDGE_THRESHOLD), room.lit ? accentLine : mutedLine))
        group.add(box)

        for (const [x, y, z] of memberPositions(room)) {
          const member = new Mesh(memberGeometry, room.lit ? accentMaterial : inkMaterial)
          member.position.set(x, PLATE.h + y, z)
          group.add(member)
        }
      }

      CALLOUTS.forEach((callout, index) => {
        if (callout.floor !== floorIndex) return
        const anchor = new Object3D()
        anchor.position.set(...callout.position)
        group.add(anchor)
        this.anchors[index] = anchor
      })

      this.root.add(group)
      this.floors.push(group)
    })
  }
}
