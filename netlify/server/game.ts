import { randomInt, randomUUID } from 'node:crypto'
import { avatars, colors, widths } from '../../src/protocol.ts'
import type { Ink, Phase, PlayerView, Point, RoomView, Score, ServerMessage } from '../../src/protocol.ts'
import { normalize, words } from './words.ts'

type Peer = { send: (data: string) => void; close: (code?: number, reason?: string) => void }
type Player = Omit<PlayerView, 'online'> & { token: string; peer?: Peer }
type Room = {
  id: string; code: string; host: string; phase: Phase; players: Player[]; order: string[];
  round: number; total: number; artist?: string; prompt?: string; used: Set<string>;
  deadline?: number; guessed: Set<string>; ink: Ink[]; messages: RoomView['messages'];
  timer?: ReturnType<typeof setTimeout>; idle?: ReturnType<typeof setTimeout>; points: number;
}
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const maxRoomSize = 10
const roundMs = 70_000
const emit = (peer: Peer, data: ServerMessage) => peer.send(JSON.stringify(data))
const error = (peer: Peer, code: string, text: string) => emit(peer, { type: 'error', code, text })
const isPoint = (value: unknown): value is Point => Array.isArray(value) && value.length === 2 &&
  value.every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1)

export function createGame(saveGame: (id: string, scores: Score[]) => void) {
  const rooms = new Map<string, Room>()

  function view(room: Room, you: string): RoomView {
    const { code, host, phase, round, total, artist, deadline, ink, messages } = room
    const prompt = room.phase !== 'draw' || artist === you ? room.prompt : undefined
    const hint = room.phase === 'draw' && !prompt ? room.prompt?.replace(/[a-z]/g, '_').split(' ').map(s => s.split('').join(' ')).join('  /  ') : undefined
    const players = room.players.map(({ id, name, avatar, score, peer }) => ({ id, name, avatar, score, online: !!peer }))
    return { code, you, host, phase, players, round, total, artist, prompt, hint, deadline, serverTime: Date.now(), guessed: [...room.guessed], ink, messages }
  }

  function publish(room: Room) {
    for (const player of room.players) {
      if (player.peer) emit(player.peer, { type: 'state', room: view(room, player.id) })
    }
  }

  function broadcast(room: Room, data: ServerMessage) {
    for (const player of room.players) if (player.peer) emit(player.peer, data)
  }

  function expire(room: Room) {
    clearTimeout(room.idle)
    if (!room.players.some(p => p.peer)) {
      room.idle = setTimeout(() => {
        clearTimeout(room.timer)
        rooms.delete(room.code)
      }, 90_000).unref()
    }
  }

  function chooseHost(room: Room) {
    if (!room.players.find(p => p.id === room.host)?.peer) {
      room.host = room.players.find(p => p.peer)?.id ?? room.host
    }
  }

  function nextRound(room: Room) {
    if (room.round === room.total) {
      room.phase = 'finished'
      room.deadline = undefined
      saveGame(room.id, room.players.map(({ name, avatar, score }) => ({ name, avatar, score })))
      publish(room)
      return
    }
    const artist = room.order[room.round % room.order.length]
    if (!room.players.some(p => p.id === artist && p.peer)) {
      room.round++
      nextRound(room)
      return
    }
    room.round++
    room.artist = artist
    room.phase = 'draw'
    room.guessed.clear()
    room.ink = []
    room.points = 0
    room.messages = []
    const available = words.filter(word => !room.used.has(word))
    room.prompt = available[randomInt(available.length)]
    room.used.add(room.prompt)
    room.deadline = Date.now() + roundMs
    room.timer = setTimeout(() => reveal(room), roundMs).unref()
    publish(room)
  }

  function reveal(room: Room) {
    clearTimeout(room.timer)
    room.phase = 'reveal'
    room.deadline = Date.now() + 3200
    room.timer = setTimeout(() => nextRound(room), 3200).unref()
    publish(room)
  }

  function everyoneGuessed(room: Room) {
    const active = room.players.filter(p => p.peer && p.id !== room.artist)
    return active.length > 0 && active.every(p => room.guessed.has(p.id))
  }

  function addMessage(room: Room, message: RoomView['messages'][number]) {
    room.messages.push(message)
    if (room.messages.length > 24) room.messages.shift()
  }

  function connect(peer: Peer) {
    let room: Room | undefined
    let player: Player | undefined
    let lastGuess = 0
    let windowStart = 0
    let messageCount = 0
    const handshake = setTimeout(() => { if (!player) peer.close(1008, 'Choose a room') }, 15_000).unref()

    function receive(raw: unknown) {
      if (typeof raw !== 'string' || raw.length > 12_000) return
      const now = Date.now()
      if (now - windowStart >= 1000) {
        messageCount = 0
        windowStart = now
      }
      if (++messageCount > 120) return
      let data: Record<string, unknown>
      try {
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
        data = parsed
      } catch {
        return error(peer, 'invalid', 'That message could not be read.')
      }
      if (!room || !player) {
        const { type, token, code, name, avatar } = data
        if (type !== 'create' && type !== 'join' && type !== 'resume') return error(peer, 'invalid', 'Join a room first.')
        if (typeof token !== 'string' || !/^[a-f0-9-]{36}$/.test(token)) return error(peer, 'invalid', 'Your session could not be identified.')
        if (type === 'create') {
          if (rooms.size >= 100) return error(peer, 'full', 'The workshop is busy. Try again in a moment.')
          let newCode = ''
          do {
            newCode = Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join('')
          } while (rooms.has(newCode))
          room = { id: randomUUID(), code: newCode, host: '', phase: 'lobby', players: [], order: [], round: 0, total: 0, guessed: new Set(), ink: [], messages: [], used: new Set(), points: 0 }
        } else {
          room = typeof code === 'string' ? rooms.get(code.toUpperCase()) : undefined
          if (!room) return error(peer, 'missing', type === 'resume' ? 'That room is no longer open. The server may have restarted. You can make a fresh room below.' : 'No room found with that code. Check the invite and try again.')
        }

        player = room.players.find(p => p.token === token)
        if (!player) {
          if (type === 'resume') return error(peer, 'missing', 'Your seat is no longer in this room. Join again or start a new one.')
          if (room.phase !== 'lobby') return error(peer, 'started', 'This sleigh already left! Ask your friends for the next game.')
          if (room.players.length >= maxRoomSize) return error(peer, 'full', 'This sleigh is full (10 players).')
          if (typeof name !== 'string' || !name.trim() || name.trim().length > 20 || typeof avatar !== 'string' || !avatars.some(a => a === avatar)) {
            return error(peer, 'profile', 'Choose an avatar and enter a name of 1–20 characters.')
          }
          const displayName = name.trim().replace(/\s+/g, ' ')
          if (room.players.some(p => p.name.toLowerCase() === displayName.toLowerCase())) return error(peer, 'name', 'That name is taken in this room. Try another.')
          player = { id: randomUUID(), token, name: displayName, avatar, score: 0 }
          room.players.push(player)
        }
        const oldPeer = player.peer
        player.peer = peer
        if (oldPeer && oldPeer !== peer) oldPeer.close(4001, 'Seat moved to another tab')
        rooms.set(room.code, room)
        chooseHost(room)
        clearTimeout(handshake)
        expire(room)
        publish(room)
        return
      }

      if (player.peer !== peer) return
      const type = data.type
      if (type === 'start' && room.phase === 'lobby' && player.id === room.host) {
        room.order = room.players.filter(p => p.peer).map(p => p.id)
        if (room.order.length < 2) return error(peer, 'players', 'Invite at least one friend to start.')
        room.total = room.order.length * 2
        nextRound(room)
      } else if (type === 'reset' && room.phase === 'finished' && player.id === room.host) {
        room.id = randomUUID()
        room.phase = 'lobby'
        room.players = room.players.filter(p => p.peer)
        for (const p of room.players) p.score = 0
        room.round = room.total = 0
        room.artist = room.prompt = undefined
        room.used.clear()
        room.guessed.clear()
        room.messages = []
        room.ink = []
        publish(room)
      } else if (room.phase === 'draw' && (room.deadline ?? 0) > now) {
        if (type === 'guess' && player.id !== room.artist && !room.guessed.has(player.id)) {
          if (typeof data.text !== 'string' || now - lastGuess < 350) return
          const guess = data.text.trim().slice(0, 100)
          if (!guess) return
          lastGuess = now
          if (normalize(guess) === normalize(room.prompt ?? '')) {
            const points = 100 + Math.ceil(400 * ((room.deadline ?? now) - now) / roundMs)
            room.guessed.add(player.id)
            player.score += points
            const artist = room.players.find(p => p.id === room?.artist)
            if (artist) artist.score += 75
            addMessage(room, { name: player.name, text: `guessed it! +${points}`, correct: true })
            if (everyoneGuessed(room)) return reveal(room)
          } else {
            addMessage(room, { name: player.name, text: guess })
          }
          publish(room)
        } else if (player.id === room.artist && type === 'ink') {
          const { id, points, color, width } = data
          if (typeof id !== 'string' || !/^[a-z0-9-]{1,40}$/i.test(id) ||
              !Array.isArray(points) || points.length < 1 || points.length > 32 || !points.every(isPoint)) return
          const last = room.ink.at(-1)
          if (last?.id === id) {
            if (last.points.length + points.length > 2500 || room.points + points.length > 18_000) return
            last.points.push(...points)
            room.points += points.length
            broadcast(room, { type: 'ink', id, points })
          } else if (room.ink.length < 240 && room.points + points.length <= 18_000 &&
              !room.ink.some(stroke => stroke.id === id) && typeof color === 'string' && typeof width === 'number' &&
              colors.some(c => c === color) && widths.some(w => w === width)) {
            room.ink.push({ id, color, width, points })
            room.points += points.length
            broadcast(room, { type: 'ink', id, points, color, width })
          }
        } else if (player.id === room.artist && type === 'clear') {
          room.ink = []
          room.points = 0
          broadcast(room, { type: 'erase' })
        } else if (player.id === room.artist && type === 'undo') {
          const stroke = room.ink.pop()
          if (stroke) {
            room.points -= stroke.points.length
            broadcast(room, { type: 'erase', id: stroke.id })
          }
        }
      }
    }

    function disconnect() {
      clearTimeout(handshake)
      if (!room || !player || player.peer !== peer) return
      player.peer = undefined
      chooseHost(room)
      expire(room)
      if (room.phase === 'draw' && everyoneGuessed(room)) return reveal(room)
      publish(room)
    }

    return { receive, disconnect }
  }

  return { connect }
}
