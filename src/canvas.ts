import type { Point, Sketch } from './protocol.ts'

export function paint(canvas: HTMLCanvasElement, stroke: Sketch, from = 0) {
  const context = canvas.getContext('2d')
  const points = stroke.points
  if (!context || from >= points.length) return
  const x = (point: Point) => point[0] * canvas.width
  const y = (point: Point) => point[1] * canvas.height
  context.lineWidth = stroke.width
  context.lineCap = context.lineJoin = 'round'
  context.strokeStyle = context.fillStyle = stroke.color
  context.beginPath()
  if (points.length === 1) {
    context.arc(x(points[0]), y(points[0]), stroke.width / 2, 0, 2 * Math.PI)
    context.fill()
    return
  }
  const first = points[Math.max(0, from - 1)]
  context.moveTo(x(first), y(first))
  for (let i = Math.max(1, from); i < points.length; i++) context.lineTo(x(points[i]), y(points[i]))
  context.stroke()
}

export function wipe(canvas: HTMLCanvasElement) {
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
}
