// app/(marketing)/_components/landing/tenant-model/tenant-model-scene.tsx

'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { ModelSketch } from './model-sketch'
import { supportsWebGL, TenantModelEngine } from './tenant-model-engine'
import type { ModelPalette } from './use-theme-palette'

interface TenantModelSceneProps {
  palette: ModelPalette
  /** Continuous animation; false renders a single static frame (reduced motion). */
  animate: boolean
  /** Render only while true: on screen and not paused by the visitor. */
  visible: boolean
  /** DOM labels (in CALLOUTS order) that the scene positions over their anchors. */
  labelRefs: RefObject<(HTMLDivElement | null)[]>
}

/**
 * React host for the plain three.js engine. Loaded with `ssr: false`, so the WebGL check
 * below always runs in the browser.
 */
export default function TenantModelScene({ palette, animate, visible, labelRefs }: TenantModelSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<TenantModelEngine | null>(null)
  const [webgl] = useState(supportsWebGL)
  // Starting values for the engine; later changes flow through the effects below
  // instead of tearing down and rebuilding the scene.
  const initialProps = useRef({ palette, animate, visible })

  useEffect(() => {
    const container = containerRef.current
    if (!webgl || !container) return
    const { palette: startPalette, animate: startAnimate, visible: startVisible } = initialProps.current
    const engine = new TenantModelEngine(container, {
      palette: startPalette,
      animate: startAnimate,
      getLabels: () => labelRefs.current,
    })
    engine.setVisible(startVisible)
    engineRef.current = engine
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [webgl, labelRefs])

  useEffect(() => {
    engineRef.current?.setPalette(palette)
  }, [palette])

  useEffect(() => {
    engineRef.current?.setAnimate(animate)
  }, [animate])

  useEffect(() => {
    engineRef.current?.setVisible(visible)
  }, [visible])

  if (!webgl) return <ModelSketch />
  return <div ref={containerRef} className='size-full' />
}
