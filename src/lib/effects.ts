// Short decorations on top of the page. They never block a tap and remove themselves.

const CONFETTI_COLORS = ['#3f6b3a', '#8ba785', '#e0a93b', '#c8553d', '#7fb3d5', '#e8a0bf']
const PAW =
  '<svg viewBox="0 0 24 24" width="30" height="30" fill="#3f6b3a"><ellipse cx="5" cy="11" rx="2.2" ry="3"/><ellipse cx="9.5" cy="6" rx="2.2" ry="3.2"/><ellipse cx="14.5" cy="6" rx="2.2" ry="3.2"/><ellipse cx="19" cy="11" rx="2.2" ry="3"/><path d="M12 11.5c-3 0-6 3.4-6 6.2 0 1.9 1.4 2.8 3 2.8 1.2 0 2-.5 3-.5s1.8.5 3 .5c1.6 0 3-.9 3-2.8 0-2.8-3-6.2-6-6.2z"/></svg>'

const random = (min: number, max: number) => min + Math.random() * (max - min)

/** For everyone who asked their device for less motion, nothing moves. */
export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const running = new Set<string>()

/** Plays an effect on a layer above everything. The same one does not start twice at a time. */
function play(name: string, build: (layer: HTMLElement) => Animation[]) {
  if (running.has(name) || prefersReducedMotion()) return
  running.add(name)
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:100'
  document.body.append(layer)
  void Promise.allSettled(build(layer).map(({ finished }) => finished)).then(() => {
    layer.remove()
    running.delete(name)
  })
}

function addPiece(layer: HTMLElement, css: string): HTMLElement {
  const piece = document.createElement('span')
  piece.style.cssText = `position:absolute;opacity:0;${css}`
  layer.append(piece)
  return piece
}

/** Rains over the whole screen for about two seconds. */
export function confetti() {
  play('confetti', (layer) =>
    Array.from({ length: 80 }, (_, index) => {
      const width = random(6, 11)
      const piece = addPiece(
        layer,
        `left:${random(0, 100)}%;top:-20px;width:${width}px;height:${width * random(0.5, 1.4)}px;` +
          `border-radius:${index % 4 === 0 ? '50%' : '2px'};` +
          `background:${CONFETTI_COLORS[index % CONFETTI_COLORS.length]}`,
      )
      const drift = random(-90, 90)
      const turn = random(-720, 720)
      return piece.animate(
        [
          { opacity: 1, transform: 'translate(0, 0) rotate(0)' },
          { opacity: 1, offset: 0.8 },
          {
            opacity: 0,
            transform: `translate(${drift}px, ${window.innerHeight * random(0.7, 1.05)}px) rotate3d(1, 1, 1, ${turn}deg)`,
          },
        ],
        {
          duration: random(1300, 1900),
          delay: random(0, 350),
          easing: 'cubic-bezier(0.2, 0.5, 0.6, 1)',
        },
      )
    }),
  )
}

/** Paw prints that walk across the screen, one after the other. */
export function pawPrints() {
  play('paws', (layer) => {
    const steps = 9
    const { innerWidth: width, innerHeight: height } = window
    const from = { x: width * 0.05, y: height * 0.85 }
    const to = { x: width * 0.9, y: height * 0.2 }
    const angle = Math.atan2(to.y - from.y, to.x - from.x)
    return Array.from({ length: steps }, (_, step) => {
      const way = step / (steps - 1)
      // Left and right of the line.
      const side = step % 2 === 0 ? 16 : -16
      const x = from.x + (to.x - from.x) * way - Math.sin(angle) * side - 15
      const y = from.y + (to.y - from.y) * way + Math.cos(angle) * side - 15
      const paw = addPiece(layer, `left:${x}px;top:${y}px`)
      paw.innerHTML = PAW
      const rotate = `rotate(${angle + Math.PI / 2}rad)`
      return paw.animate(
        [
          { opacity: 0, transform: `${rotate} scale(1.4)` },
          { opacity: 0.85, transform: `${rotate} scale(1)`, offset: 0.12 },
          { opacity: 0.85, transform: `${rotate} scale(1)`, offset: 0.6 },
          { opacity: 0, transform: `${rotate} scale(1)` },
        ],
        { duration: 1100, delay: step * 110 },
      )
    })
  })
}

const CELEBRATED_KEY = 'celebrated'

/** Confetti for something that lasts all day, only the first time it is seen on this device. */
export function celebrateOnce(id: string, today: string) {
  const stored = JSON.parse(localStorage.getItem(CELEBRATED_KEY) ?? 'null')
  const ids: string[] = stored?.day === today ? stored.ids : []
  if (ids.includes(id)) return
  localStorage.setItem(CELEBRATED_KEY, JSON.stringify({ day: today, ids: [...ids, id] }))
  confetti()
}
