export const avatars = ['🦌', '🧝', '🐧', '⛄', '🧸', '🦊', '🎅', '🐻‍❄️'] as const
export const colors = ['#2e2640', '#d83250', '#ff9c46', '#ffd352', '#1e9b77', '#4c8cf1', '#9456cc', '#ffffff'] as const
export const widths = [3, 7, 14] as const
export type Point = [number, number]
export type Ink = { id: string; color: string; width: number; points: Point[] }
export type Sketch = Pick<Ink, 'color' | 'width' | 'points'>
export type PlayerView = { id: string; name: string; avatar: string; score: number; online: boolean }
export type Phase = 'lobby' | 'draw' | 'reveal' | 'finished'
export type RoomView = {
  code: string; you: string; host: string; phase: Phase; players: PlayerView[];
  round: number; total: number; artist?: string; prompt?: string; hint?: string;
  deadline?: number; serverTime: number; guessed: string[]; ink: Ink[];
  messages: { name: string; text: string; correct?: boolean }[];
}
export type Score = { name: string; avatar: string; score: number }
export type Hall = { games: number; scores: Score[] }
export type ServerMessage =
  | { type: 'state'; room: RoomView }
  | { type: 'error'; code: string; text: string }
  | { type: 'ink'; id: string; points: Point[]; color?: string; width?: number }
  | { type: 'erase'; id?: string }
export type ClientMessage =
  | { type: 'create' | 'join' | 'resume'; token: string; code?: string; name?: string; avatar?: string }
  | { type: 'start' | 'reset' | 'clear' | 'undo' }
  | { type: 'guess'; text: string }
  | { type: 'ink'; id: string; points: Point[]; color?: string; width?: number }
