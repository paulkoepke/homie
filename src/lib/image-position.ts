/** Percent, like CSS object-position. A picture that fills its frame only sticks out in one direction. */
export const CENTERED = 50

export const clampPosition = (position: number) => Math.min(100, Math.max(0, Math.round(position)))

interface Size {
  width: number
  height: number
}

/** The position after dragging a picture that fills the frame by some pixels. */
export function dragPosition(
  start: number,
  drag: { x: number; y: number },
  frame: Size,
  picture: Size,
): number {
  if (!picture.width || !picture.height) return start
  const scale = Math.max(frame.width / picture.width, frame.height / picture.height)
  const hiddenX = picture.width * scale - frame.width
  const hiddenY = picture.height * scale - frame.height
  const [moved, hidden] = hiddenX > hiddenY ? [drag.x, hiddenX] : [drag.y, hiddenY]
  // Less than a pixel is only rounding, the picture fits.
  if (hidden < 1) return start
  // Moving the picture down shows more of its top.
  return clampPosition(start - (moved / hidden) * 100)
}
