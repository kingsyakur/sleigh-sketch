import { paint, wipe } from './canvas.ts'
import type { Sketch } from './protocol.ts'
import { button, celebrate, el, input, say, status } from './ui.ts'
import type { Screen } from './ui.ts'

type Doodle = { answer: string; aliases: string[]; clue: string; strokes: Sketch[] }
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export function initSolo(show: (view: Screen) => void) {
  const canvas = el<HTMLCanvasElement>('doodle-board')
  const field = input('solo-guess')
  const form = el<HTMLFormElement>('solo-guess-form')
  let controller: AbortController | undefined
  let doodles: Doodle[] = []
  let index = 0
  let solved = 0
  let done = true
  let frame = 0

  function setControls(playing: boolean, replay = playing) {
    field.disabled = !playing
    form.querySelector('button')!.disabled = !playing
    button('hint').disabled = !playing
    button('skip').disabled = !playing
    button('replay').disabled = !replay
  }

  function replay() {
    cancelAnimationFrame(frame)
    wipe(canvas)
    const strokes = doodles[index]?.strokes
    if (!strokes) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      strokes.forEach(stroke => paint(canvas, stroke))
      return
    }
    const started = performance.now()
    let previous = -1
    const tick = (now: number) => {
      const step = (now - started) / 230
      const complete = Math.floor(step)
      if (previous !== complete || complete < strokes.length) {
        wipe(canvas)
        for (let i = 0; i < complete && i < strokes.length; i++) paint(canvas, strokes[i])
        const drawing = strokes[complete]
        if (drawing) paint(canvas, { ...drawing, points: drawing.points.slice(0, Math.max(1, Math.ceil((step % 1) * drawing.points.length))) })
      }
      previous = complete
      if (complete < strokes.length) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  function loadDoodle() {
    done = false
    field.value = ''
    say('solo-progress', `DOODLE ${index + 1} / ${doodles.length} · ${solved} SOLVED`)
    say('doodle-title', 'The elf is drawing…')
    status('solo-feedback', '')
    button('next-doodle').hidden = true
    setControls(true)
    replay()
  }

  async function start() {
    controller?.abort()
    const request = new AbortController()
    controller = request
    show('solo')
    doodles = []
    index = solved = 0
    done = true
    cancelAnimationFrame(frame)
    wipe(canvas)
    setControls(false)
    button('retry-solo').hidden = button('next-doodle').hidden = true
    say('solo-progress', 'DAILY SKETCHBOOK')
    say('doodle-title', 'Sharpening the pencil…')
    status('solo-feedback', '')
    try {
      const result = await fetch('/api/doodle', { signal: request.signal })
      if (!result.ok) throw new Error()
      const data: { doodles: Doodle[] } = await result.json()
      if (request.signal.aborted) return
      if (!data.doodles.length) throw new Error()
      doodles = data.doodles
      loadDoodle()
    } catch {
      if (request.signal.aborted) return
      say('doodle-title', 'The elf is out for cocoa')
      status('solo-feedback', 'The sketchbook did not load. Try again in a moment.')
      button('retry-solo').hidden = false
    }
  }

  function complete(correct: boolean) {
    if (done) return
    done = true
    if (correct) solved++
    say('doodle-title', `It’s ${doodles[index].answer}!`)
    say('solo-progress', `DOODLE ${index + 1} / ${doodles.length} · ${solved} SOLVED`)
    const last = index + 1 === doodles.length
    const note = correct ? 'Nice sketch sleuthing!' : 'The elf gets this one.'
    status('solo-feedback', last ? `${note} You solved ${solved} of ${doodles.length} doodles.` : note)
    setControls(false, true)
    button('next-doodle').textContent = last ? 'Play again ↻' : 'Next doodle →'
    button('next-doodle').hidden = false
    button('next-doodle').focus()
    if (correct) celebrate()
  }

  button('start-solo').onclick = start
  button('retry-solo').onclick = start
  button('leave-solo').onclick = () => {
    controller?.abort()
    cancelAnimationFrame(frame)
    show('landing')
  }
  button('replay').onclick = replay
  button('next-doodle').onclick = () => {
    if (index + 1 === doodles.length) {
      index = solved = 0
    } else index++
    loadDoodle()
    field.focus()
  }
  button('hint').onclick = () => { if (!done) status('solo-feedback', `Hint: ${doodles[index].clue}`) }
  button('skip').onclick = () => complete(false)
  form.onsubmit = event => {
    event.preventDefault()
    const guess = normalize(field.value)
    if (done || !guess) return
    const { answer, aliases } = doodles[index]
    if ([answer, ...aliases].some(value => normalize(value) === guess)) complete(true)
    else {
      status('solo-feedback', 'Not quite! Try another guess or ask for a hint.')
      field.select()
    }
  }
}
