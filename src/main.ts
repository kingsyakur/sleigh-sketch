import './style.css'
import { initRoom } from './room.ts'
import { initSolo } from './solo.ts'
import { el, line, status } from './ui.ts'
import type { Hall } from './protocol.ts'

function show(view: 'landing' | 'room' | 'solo') {
  for (const screen of ['landing', 'room', 'solo']) el(screen).hidden = screen !== view
  document.body.scrollTop = 0
  window.scrollTo({ top: 0, behavior: 'instant' })
}

initSolo(show)
initRoom(show)

const dialog = el<HTMLDialogElement>('hall')
el('show-hall').onclick = async () => {
  const scores = el('hall-scores')
  scores.replaceChildren()
  status('hall-status', 'Loading the leaderboard…')
  dialog.showModal()
  try {
    const response = await fetch('/api/hall')
    if (!response.ok) throw new Error()
    const hall: Hall = await response.json()
    status('hall-status', hall.games ? `${hall.games} completed ${hall.games === 1 ? 'party' : 'parties'}. Top multiplayer scores:` : 'No finished parties yet. Be the first to claim a spot!')
    if (hall.games && !hall.scores.length) status('hall-status', `${hall.games} completed ${hall.games === 1 ? 'party' : 'parties'}. No points on the board yet.`)
    scores.replaceChildren(...hall.scores.map(p => line(p.name, p.score.toLocaleString(), p.avatar)))
  } catch {
    status('hall-status', 'The Hall of Fame is taking a snow day. Close this window and try again.')
  }
}
