import { getWebSockets, onShutdown, upgradeWebSocket } from '@netlify/server'
import { createGame } from './game.ts'
import { flushHall, readHall, saveGame } from './hall.ts'
import { dailyDoodle } from './doodles.ts'

const game = createGame(saveGame)

onShutdown(async () => {
  for (const socket of getWebSockets()) {
    socket.close(1012, 'Server restarting')
  }
  await flushHall()
})

export default async (request: Request) => {
  const { pathname, origin } = new URL(request.url)
  if (pathname === '/api/room') {
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Connect with a WebSocket client.', { status: 426 })
    }
    const clientOrigin = request.headers.get('origin')
    if (clientOrigin && clientOrigin !== origin) return new Response('Invalid origin.', { status: 403 })
    const { socket, response } = upgradeWebSocket(request, { idleTimeout: 30 })
    const connection = game.connect(socket)
    socket.onmessage = event => connection.receive(event.data)
    socket.onclose = connection.disconnect
    return response
  }
  if (pathname === '/api/doodle' && request.method === 'GET') {
    return Response.json(dailyDoodle(), { headers: { 'cache-control': 'no-store' } })
  }
  if (pathname === '/api/hall' && request.method === 'GET') {
    try {
      return Response.json(await readHall(), { headers: { 'cache-control': 'no-store' } })
    } catch (error) {
      console.error('Could not read Sleigh Sketch Hall of Fame', error)
      return Response.json({ error: 'The Hall of Fame is taking a snow day. Try again shortly.' }, { status: 503 })
    }
  }
  return new Response('Not found', { status: 404 })
}

export const config = { path: '/api/*' }
