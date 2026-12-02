import { avatarIcon } from './avatars.ts'

export type Screen = 'landing' | 'room' | 'solo'
export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const input = (id: string) => el<HTMLInputElement>(id)
export const button = (id: string) => el<HTMLButtonElement>(id)
export const say = (id: string, text: string) => { el(id).textContent = text }
export function status(id: string, text: string) {
  say(id, text)
  el(id).hidden = !text
}

export function line(label: string, detail: string, avatar: string) {
  const row = document.createElement('li')
  const name = document.createElement('span')
  const value = document.createElement('strong')
  name.append(avatarIcon(avatar), label)
  value.textContent = detail
  row.append(name, value)
  return row
}

export function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const layer = document.createElement('div')
  layer.className = 'confetti'
  layer.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 36; i++) {
    const bit = document.createElement('i')
    bit.style.setProperty('--x', `${Math.random() * 100}vw`)
    bit.style.setProperty('--r', `${Math.random() * 720 - 360}deg`)
    bit.style.setProperty('--d', `${Math.random() * .55}s`)
    bit.style.backgroundColor = ['#ef4969', '#ffba64', '#66ad9e', '#a687e2', '#ffca37'][i % 5]
    layer.append(bit)
  }
  document.body.append(layer)
  setTimeout(() => layer.remove(), 2500)
}
