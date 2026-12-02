import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { createGame } from '../netlify/server/game.ts'
import { dailyDoodle } from '../netlify/server/doodles.ts'
import { words } from '../netlify/server/words.ts'

function setup() {
  const game = createGame(() => {})
  const peer = (name, avatar) => {
    const inbox = []
    const token = randomUUID()
    const socket = { send: text => inbox.push(JSON.parse(text)), close() {} }
    const connection = game.connect(socket)
    const send = message => connection.receive(JSON.stringify(message))
    const enter = (type, code) => send({ type, code, name, avatar, token })
    const last = () => inbox.at(-1)
    const state = () => inbox.findLast(m => m.type === 'state')?.room
    return { enter, send, state, last, inbox, ...connection }
  }
  return { a: peer('Holly', '🦌'), b: peer('Ivy', '🐧') }
}

test('room requires two players, reserves the word for the artist, and awards points', () => {
  const { a, b } = setup()
  a.enter('create')
  assert.match(a.state().code, /^[A-Z]{4}$/)
  a.send({ type: 'start' })
  assert.equal(a.last().code, 'players')
  b.enter('join', a.state().code)
  b.send({ type: 'start' })
  assert.equal(a.state().phase, 'lobby')
  a.send({ type: 'start' })
  assert.equal(a.state().total, 4)
  assert.ok(words.includes(a.state().prompt))
  assert.equal(b.state().prompt, undefined)
  assert.match(b.state().hint, /_/)
  b.send({ type: 'guess', text: '' })
  assert.deepEqual(b.state().messages, [])
  b.send({ type: 'guess', text: a.state().prompt.toUpperCase() })
  assert.equal(b.state().phase, 'reveal')
  assert.ok(b.state().players[1].score >= 100)
  assert.equal(b.state().players[0].score, 75)
})

test('invalid input and missing room are friendly; viewers cannot draw or clear', () => {
  const { a, b } = setup()
  b.receive('null')
  assert.equal(b.last().code, 'invalid')
  b.enter('resume', 'NOPE')
  assert.equal(b.last().code, 'missing')
  a.enter('create')
  b.enter('join', a.state().code)
  a.send({ type: 'start' })
  const mark = { type: 'ink', id: 'mark', color: '#2e2640', width: 7, points: [[.25, .5]] }
  b.send(mark)
  a.send({ ...mark, points: [[-1, 0]] })
  assert.notEqual(b.last().type, 'ink')
  a.send(mark)
  assert.deepEqual(b.last(), mark)
  b.send({ type: 'clear' })
  assert.equal(b.last().type, 'ink')
  a.send({ type: 'undo' })
  assert.deepEqual(b.last(), { type: 'erase', id: 'mark' })
  a.disconnect()
  assert.equal(b.state().host, b.state().you)
  assert.equal(b.state().players[0].online, false)
})

test('daily solo collection rotates, contains distinct answers, and has paintable geometry', () => {
  const first = dailyDoodle(0)
  const next = dailyDoodle(86_400_000)
  assert.equal(first.doodles.length, 6)
  assert.equal(new Set(first.doodles.map(d => d.answer)).size, 6)
  assert.equal(next.doodles[0].answer, first.doodles[1].answer)
  assert.ok(first.doodles.every(d => d.clue && d.strokes.every(s => s.points.length &&
    s.points.every(p => p.every(n => n >= 0 && n <= 1)))))
})
