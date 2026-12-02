import { avatars } from './protocol.ts'

const faces = [
  '<path d="M8 9 5 3m2 4L2 5m14 4 3-6m-2 4 5-2" stroke="#966147" stroke-width="2" stroke-linecap="round"/><path d="M8 11 3 8v6m13-3 5-3v6" fill="#d58d60"/><ellipse cx="12" cy="14" rx="7.5" ry="7" fill="#eaa475"/><ellipse cx="12" cy="17.5" rx="5" ry="3.5" fill="#ffddb4"/><circle cx="12" cy="17" r="2" fill="#d83250"/>',
  '<path d="M5 14 1 10l1 6 5 2m12-4 4-4-1 6-5 2" fill="#efa481"/><ellipse cx="12" cy="14" rx="7" ry="7" fill="#ffd0ac"/><path d="m3 11 6-8 9-2-1 6 4 4Z" fill="#30997d"/><path d="M5 11h14" stroke="#aec061" stroke-width="2"/><circle cx="18" cy="2.5" r="2" fill="#f0ad4c"/>',
  '<ellipse cx="12" cy="13" rx="8" ry="10" fill="#3a304b"/><path d="M12 10c-5-5-8 1-6 6 1 4 3 5 6 5s5-1 6-5c2-5-1-11-6-6Z" fill="#fff4df"/><path d="m9 16 3-2 3 2-3 2Z" fill="#e88e46"/>',
  '<circle cx="12" cy="14" r="8" fill="#e3f2ff" stroke="#8abbdf"/><path d="M4 8h16M7 8V2h10v6" fill="#574761" stroke="#574761" stroke-width="2" stroke-linecap="round"/><path d="m11 15 8 1-8 2Z" fill="#ee914b"/>',
  '<circle cx="6" cy="7" r="4" fill="#c58a6d"/><circle cx="18" cy="7" r="4" fill="#c58a6d"/><circle cx="12" cy="13" r="8.5" fill="#cc9a76"/><ellipse cx="12" cy="17" rx="5" ry="3.8" fill="#edd2ae"/><path d="M10.3 16h3.4L12 18Z" fill="#36263e"/>',
  '<path d="m3 3 8 5h2l8-5v12l-9 7-9-7Z" fill="#e38b56"/><path d="M3 13c4 0 8 3 9 6 1-3 5-6 9-6v2l-9 7-9-7Z" fill="#fff1db"/><path d="M10.5 19h3L12 21Z" fill="#36263e"/>',
  '<circle cx="12" cy="14" r="7" fill="#f7c19c"/><path d="M4 15c3 3 5 3 8 1 3 2 5 2 8-1-1 5-3 8-8 8s-7-3-8-8Z" fill="#f5e3ce"/><path d="m4 10 4-7 7-1 6 6-3 3Z" fill="#df4c67"/><path d="M4 10h15" stroke="#fff5e5" stroke-width="2"/><circle cx="20" cy="7" r="2" fill="#f5e3ce"/>',
  '<circle cx="6" cy="7" r="4" fill="#b7cfdf"/><circle cx="18" cy="7" r="4" fill="#b7cfdf"/><circle cx="12" cy="13" r="8.5" fill="#e1edf7" stroke="#b7cfdf"/><ellipse cx="12" cy="17" rx="5" ry="3.8" fill="#fffdf8"/><path d="M10.3 16h3.4L12 18Z" fill="#36263e"/>',
]
const eyeHeights = [13, 13, 13, 13, 12, 13, 13, 12]

export function avatarIcon(value: string) {
  const index = Math.max(0, avatars.findIndex(avatar => avatar === value))
  const span = document.createElement('span')
  span.className = 'avatar-icon'
  span.setAttribute('aria-hidden', 'true')
  span.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${faces[index]}<path d="M9 ${eyeHeights[index]}h.01m5.99 0h.01" stroke="#36263e" stroke-width="2" stroke-linecap="round"/></svg>`
  return span
}
