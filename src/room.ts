import { paint, wipe } from './canvas.ts'
import { avatarIcon } from './avatars.ts'
import { avatars, colors, widths } from './protocol.ts'
import type { ClientMessage, Ink, Point, RoomView, ServerMessage } from './protocol.ts'
import { button, celebrate, el, input, line, say, status } from './ui.ts'
import type { Screen } from './ui.ts'

type Entry = Extract<ClientMessage, { type: 'create' | 'join' | 'resume' }>
const invite = (code: string) => {
  const url = new URL(location.pathname, location.href)
  url.searchParams.set('room', code)
  return url.href
}
const seatKey = (code: string) => `sleigh-sketch:seat:${code}`
function savedSeat(code: string) {
  try {
    const token = sessionStorage.getItem(seatKey(code))
    if (token && /^[a-f0-9-]{36}$/.test(token)) return token
  } catch {}
}
function saveSeat(code: string, token?: string) {
  try {
    if (token) sessionStorage.setItem(seatKey(code), token)
    else sessionStorage.removeItem(seatKey(code))
  } catch {}
}
function setRoomURL(code?: string) {
  const url = new URL(location.href)
  if (code) url.searchParams.set('room', code)
  else url.searchParams.delete('room')
  if (url.href !== location.href) history.replaceState(history.state, '', url)
}

export function initRoom(show: (view: Screen) => void) {
  const board = el<HTMLCanvasElement>('board')
  const roomCode = input('room-code')
  const guess = input('guess')
  let avatar: string = avatars[0]
  let color: string = colors[0]
  let width: number = widths[1]
  let connection: WebSocket | undefined
  let state: RoomView | undefined
  let ink: Ink[] = []
  let stroke: string | undefined
  let pointer: number | undefined
  let queued: Point[] = []
  let frame = 0
  let retry: ReturnType<typeof setTimeout> | undefined
  let attempt = 0
  let clockOffset = 0

  function swatches<T>(id: string, options: readonly T[], get: () => T, pick: (value: T) => void, render: (b: HTMLButtonElement, value: T, index: number) => void) {
    const controls = options.map((value, index) => {
      const control = document.createElement('button')
      control.type = 'button'
      render(control, value, index)
      control.setAttribute('aria-pressed', String(value === get()))
      control.onclick = () => {
        pick(value)
        controls.forEach((b, i) => b.setAttribute('aria-pressed', String(index === i)))
      }
      return control
    })
    el(id).append(...controls)
  }

  const avatarNames = ['Reindeer', 'Elf', 'Penguin', 'Snowman', 'Teddy bear', 'Fox', 'Santa', 'Polar bear']
  swatches('avatars', avatars, () => avatar, value => { avatar = value }, (b, v, i) => {
    b.append(avatarIcon(v))
    b.setAttribute('aria-label', avatarNames[i])
  })
  const colorNames = ['Plum', 'Berry', 'Orange', 'Yellow', 'Green', 'Blue', 'Lavender', 'White']
  swatches('colors', colors, () => color, value => { color = value }, (b, v, i) => {
    b.style.setProperty('--ink', v)
    b.setAttribute('aria-label', colorNames[i])
    b.title = colorNames[i]
  })
  swatches('widths', widths, () => width, value => { width = value }, (b, v, i) => {
    const n = ['Fine', 'Medium', 'Bold'][i]
    b.style.setProperty('--dot', `${v + 1}px`)
    b.setAttribute('aria-label', `${n} brush`)
    b.title = `${n} brush`
  })

  function setJoin(open: boolean) {
    el('join-fields').hidden = !open
    button('join-toggle').setAttribute('aria-expanded', String(open))
  }
  const requested = new URL(location.href).searchParams.get('room')?.toUpperCase()
  if (requested && /^[A-Z]{4}$/.test(requested)) {
    roomCode.value = requested
    setJoin(true)
  }
  button('join-toggle').onclick = () => {
    const open = el('join-fields').hidden
    setJoin(open)
    if (open) roomCode.focus()
  }
  roomCode.oninput = () => { roomCode.value = roomCode.value.toUpperCase().replace(/[^A-Z]/g, '') }
  roomCode.onkeydown = event => {
    if (event.key === 'Enter') {
      event.preventDefault()
      el<HTMLFormElement>('profile').requestSubmit(button('join'))
    }
  }
  el<HTMLFormElement>('profile').onsubmit = event => {
    event.preventDefault()
    const joining = (event.submitter as HTMLButtonElement | null)?.value === 'join'
    if (joining && !/^[A-Z]{4}$/.test(roomCode.value)) {
      status('entry-error', 'Enter the four-letter room code.')
      roomCode.focus()
      return
    }
    const code = roomCode.value
    const token = joining ? savedSeat(code) : undefined
    connect(token
      ? { type: 'resume', code, token }
      : { type: joining ? 'join' : 'create', token: crypto.randomUUID(), code, name: input('name').value, avatar })
  }

  function connect(entry: Entry) {
    clearTimeout(retry)
    button('start-solo').disabled = true
    if (!state) status('entry-error', entry.type === 'resume' ? 'Rejoining your room…' : 'Opening the workshop…')
    const previous = connection
    const url = new URL('/api/room', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(url)
    connection = socket
    previous?.close()
    socket.onopen = () => socket.send(JSON.stringify(entry))
    socket.onmessage = (event: MessageEvent<string>) => {
      if (connection !== socket) return
      const message = JSON.parse(event.data) as ServerMessage
      if (message.type === 'error') {
        if (state && message.code !== 'missing') {
          status('room-status', message.text)
        } else {
          if (entry.type === 'resume' && entry.code && message.code === 'missing') saveSeat(entry.code)
          leave()
          status('entry-error', message.text)
        }
      } else if (message.type === 'state') {
        attempt = 0
        status('entry-error', '')
        status('room-status', '')
        const first = !state
        if (first) {
          saveSeat(message.room.code, entry.token)
          setRoomURL(message.room.code)
        }
        render(message.room)
        if (first) show('room')
      } else if (message.type === 'ink') {
        let target = ink.at(-1)
        const from = target?.id === message.id ? target.points.length : 0
        if (target?.id !== message.id) {
          if (message.color === undefined || message.width === undefined) return
          target = { id: message.id, color: message.color, width: message.width, points: [] }
          ink.push(target)
        }
        target.points.push(...message.points)
        paint(board, target, from)
      } else if (message.type === 'erase') {
        ink = message.id ? ink.filter(s => s.id !== message.id) : []
        drawAll()
      }
    }
    socket.onclose = event => {
      if (connection !== socket) return
      if (!state || event.code === 4001) {
        if (event.code === 4001) {
          const code = state?.code ?? entry.code
          if (code) saveSeat(code)
        }
        leave()
        status('entry-error', event.code === 4001 ? 'This seat is open in another tab.' : 'Could not reach the workshop. Please try again.')
        return
      }
      status('room-status', event.code === 1012 ? 'The workshop is restarting. Rejoining…' : 'Connection lost. Rejoining your room…')
      const resume: Entry = { type: 'resume', token: entry.token, code: state.code }
      const delay = attempt++ === 0 && event.code === 1012 ? 0 : Math.min(800 * 2 ** Math.min(attempt - 1, 4), 8000)
      retry = setTimeout(() => connect(resume), delay)
    }
  }

  function leave() {
    clearTimeout(retry)
    const socket = connection
    connection = undefined
    socket?.close()
    state = undefined
    attempt = 0
    stopStroke()
    button('start-solo').disabled = false
    show('landing')
  }

  function send(message: ClientMessage) {
    if (connection?.readyState === WebSocket.OPEN) {
      connection.send(JSON.stringify(message))
      return true
    }
    return false
  }

  function drawAll() {
    wipe(board)
    ink.forEach(stroke => paint(board, stroke))
  }

  function updateClock() {
    const left = Math.max(0, (state?.deadline ?? 0) - (Date.now() + clockOffset))
    const seconds = Math.ceil(left / 1000)
    const drawing = state?.phase === 'draw'
    say('timer', drawing ? `${seconds}s` : '✦')
    el('timer').classList.toggle('urgent', drawing && seconds <= 10)
    el('timer-fill').style.width = `${drawing ? Math.min(100, left / 700) : 100}%`
  }
  setInterval(() => { if (state?.phase === 'draw') updateClock() }, 180)

  function render(room: RoomView) {
    const previous = state
    state = room
    clockOffset = room.serverTime - Date.now()
    const host = room.host === room.you
    const artist = room.artist === room.you
    const lobby = room.phase === 'lobby'
    const finished = room.phase === 'finished'
    const drawing = room.phase === 'draw'
    const reveal = room.phase === 'reveal'
    const active = room.players.filter(p => p.online).length
    const solved = room.guessed.includes(room.you)
    const artistName = room.players.find(p => p.id === room.artist)?.name ?? 'The artist'
    if (previous?.round !== room.round || !drawing) stopStroke()
    say('badge-code', room.code)
    say('room-title', lobby ? 'Party room' : finished ? 'Final scores' : 'Sketch party')
    el<HTMLAnchorElement>('second-tab').href = invite(room.code)
    el('waiting').hidden = !lobby
    el('drawing').hidden = lobby || finished
    el('finished').hidden = !finished
    button('start-game').hidden = !host
    button('start-game').disabled = active < 2
    say('waiting-note', active < 2 ? 'You need at least two players to start.' : host ? 'Your sleigh is ready to go!' : 'Waiting for the host to start…')
    button('play-again').hidden = !host
    say('player-count', `${active} online`)
    const ranked = [...room.players].sort((a, b) => b.score - a.score)
    el('players').replaceChildren(...ranked.map(p => {
      const row = line(`${p.name}${p.id === room.you ? ' (you)' : ''}${!p.online ? ' · offline' : p.id === room.host ? ' · host' : ''}`, `${p.score} pts`, p.avatar)
      row.classList.toggle('offline', !p.online)
      return row
    }))
    if (finished) {
      el('podium').replaceChildren(...ranked.slice(0, 3).map((p, i) => line(`#${i + 1} ${p.name}`, `${p.score} pts`, p.avatar)))
      if (previous?.phase !== 'finished') celebrate()
    }
    if (drawing || reveal) {
      say('round-label', `ROUND ${room.round} / ${room.total}`)
      say('round-title', reveal ? 'The answer was…' : artist ? 'You’re drawing!' : `${artistName} is drawing`)
      say('word', room.prompt ?? room.hint ?? '')
      say('viewer-note', reveal ? 'Next round in a moment…' : solved ? '✓ You got it! Hang tight for the next round.' : 'Watch the sketch and type your guess.')
      el('viewer-note').hidden = drawing && artist
      el('tools').hidden = !drawing || !artist
      board.classList.toggle('drawable', drawing && artist)
      ink = room.ink
      drawAll()
      updateClock()
    }
    el('chat').hidden = lobby || finished
    guess.disabled = !drawing || artist || solved
    el<HTMLButtonElement>('guess-form').querySelector('button')!.disabled = guess.disabled
    guess.placeholder = artist ? 'You’re the artist' : solved ? 'You guessed it!' : 'Type a guess…'
    if (previous?.round !== room.round) guess.value = ''
    if (previous?.round !== room.round || JSON.stringify(previous?.messages) !== JSON.stringify(room.messages)) {
      const list = el('messages')
      list.replaceChildren(...room.messages.map(m => {
        const item = document.createElement('li')
        const name = document.createElement('b')
        name.textContent = m.name
        item.append(name, ` ${m.text}`)
        item.classList.toggle('correct', !!m.correct)
        return item
      }))
      if (!room.messages.length) {
        const item = document.createElement('li')
        item.className = 'muted'
        item.textContent = 'No guesses yet.'
        list.append(item)
      }
      list.scrollTop = list.scrollHeight
    }
  }

  button('leave-room').onclick = () => {
    setRoomURL()
    leave()
  }
  button('copy-room').onclick = async () => {
    if (!state) return
    const url = invite(state.code)
    try {
      await navigator.clipboard.writeText(url)
      status('room-status', 'Invite link copied. Send it to a friend!')
    } catch {
      status('room-status', `Share this invite: ${url}`)
    }
  }
  button('start-game').onclick = () => { send({ type: 'start' }) }
  button('play-again').onclick = () => { send({ type: 'reset' }) }
  button('undo').onclick = () => { send({ type: 'undo' }) }
  button('clear').onclick = () => { send({ type: 'clear' }) }
  el<HTMLFormElement>('guess-form').onsubmit = event => {
    event.preventDefault()
    const value = guess.value.trim()
    if (value && send({ type: 'guess', text: value })) guess.value = ''
  }

  function point(event: PointerEvent): Point {
    const rect = board.getBoundingClientRect()
    const clamp = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 10_000) / 10_000
    return [clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height)]
  }
  function flush() {
    frame = 0
    if (!stroke) return
    while (queued.length) send({ type: 'ink', id: stroke, points: queued.splice(0, 32) })
  }
  function stopStroke() {
    cancelAnimationFrame(frame)
    frame = 0
    queued = []
    if (pointer !== undefined && board.hasPointerCapture(pointer)) board.releasePointerCapture(pointer)
    stroke = undefined
    pointer = undefined
  }
  board.onpointerdown = event => {
    if (pointer !== undefined || event.button !== 0 || state?.phase !== 'draw' || state.artist !== state.you) return
    const id = crypto.randomUUID()
    if (!send({ type: 'ink', id, points: [point(event)], color, width })) return
    stroke = id
    pointer = event.pointerId
    board.setPointerCapture(pointer)
  }
  board.onpointermove = event => {
    if (event.pointerId !== pointer || !stroke) return
    const coalesced = event.getCoalescedEvents?.()
    queued.push(...(coalesced?.length ? coalesced : [event]).map(point))
    if (!frame) frame = requestAnimationFrame(flush)
  }
  board.onpointerup = board.onpointercancel = board.onlostpointercapture = event => {
    if (event.pointerId !== pointer) return
    cancelAnimationFrame(frame)
    flush()
    stopStroke()
  }
  if (requested && /^[A-Z]{4}$/.test(requested)) {
    const token = savedSeat(requested)
    if (token) connect({ type: 'resume', code: requested, token })
  }
}
