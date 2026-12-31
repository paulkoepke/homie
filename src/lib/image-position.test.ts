import { expect, it } from 'vitest'
import { dragPosition } from './image-position'

const frame = { width: 300, height: 200 }
const portrait = { width: 600, height: 800 } // 200 pixels are hidden vertically
const landscape = { width: 800, height: 400 } // 100 pixels are hidden horizontally

it.each([
  ['down shows more of the top', { x: 0, y: 50 }, portrait, 25],
  ['up shows more of the bottom', { x: 0, y: -50 }, portrait, 75],
  ['sideways does not move a portrait', { x: 80, y: 0 }, portrait, 50],
  ['right shows more of the left', { x: 20, y: 0 }, landscape, 30],
  ['stops at the edge', { x: 0, y: 500 }, portrait, 0],
  ['does nothing if the picture fits', { x: 50, y: 50 }, { width: 600, height: 400 }, 50],
])('dragging: %s', (_, drag, picture, expected) => {
  expect(dragPosition(50, drag, frame, picture)).toBe(expected)
})
