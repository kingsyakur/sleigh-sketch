import type { Point, Sketch } from '../../src/protocol.ts'

const plum = '#2e2640'
const red = '#d83250'
const gold = '#ff9c46'
const green = '#1e9b77'
const blue = '#4c8cf1'
const ink = (color: string, coords: number[][], width = 7): Sketch => ({
  color, width, points: coords.map(([x, y]): Point => [x / 100, y / 100]),
})
const oval = (color: string, x: number, y: number, rx: number, ry: number) =>
  ink(color, Array.from({ length: 49 }, (_, i) => {
    const a = i / 48 * Math.PI * 2
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]
  }))

const catalog = [
  { answer: 'snowman', aliases: ['snowmen', 'snow man', 'frosty'], clue: 'A chilly friend who likes carrots.', strokes: [
    oval(blue, 49, 71, 16, 20), oval(blue, 49, 40, 12, 16),
    ink(plum, [[35,26],[63,26],[57,26],[57,10],[42,10],[42,26]]),
    ink(red, [[39,54],[46,58],[58,53],[62,68]]), ink(red, [[55,57],[56,71]]),
    ink(plum, [[45,39]], 14), ink(plum, [[53,39]], 14), ink(gold, [[49,45],[60,48],[50,50]]),
    ink(plum, [[35,65],[24,52],[19,50]]), ink(plum, [[25,53],[26,46]]),
    ink(plum, [[64,66],[74,53],[82,48]]), ink(plum, [[74,53],[75,45]]),
    ink(plum, [[49,69]], 14), ink(plum, [[49,80]], 14),
  ] },
  { answer: 'candy cane', aliases: ['candycane', 'peppermint stick'], clue: 'A minty treat with a hook.', strokes: [
    ink(plum, [[40,87],[40,36],[41,26],[46,18],[53,14],[61,15],[68,20],[72,29],[72,36],[64,36],[64,29],[61,25],[57,24],[53,25],[50,30],[50,87],[40,87]]),
    ink(red, [[41,77],[49,68]], 14), ink(red, [[41,61],[49,52]], 14), ink(red, [[41,45],[49,36]], 14),
    ink(red, [[43,25],[49,29]], 14), ink(red, [[54,16],[56,22]], 14), ink(red, [[68,23],[63,27]], 14),
    ink(gold, [[29,19],[29,34]]), ink(gold, [[24,27],[34,27]]), ink(gold, [[65,61],[65,74]]), ink(gold, [[60,67],[70,67]]),
  ] },
  { answer: 'present', aliases: ['gift', 'christmas present', 'gift box', 'christmas gift', 'presents'], clue: 'You get to unwrap it.', strokes: [
    ink(plum, [[30,43],[70,43],[70,84],[30,84],[30,43]]), ink(plum, [[27,30],[73,30],[73,43],[27,43],[27,30]]),
    ink(red, [[46,31],[46,84]]), ink(red, [[54,31],[54,84]]),
    ink(red, [[50,30],[43,20],[37,15],[32,16],[34,24],[41,28],[50,30],[57,19],[64,15],[68,16],[66,24],[59,29],[50,30]]),
    ink(gold, [[37,55]], 14), ink(gold, [[64,61]], 14), ink(gold, [[37,73]], 14), ink(gold, [[63,77]], 14),
  ] },
  { answer: 'christmas tree', aliases: ['tree', 'fir', 'xmas tree', 'fir tree'], clue: 'An evergreen dressed up for the holidays.', strokes: [
    ink(green, [[50,22],[35,47],[42,47],[29,64],[38,64],[24,80],[76,80],[62,64],[71,64],[58,47],[65,47],[50,22]]),
    ink(plum, [[45,80],[45,91],[55,91],[55,80]]),
    ink(gold, [[50,5],[52,11],[57,11],[53,15],[55,21],[50,17],[45,21],[47,15],[43,11],[48,11],[50,5]]),
    ink(red, [[46,41]], 14), ink(red, [[55,53]], 14), ink(red, [[41,68]], 14), ink(red, [[62,72]], 14),
    ink(gold, [[49,55]], 14), ink(gold, [[52,73]], 14),
  ] },
  { answer: 'mittens', aliases: ['mitten', 'glove', 'gloves'], clue: 'No separate fingers here!', strokes: [
    ink(red, [[32,78],[30,62],[24,49],[23,43],[25,40],[29,42],[34,48],[33,29],[35,22],[40,19],[46,21],[49,27],[50,49],[48,62],[46,78],[32,78]]),
    ink(red, [[68,78],[70,62],[76,49],[77,43],[75,40],[71,42],[66,48],[67,29],[65,22],[60,19],[54,21],[51,27],[50,49],[52,62],[54,78],[68,78]]),
    ink(plum, [[31,72],[47,72]]), ink(plum, [[53,72],[69,72]]),
    ink(gold, [[41,37],[41,50]]), ink(gold, [[36,44],[46,44]]), ink(gold, [[59,37],[59,50]]), ink(gold, [[54,44],[64,44]]),
  ] },
  { answer: 'gingerbread man', aliases: ['gingerbread', 'gingerbread cookie', 'cookie', 'gingerbread person'], clue: 'A spiced cookie with a smile.', strokes: [
    ink(gold, [[44,35],[40,27],[40,18],[44,13],[50,11],[56,13],[60,18],[60,27],[56,35],[68,38],[74,44],[72,51],[68,53],[60,48],[59,59],[65,76],[64,83],[59,87],[55,84],[50,70],[45,84],[41,87],[36,83],[35,76],[41,59],[40,48],[32,53],[28,51],[26,44],[32,38],[44,35]], 14),
    ink(plum, [[46,22]], 14), ink(plum, [[54,22]], 14), ink(plum, [[45,28],[48,31],[52,31],[55,28]]),
    ink(red, [[50,45]], 14), ink(red, [[50,54]], 14), ink(red, [[50,63]], 14),
    ink(red, [[30,44],[34,49]]), ink(red, [[70,44],[66,49]]),
  ] },
]

export function dailyDoodle(date = Date.now()) {
  const day = Math.floor(date / 86_400_000)
  const start = day % catalog.length
  return { day, doodles: [...catalog.slice(start), ...catalog.slice(0, start)] }
}
