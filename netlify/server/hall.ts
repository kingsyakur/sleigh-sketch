import { getStore } from '@netlify/blobs'
import type { Hall, Score } from '../../src/protocol.ts'

const store = () => getStore({ name: 'sleigh-sketch-hall', consistency: 'strong' })
const pending = new Set<Promise<void>>()

export function saveGame(id: string, entries: Score[]) {
  const write = Promise.resolve()
    .then(() => store().setJSON(`games/${id}`, entries.filter(entry => entry.score > 0).sort((a, b) => b.score - a.score).slice(0, 3), { onlyIfNew: true }))
    .then(() => {})
    .catch((error: unknown) => console.error('Could not save completed Sleigh Sketch game', error))
    .finally(() => pending.delete(write))
  pending.add(write)
}

export async function readHall(): Promise<Hall> {
  const hall = store()
  const { blobs } = await hall.list({ prefix: 'games/' })
  const scores: Score[] = []
  for (let offset = 0; offset < blobs.length; offset += 12) {
    const batch = await Promise.all(blobs.slice(offset, offset + 12).map(({ key }) => hall.get(key, { type: 'json' }) as Promise<Score[] | null>))
    for (const leaders of batch) if (leaders) scores.push(...leaders)
  }
  return { games: blobs.length, scores: scores.sort((a, b) => b.score - a.score).slice(0, 10) }
}

export const flushHall = () => Promise.allSettled(pending)
