export const CAKES = ['tier1.svg', 'tier2.svg', 'tier3.svg']
export const ELEMENTS = ['flower.svg', 'star.svg', 'pearl.svg']

export const COLORS = [
  { name: 'Vanilla', code: '#F3E5AB' },
  { name: 'Rose', code: '#F4A0B0' },
  { name: 'Ivory', code: '#FFFFF0' },
  { name: 'Blue', code: '#A8C8E8' },
  { name: 'Green', code: '#A8D8A8' },
  { name: 'Pink', code: '#FFB6C1' },
  { name: 'Orange', code: '#FFCBA4' },
  { name: 'Yellow', code: '#FFF176' },
  { name: 'Lavender', code: '#C9B1E8' },
  { name: 'Lime', code: '#C8E6A0' },
]

export interface CanvasElement {
  id: string
  type: 'cake' | 'element'
  src: string
  x: number
  y: number
  width: number
  height: number
  scaleX?: number
  scaleY?: number
  rotation?: number
}

export interface DesignState {
  name: string
  selectedTier: number | null
  frostingColor: string
  elements: CanvasElement[]
  selectedId: string | null
}