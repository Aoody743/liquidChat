'use client'

// Behaviour (keyboard steps, the label, screen-reader gestures, the hidden input a form
// reads) comes from UI SDK's slider; the drag is the glass's own. Needs @ui-sdk/core and
// @ui-sdk/react.

import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Slider, SliderThumb, SliderTrack } from '@ui-sdk/react/slider'
import { useRef, type CSSProperties, type PointerEvent } from 'react'

import { drawTrack } from './glass/draw'
import { PRESS, pressedLens, sliderOptics, stepSpring, saturate, type Spring } from './glass/physics'
import { useGlassCanvas } from './glass/useGlassCanvas'
import { Icon, type IconName } from './Icon'
import { useElementSize, useSyncedState, type Theme } from './shared'

export type RangeSliderProps = {
  value?: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  label?: string
  /** Submits the value with the form around it under this name. */
  name?: string
  theme?: Theme
  /** Colour of the filled part of the track: a hex, rgb() or named colour, not a CSS variable. Defaults to the kit's blue. */
  color?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  startIcon?: IconName | 'none'
  endIcon?: IconName | 'none'
  showValue?: boolean
  formatValue?: (value: number) => string
  disabled?: boolean
  /** A discrete scale can mark the available positions within the track. */
  ticks?: number
  /** Override the resting thumb's width and height in the slider's design units. */
  restThumb?: { w: number; h: number }
  /** Override the held lens's width and height in the slider's design units. */
  pressedThumb?: { w: number; h: number }
  /** At rest: 1 (default) = a flat white pill, 0 = clear glass. Held, it is always clear glass. */
  restFrost?: number
  refraction?: number
  dispersion?: number
  rimIntensity?: number
  magnification?: number
  motionStretch?: number
  motionSmoothing?: number
  pressSpeed?: number
  pressBounce?: number
}

// The hero slider's design units (params.ts / engine.ts).
const TRACK = 32
const LENS = { w: 245, h: 120 }
const REST = { w: 132, h: 68 }
const PRESS_LEAD = 22
const MARGIN = { x: 80, top: 80, bottom: 220 }
const trackHeights = { sm: 8, md: 12, lg: 18, xl: 26 }

export function RangeSlider({
  value = 50,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label = 'Volume',
  name,
  theme,
  color,
  size = 'md',
  startIcon = 'none',
  endIcon = 'none',
  showValue = true,
  formatValue,
  disabled = false,
  ticks = 0,
  restThumb = REST,
  pressedThumb = LENS,
  restFrost = 1,
  refraction = 37,
  dispersion = 0.12,
  rimIntensity = 0.55,
  magnification = 0,
  motionStretch = 3,
  motionSmoothing = 30,
  pressSpeed = PRESS.omega,
  pressBounce = 1 - PRESS.zeta,
}: RangeSliderProps) {
  const [current, setCurrent] = useSyncedState(value, onChange)
  const [areaRef, { width: areaW }] = useElementSize<HTMLDivElement>()

  const unit = trackHeights[size] / TRACK
  const length = Math.max(areaW / unit, 1)
  const areaH = Math.max(restThumb.h, TRACK) * unit + 8
  const inset = restThumb.w / 2
  const markedTravel = Math.max(1, length - inset * 2)
  const fraction = max > min ? saturate((current - min) / (max - min)) : 0
  const discrete = ticks > 1
  const positionOnTrack = (at: number) => discrete ? inset + at * markedTravel : at * length

  const sim = useRef({ value: { x: fraction, v: 0 } as Spring, press: { x: 0, v: 0 } as Spring, stretch: 0, pressed: false })
  // One pointer at a time (a second finger changes nothing). `before`: the value the press found, put back if the browser takes the touch for a scroll before it has moved the thumb.
  const drag = useRef<{ id: number; startX: number; startFraction: number; before: number; moved: boolean } | null>(null)
  const optics = {
    ...sliderOptics,
    bevelWidth: Math.min(sliderOptics.bevelWidth, pressedThumb.h / 2),
    refraction,
    dispersion,
    rimIntensity,
    magnification,
  }

  const glassCenter = () => {
    const s = sim.current
    const lens = pressedLens(s.press.x, restThumb, pressedThumb, restFrost, optics)
    const pc = saturate(s.press.x)
    const heldInset = lens.hx * (1 - 0.44 * pc)
    const position = positionOnTrack(s.value.x) - (discrete ? 0 : PRESS_LEAD * pc)
    return { lens, x: Math.min(length - heldInset, Math.max(heldInset, position)) }
  }

  const { canvasRef } = useGlassCanvas({
    width: areaW + MARGIN.x * 2 * unit,
    height: (MARGIN.top + MARGIN.bottom) * unit,
    unit,
    cursorLight: true,
    step(dt, reduced) {
      const s = sim.current
      const pressTarget = s.pressed ? 1 : 0
      if (reduced) {
        s.value = { x: fraction, v: 0 }
        s.press = { x: pressTarget, v: 0 }
        s.stretch = 0
        return false
      }
      const moving = stepSpring(s.value, fraction, Math.max(motionSmoothing, 0.01), 1, dt)
      // Velocity-driven squash & stretch
      const speed = s.value.v * length
      const stretch = Math.max(-0.04, Math.min(0.04, speed * 3e-5 * motionStretch))
      s.stretch += (stretch - s.stretch) * Math.min(1, dt * 18)
      const zeta = Math.min(1, Math.max(0.05, 1 - pressBounce))
      const pressing = stepSpring(s.press, pressTarget, Math.max(pressSpeed, 0.01), zeta, dt)
      return moving || pressing || Math.abs(s.stretch) > 1e-4
    },
    draw(bg, _fg, tokens) {
      const s = sim.current
      const progress = discrete && s.value.x > 0 && s.value.x < 1
        ? positionOnTrack(s.value.x) * unit
        : s.value.x * areaW
      drawTrack(bg, {
        x: MARGIN.x * unit,
        y: MARGIN.top * unit,
        length: areaW,
        height: TRACK * unit,
        fillEnd: MARGIN.x * unit + progress,
        track: tokens.track,
        accent: color ?? tokens.accent,
        highlight: discrete,
      })
      if (discrete) {
        for (let i = 0; i < ticks; i++) {
          const stop = i / (ticks - 1)
          bg.beginPath()
          bg.arc((MARGIN.x + positionOnTrack(stop)) * unit, MARGIN.top * unit, 1.75, 0, 2 * Math.PI)
          bg.fillStyle = stop < s.value.x ? 'rgba(255, 255, 255, .65)' : 'rgba(112, 123, 139, .62)'
          bg.fill()
        }
      }
      const { lens, x } = glassCenter()
      return {
        ...lens,
        x: MARGIN.x + x,
        y: MARGIN.top,
        stretchX: 1 + Math.abs(s.stretch),
        stretchY: 1 - Math.abs(s.stretch) * 0.45,
        shiftX: s.stretch * -60,
        // The resting thumb is a white pill in both themes; it turns to glass only while held.
        frostCenter: '#ffffff',
        frostEdge: '#e9ebef',
      }
    },
  })

  const setFraction = (f: number) => {
    const raw = min + saturate(f) * (max - min)
    setCurrent(Math.min(max, Math.max(min, min + Math.round((raw - min) / step) * step)))
  }
  const localX = (e: PointerEvent<HTMLDivElement>) => e.clientX - e.currentTarget.getBoundingClientRect().left

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0 || drag.current) return
    e.currentTarget.querySelector<HTMLInputElement>('input[type="range"]')?.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    sim.current.pressed = true
    const x = localX(e)
    const { lens, x: gx } = glassCenter()
    let start = fraction
    // Clicked the track rather than the glass: jump there, then drag relative to it.
    if (Math.abs(x / unit - gx) > lens.hx + 8) {
      start = discrete ? (x / unit - inset) / markedTravel : x / areaW
      setFraction(start)
    }
    drag.current = { id: e.pointerId, startX: x, startFraction: start, before: current, moved: false }
    e.preventDefault()
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dx = localX(e) - d.startX
    if (Math.abs(dx) > 3) d.moved = true
    setFraction(d.startFraction + dx / (discrete ? markedTravel * unit : areaW))
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d && e.pointerId !== d.id) return
    // A touch the page took for a scroll leaves the value as it found it.
    if (d && e.type === 'pointercancel' && !d.moved) setCurrent(d.before)
    drag.current = null
    sim.current.pressed = false
  }

  return (
    <Field data-theme={theme} className="flex w-full max-w-md flex-col gap-2">
      {(label || showValue) && (
        <div className="flex items-center justify-between px-1 text-[13px] font-medium">
          <FieldLabel className="text-neutral-900 dark:text-white">{label}</FieldLabel>
          {showValue && <span className="text-neutral-500 tabular-nums">{Math.round(current)}</span>}
        </div>
      )}
      <Slider
        value={current}
        onValueChange={(next) => setCurrent(next as number)}
        min={min}
        max={max}
        step={step}
        format={formatValue}
        disabled={disabled}
        largeStep={Math.max(step, (max - min) / 10)}
        name={name}
        className="flex items-center gap-4 text-neutral-500"
      >
        {startIcon !== 'none' && <Icon name={startIcon} size={Math.max(14, trackHeights[size] + 4)} className="relative z-10" />}
        <SliderTrack
          ref={areaRef}
          data-range-glass={discrete ? 'discrete' : ''}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          className="relative flex-1 cursor-grab touch-pan-y [-webkit-tap-highlight-color:transparent] rounded-full select-none active:cursor-grabbing has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-[#3291FF]"
          style={{
            height: areaH,
            '--range-height': `${trackHeights[size]}px`,
            '--range-width': `${restThumb.w * unit}px`,
            '--range-thumb-height': `${restThumb.h * unit}px`,
            '--range-color': color,
            '--range-progress': discrete && fraction > 0 && fraction < 1
              ? `${positionOnTrack(fraction) * unit}px`
              : `${fraction * 100}%`,
            '--range-thumb-x': `${Math.max(inset, Math.min(length - inset, positionOnTrack(fraction))) * unit}px`,
          } as CSSProperties}
        >
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={{
              left: -MARGIN.x * unit,
              top: areaH / 2 - MARGIN.top * unit,
              width: areaW + MARGIN.x * 2 * unit,
              height: (MARGIN.top + MARGIN.bottom) * unit,
            }}
          />
          {discrete && (
            <div data-range-ticks="" aria-hidden="true" style={{ insetInline: inset * unit }}>
              {Array.from({ length: ticks }, (_, index) => {
                const stop = index / (ticks - 1)
                return <span key={index} style={{ left: `${stop * 100}%` }} data-range-tick-active={stop < fraction ? '' : undefined} />
              })}
            </div>
          )}
          {/* The thumb carries the input that takes focus; the canvas draws the glass. */}
          <SliderThumb className="pointer-events-none size-px" />
        </SliderTrack>
        {endIcon !== 'none' && <Icon name={endIcon} size={Math.max(14, trackHeights[size] + 4)} className="relative z-10" />}
      </Slider>
    </Field>
  )
}

export default RangeSlider
