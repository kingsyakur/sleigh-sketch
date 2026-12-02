import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const base = new URL(process.env.TEST_URL ?? 'http://localhost:8888')
const url = new URL('/api/room', base)
url.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
const sockets = []
function client() {
  const socket = new WebSocket(url)
  sockets.push(socket)
  const inbox = []
  socket.addEventListener('message', ({ data }) => inbox.push(JSON.parse(data)))
  const opened = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WebSocket upgrade timed out')), 5000)
    socket.addEventListener('open', () => { clearTimeout(timer); resolve() }, { once: true })
    socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('WebSocket upgrade failed')) }, { once: true })
  })
  return {
    socket,
    opened,
    send: message => socket.send(JSON.stringify(message)),
    async take(match, label) {
      const end = Date.now() + 8000
      do {
        const index = inbox.findIndex(match)
        if (index >= 0) return inbox.splice(index, 1)[0]
        await delay(20)
      } while (Date.now() < end)
      throw new Error(`Timed out waiting for ${label}; last message: ${JSON.stringify(inbox.at(-1))}`)
    },
  }
}

const read = path => fetch(new URL(path, base)).then(result => {
  assert.ok(result.ok, `${path} returned ${result.status}`)
  return result.json()
})
const roomAt = async (peer, phase, round) => (await peer.take(
  m => m.type === 'state' && m.room.phase === phase && (round === undefined || m.room.round === round),
  `${phase} ${round ?? ''}`,
)).room

try {
  const initialHall = await read('/api/hall')
  const doodles = await read('/api/doodle')
  assert.equal(doodles.doodles.length, 6)
  console.log('✓ Netlify Server serves six solo doodles and the Netlify Blobs leaderboard')

  const a = client()
  let b = client()
  const seat = { name: 'Merry', avatar: '🐧', token: randomUUID() }
  await Promise.all([a.opened, b.opened])
  a.send({ type: 'create', name: 'Jingle', avatar: '🦌', token: randomUUID() })
  const { code } = await roomAt(a, 'lobby')
  b.send({ type: 'join', code, ...seat })
  assert.equal((await roomAt(b, 'lobby')).players.length, 2)
  a.send({ type: 'start' })
  let jingle = await roomAt(a, 'draw', 1)
  let merry = await roomAt(b, 'draw', 1)
  assert.equal(jingle.total, 4)
  assert.equal(merry.prompt, undefined)
  assert.equal(jingle.you, jingle.artist)
  console.log('✓ Two WebSocket clients joined by code; the host started four rounds and only the artist sees the prompt')

  const ink = { type: 'ink', id: 'sample', color: '#d83250', width: 7, points: [[.2, .4], [.4, .6]] }
  a.send(ink)
  assert.deepEqual(await b.take(m => m.type === 'ink', 'live stroke'), ink)
  a.send({ type: 'undo' })
  assert.deepEqual(await b.take(m => m.type === 'erase', 'undo'), { type: 'erase', id: 'sample' })
  a.send(ink)
  await b.take(m => m.type === 'ink', 'redrawn stroke')
  a.send({ type: 'clear' })
  assert.deepEqual(await b.take(m => m.type === 'erase', 'clear'), { type: 'erase' })
  a.send(ink)
  await b.take(m => m.type === 'ink', 'redrawn stroke after clear')
  const original = merry.you
  b.socket.close()
  await a.take(m => m.type === 'state' && m.room.players.some(p => p.id === original && !p.online), 'disconnect')
  b = client()
  await b.opened
  b.send({ type: 'resume', code, ...seat })
  merry = await roomAt(b, 'draw', 1)
  assert.equal(merry.you, original)
  assert.equal(merry.ink[0].id, ink.id)
  console.log('✓ Stroke, undo and clear broadcast live; a reconnect restored the correct seat and canvas')

  b.send({ type: 'guess', text: 'incorrect (smoke test)' })
  const miss = await a.take(m => m.type === 'state' && m.room.messages.length === 1, 'incorrect guess')
  assert.equal(miss.room.messages[0].correct, undefined)
  await delay(400)
  b.send({ type: 'guess', text: jingle.prompt })
  const revealed = await roomAt(b, 'reveal', 1)
  assert.equal(revealed.prompt, jingle.prompt)
  assert.ok(revealed.players.find(p => p.id === merry.you).score >= 100)
  console.log('✓ Full round completed: a wrong guess appeared in chat, then a correct guess revealed the answer and awarded points')

  for (let round = 2; round <= 4; round++) {
    ;[jingle, merry] = await Promise.all([roomAt(a, 'draw', round), roomAt(b, 'draw', round)])
    assert.equal(jingle.artist, round % 2 ? jingle.you : merry.you)
    if (round === 2) {
      const prompt = merry.prompt
      b.send(ink)
      await a.take(m => m.type === 'ink', 'second-round stroke')
      b.socket.close()
      await a.take(m => m.type === 'state' && m.room.players.some(p => p.id === original && !p.online), 'scoring player disconnect')
      b = client()
      await b.opened
      b.send({ type: 'resume', code, token: seat.token })
      merry = await roomAt(b, 'draw', 2)
      assert.equal(merry.you, original)
      assert.equal(merry.prompt, prompt)
      assert.deepEqual(merry.ink[0].points, ink.points)
      assert.equal(merry.players.find(p => p.id === original).score, revealed.players.find(p => p.id === original).score)
      console.log('✓ Token-only resume restored the same artist, drawing and points mid-game')
    }
    const [artist, guesser] = jingle.prompt ? [jingle, b] : [merry, a]
    guesser.send({ type: 'guess', text: artist.prompt })
    await roomAt(guesser, 'reveal', round)
  }
  const final = await roomAt(a, 'finished')
  assert.equal(final.round, 4)
  assert.ok(final.players.every(p => p.score > 0))
  let hall
  for (let i = 0; i < 12; i++) {
    hall = await read('/api/hall')
    if (hall.games > initialHall.games) break
    await delay(250)
  }
  assert.equal(hall.games, initialHall.games + 1)
  assert.ok(hall.scores.some(entry => entry.name === 'Jingle'))
  console.log('✓ All four rounds rotated correctly, ended on final scores, and persisted one completed game to Netlify Blobs')
} finally {
  for (const socket of sockets) socket.close()
}
