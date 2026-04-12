'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import {
  Stage, Layer, Image as KonvaImage, Transformer, Rect, Text
} from 'react-konva'
import useImage from 'use-image'
import Konva from 'konva'
import { CAKES, ELEMENTS, COLORS, CanvasElement, DesignState } from '@/types/common'
import styles from './Studio.module.css'

// ── Individual canvas image node ────────────────────────────────────────────
function CanvasNode({
  el, isSelected, onSelect, onChange,
}: {
  el: CanvasElement
  isSelected: boolean
  onSelect: () => void
  onChange: (attrs: Partial<CanvasElement>) => void
}) {
  const [image] = useImage(el.src);
  const shapeRef = useRef<Konva.Image>(null)
  const trRef = useRef<Konva.Transformer>(null)

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current])
      trRef.current.getLayer()?.batchDraw()
    }
  }, [isSelected])

  return (
    <>
      <KonvaImage
        ref={shapeRef}
        image={image}
        x={el.x} y={el.y}
        width={el.width} height={el.height}
        scaleX={el.scaleX ?? 1} scaleY={el.scaleY ?? 1}
        rotation={el.rotation ?? 0}
        draggable
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={e => onChange({ x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const node = shapeRef.current!
          onChange({
            x: node.x(), y: node.y(),
            scaleX: node.scaleX(), scaleY: node.scaleY(),
            rotation: node.rotation(),
          })
        }}
      />
      {isSelected && (
        <Transformer
          ref={trRef}
          boundBoxFunc={(oldBox, newBox) =>
            newBox.width < 20 || newBox.height < 20 ? oldBox : newBox
          }
          borderStroke="#C4927A"
          borderStrokeWidth={1.5}
          anchorStroke="#C4927A"
          anchorFill="#FFF8F0"
          anchorSize={8}
          rotateAnchorOffset={20}
        />
      )}
    </>
  )
}

// ── Toolbox section wrapper ──────────────────────────────────────────────────
function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={styles.section}>
      <p className={styles.sectionLabel}>{label}</p>
      {children}
    </div>
  )
}

// ── Element thumbnail (drag source) ─────────────────────────────────────────
function ElementThumb({
  src, name, onAdd,
}: { src: string; name: string; onAdd: () => void }) {
  return (
    <button
      className={styles.elementThumb}
      onClick={onAdd}
      title={`Add ${name}`}
      draggable={false}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={name} draggable={false} />
      <span>{name.replace('.svg', '')}</span>
    </button>
  )
}

// ── Main component ───────────────────────────────────────────────────────────
export default function CakeStudio() {
  const stageRef = useRef<Konva.Stage>(null)
  const stageContainerRef = useRef<HTMLDivElement>(null)
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 })

  const [state, setState] = useState<DesignState>({
    name: '',
    selectedTier: null,
    frostingColor: COLORS[0].code,
    elements: [],
    selectedId: null,
  })

  // Measure canvas container
  useEffect(() => {
    const measure = () => {
      if (stageContainerRef.current) {
        const rect = stageContainerRef.current.getBoundingClientRect()
        setStageSize({ width: rect.width, height: rect.height })
      }
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const update = useCallback((partial: Partial<DesignState>) =>
    setState(s => ({ ...s, ...partial })), [])

  // Select a tier → place/replace cake in centre
  const selectTier = (tierIndex: number) => {
    const svgFile = CAKES[tierIndex]
    const src = `/svgs/cakes/${svgFile}`
    const w = 200, h = tierIndex === 0 ? 200 : tierIndex === 1 ? 240 : 280

    setState(s => {
      const rest = s.elements.filter(e => e.type !== 'cake')
      const cakeEl: CanvasElement = {
        id: 'cake-main',
        type: 'cake',
        src,
        x: stageSize.width / 2 - w / 2,
        y: stageSize.height / 2 - h / 2,
        width: w, height: h,
      }
      return { ...s, selectedTier: tierIndex, elements: [cakeEl, ...rest] }
    })
  }

  // Add a decorative element to canvas
  const addElement = (filename: string) => {
    const id = `el-${Date.now()}`
    const el: CanvasElement = {
      id,
      type: 'element',
      src: `/svgs/elements/${filename}`,
      x: stageSize.width / 2 - 30,
      y: stageSize.height / 2 - 30,
      width: 60, height: 60,
    }
    setState(s => ({ ...s, elements: [...s.elements, el], selectedId: id }))
  }

  // Update element attributes
  const updateElement = (id: string, attrs: Partial<CanvasElement>) =>
    setState(s => ({
      ...s,
      elements: s.elements.map(e => e.id === id ? { ...e, ...attrs } : e),
    }))

  // Deselect on stage click
  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.target === e.target.getStage() || e.target.getClassName() === 'Rect') {
      update({ selectedId: null })
    }
  }

  // Delete selected with Delete/Backspace
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedId) {
        // Don't delete when typing in an input
        if (document.activeElement?.tagName === 'INPUT') return
        setState(s => ({
          ...s,
          elements: s.elements.filter(el => el.id !== s.selectedId),
          selectedId: null,
        }))
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [state.selectedId])

  // Apply frosting tint: generate a tinted data URL for the selected cake
  // (We tint by overlaying color on canvas)
  const handleDownload = () => {
    if (!stageRef.current) return
    const uri = stageRef.current.toDataURL({ pixelRatio: 2 })
    const link = document.createElement('a')
    link.download = `${state.name || 'my-cake'}.png`
    link.href = uri
    link.click()
  }

  const handlePreview = () => {
    if (!stageRef.current) return
    const uri = stageRef.current.toDataURL({ pixelRatio: 2 })
    const win = window.open()
    if (win) {
      win.document.write(`<img src="${uri}" style="max-width:100%;display:block;margin:auto;background:#EDE8E0;min-height:100vh" />`)
    }
  }

  return (
    <div className={styles.app}>
      {/* ── Header ── */}
      <header className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>🎂</span>
          <span className={styles.logoText}>cake<strong>studio</strong></span>
        </div>
        <nav className={styles.steps}>
          <span className={styles.stepActive}>① Design</span>
          <span className={styles.stepDivider}>──</span>
          <span className={styles.stepInactive}>② Export</span>
        </nav>
        <button className={styles.myDesigns}>My designs</button>
      </header>

      <div className={styles.workspace}>
        {/* ── Canvas area ── */}
        <div className={styles.canvasArea} ref={stageContainerRef}>
          <div className={styles.canvasLabel}>DESIGN CANVAS</div>
          {stageSize.width > 0 && (
            <Stage
              ref={stageRef}
              width={stageSize.width}
              height={stageSize.height}
              onClick={handleStageClick}
              style={{ cursor: 'default' }}
            >
              <Layer>
                {/* Canvas background */}
                <Rect
                  x={10} y={10}
                  width={stageSize.width - 20} height={stageSize.height - 20}
                  fill="#F9F5F0"
                  shadowColor="rgba(44,36,32,0.06)"
                  cornerRadius={0}
                />

                {/* Frosting tint overlay on cake area (visual only) */}
                {state.selectedTier !== null && (
                  <Rect
                    x={stageSize.width / 2 - 120}
                    y={stageSize.height / 2 - 160}
                    width={240} height={320}
                    fill={state.frostingColor}
                    opacity={0.18}
                    listening={false}
                  />
                )}

                {/* Placeholder text */}
                {state.elements.length === 0 && (
                  <Text
                    text="Select a cake tier to begin"
                    x={0} y={stageSize.height / 2 - 12}
                    width={stageSize.width}
                    align="center"
                    fontSize={15}
                    fill="#A89888"
                    fontFamily="DM Sans, sans-serif"
                    listening={false}
                  />
                )}

                {/* All elements */}
                {state.elements.map(el => (
                  <CanvasNode
                    key={el.id}
                    el={el}
                    isSelected={state.selectedId === el.id}
                    onSelect={() => update({ selectedId: el.id })}
                    onChange={attrs => updateElement(el.id, attrs)}
                  />
                ))}
              </Layer>
            </Stage>
          )}
          {state.selectedId && (
            <div className={styles.canvasHint}>
              Press <kbd>Delete</kbd> to remove · Drag corners to resize
            </div>
          )}
        </div>

        {/* ── Toolbox ── */}
        <aside className={styles.toolbox}>
          <div className={styles.toolboxInner}>
            <div className={styles.toolboxTitle}>
              <span>New design</span>
              <p>Set up your cake before designing</p>
            </div>

            {/* Row 1 – Design Name */}
            <Section label="DESIGN NAME">
              <input
                className={styles.textInput}
                type="text"
                placeholder="e.g. Sarah's wedding cake"
                value={state.name}
                onChange={e => update({ name: e.target.value })}
              />
            </Section>

            {/* Row 2 – Tiers */}
            <Section label="TIERS">
              <div className={styles.tierButtons}>
                {[1, 2, 3].map((n, i) => (
                  <button
                    key={n}
                    className={`${styles.tierBtn} ${state.selectedTier === i ? styles.tierBtnActive : ''}`}
                    onClick={() => selectTier(i)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </Section>

            {/* Row 3 – Elements */}
            <Section label="ELEMENTS">
              <p className={styles.elementHint}>Click to add to canvas</p>
              <div className={styles.elementGrid}>
                {ELEMENTS.map(filename => (
                  <ElementThumb
                    key={filename}
                    src={`/svgs/elements/${filename}`}
                    name={filename}
                    onAdd={() => addElement(filename)}
                  />
                ))}
              </div>
            </Section>

            {/* Row 4 – Frosting Color */}
            <Section label="FROSTING COLOR">
              <div className={styles.colorGrid}>
                {COLORS.map(c => (
                  <button
                    key={c.code}
                    className={`${styles.colorSwatch} ${state.frostingColor === c.code ? styles.colorSwatchActive : ''}`}
                    style={{ '--swatch-color': c.code } as React.CSSProperties}
                    // onClick={() => update({ frostingColor: c.code })}
                    title={c.name}
                  >
                    <span className={styles.swatchDot} />
                    <span className={styles.swatchName}>{c.name}</span>
                  </button>
                ))}
              </div>
            </Section>

            {/* Row 5 – Actions */}
            <div className={styles.actions}>
              <button className={styles.btnSecondary} onClick={handlePreview}>
                Preview
              </button>
              <button className={styles.btnPrimary} onClick={handleDownload}>
                Download PNG
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}