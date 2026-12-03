import { FIELD, STEP, clamp, steer } from './physics.js'

const ART_W = 590
const ART_H = 940
const ORIGIN_X = (ART_W - FIELD.w) / 2
const ORIGIN_Y = (ART_H - FIELD.h) / 2
const TEAM = [
  { face: '#d4f36e', light: '#f0ffa5', body: '#749a2b', dark: '#3c5916' },
  { face: '#ff9376', light: '#ffca9d', body: '#be523b', dark: '#713026' },
]

function circle(ctx, x, y, r, fill, stroke, width = 1) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke() }
}

function line(ctx, x, y, toX, toY, color, width) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(toX, toY)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}

function grassNoise(ctx) {
  let seed = 32077
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  for (let index = 0; index < 27_000; index++) {
    const x = next() * ART_W - ORIGIN_X
    const y = next() * ART_H - ORIGIN_Y
    const alpha = next() * 0.16
    ctx.fillStyle = index % 2 ? `rgba(8,31,17,${alpha})` : `rgba(205,235,153,${alpha})`
    ctx.fillRect(x, y, 0.8 + next() * 2.2, 0.8 + next() * 2)
  }
}

function drawGoal(ctx, y, color) {
  const x = (FIELD.w - FIELD.goal) / 2
  const top = y === 0 ? -FIELD.depth : y
  ctx.fillStyle = '#092419bd'
  ctx.fillRect(x, top, FIELD.goal, FIELD.depth)
  for (let gx = x + 9; gx < x + FIELD.goal; gx += 13) line(ctx, gx, top, gx, top + FIELD.depth, '#b5dbb77c', 1.2)
  for (let gy = top + 8; gy < top + FIELD.depth; gy += 8) line(ctx, x, gy, x + FIELD.goal, gy, '#b5dbb77c', 1.2)
  ctx.lineWidth = 4
  ctx.strokeStyle = color
  ctx.strokeRect(x, top, FIELD.goal, FIELD.depth)
  circle(ctx, x, y, FIELD.post, '#f1f8e5')
  circle(ctx, x + FIELD.goal, y, FIELD.post, '#f1f8e5')
}

function staticPitch() {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width: ART_W * 2, height: ART_H * 2 })
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  ctx.translate(ORIGIN_X, ORIGIN_Y)
  const w = FIELD.w
  const h = FIELD.h
  ctx.fillStyle = '#244d37'
  ctx.fillRect(-ORIGIN_X, -ORIGIN_Y, ART_W, ART_H)
  ctx.fillStyle = '#152f26'
  ctx.fillRect(-11, -8, w + 22, h + 16)
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#3c8151' : '#337347'
    ctx.fillRect(0, h * i / 12, w, h / 12 + 0.5)
  }
  const light = ctx.createRadialGradient(w * 0.45, h * 0.38, 65, w / 2, h / 2, h * 0.7)
  light.addColorStop(0, '#bee67e28')
  light.addColorStop(0.48, '#95cb5a0c')
  light.addColorStop(1, '#041f263e')
  ctx.fillStyle = light
  ctx.fillRect(-ORIGIN_X, -ORIGIN_Y, ART_W, ART_H)
  grassNoise(ctx)

  const stripe = '#dbf3cdca'
  ctx.strokeStyle = stripe
  ctx.lineWidth = 3
  ctx.strokeRect(0, 0, w, h)
  line(ctx, 0, h / 2, w, h / 2, stripe, 3)
  circle(ctx, w / 2, h / 2, FIELD.circle, null, stripe, 3)
  circle(ctx, w / 2, h / 2, 4, stripe)
  const boxLeft = (w - FIELD.boxWidth) / 2
  for (const end of [0, h]) {
    ctx.strokeStyle = stripe
    ctx.lineWidth = 3
    ctx.strokeRect(boxLeft, end === 0 ? 0 : h - FIELD.boxDepth, FIELD.boxWidth, FIELD.boxDepth)
    const edge = end === 0 ? FIELD.boxDepth : h - FIELD.boxDepth
    ctx.beginPath()
    ctx.arc(w / 2, edge, 37, end === 0 ? 0 : Math.PI, end === 0 ? Math.PI : 2 * Math.PI)
    ctx.stroke()
    drawGoal(ctx, end, TEAM[end === 0 ? 1 : 0].face)
  }
  for (const y of [h * 0.15, h * 0.85]) {
    ctx.save()
    ctx.translate(11, y)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = '#e0f4ca45'
    ctx.font = '700 10px system-ui'
    ctx.letterSpacing = '2px'
    ctx.textAlign = 'center'
    ctx.fillText('KURDİYEN FUTBOL', 0, -26)
    ctx.restore()
  }
  return canvas
}

function drawToken(ctx, player, local, hasBall, name, ball) {
  const color = TEAM[player.team]
  const r = player.keeper ? FIELD.keeper : FIELD.player
  const speed = Math.hypot(player.vx, player.vy)
  if (!player.keeper && speed > 32) {
    const tail = Math.min(61, speed * 0.22)
    const x = player.x - player.vx / speed * tail
    const y = player.y - player.vy / speed * tail
    const trail = ctx.createLinearGradient(x, y, player.x, player.y)
    trail.addColorStop(0, '#ffffff00')
    trail.addColorStop(1, color.face + '9f')
    ctx.lineCap = 'round'
    line(ctx, x, y, player.x, player.y, trail, 13)
    ctx.lineCap = 'butt'
  }
  circle(ctx, player.x + 3, player.y + 6, r + 2, '#081b13a0')
  if (local || hasBall) circle(ctx, player.x, player.y, r + 6, null, local ? '#f7ffd7' : color.face + 'aa', local ? 2.5 : 2)
  ctx.save()
  ctx.translate(player.x, player.y)
  ctx.rotate(player.a)
  circle(ctx, 0, 0, r, color.body, color.dark, 3)
  circle(ctx, 1, 0, r - 4, '#183124', color.dark, 2)
  ctx.beginPath()
  ctx.arc(0, 0, r - 4, -0.90, 0.90)
  ctx.strokeStyle = color.face
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(11, 0)
  ctx.lineTo(-5, -8)
  ctx.lineTo(-5, 8)
  ctx.closePath()
  ctx.fillStyle = color.light
  ctx.fill()
  if (player.keeper) {
    circle(ctx, 12, -16, 4, '#f1f9e9')
    circle(ctx, 12, 16, 4, '#f1f9e9')
  }
  ctx.restore()

  if (name && !player.keeper) {
    ctx.font = '700 15px Inter, system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const label = name.length > 13 ? name.slice(0, 12) + '…' : name
    const width = ctx.measureText(label).width + 14
    const x = clamp(player.x, width / 2, FIELD.w - width / 2)
    const below = player.y + r + 9
    const blocksBall = Math.abs(ball.x - x) < width / 2 + FIELD.ball
      && Math.abs(ball.y - below - 11) < FIELD.ball + 11
    const y = blocksBall ? player.y - r - 32 : below
    ctx.fillStyle = '#10251fec'
    ctx.beginPath()
    ctx.roundRect(x - width / 2, y, width, 23, 6)
    ctx.fill()
    ctx.fillStyle = local ? '#e9ffb0' : '#f0fae7'
    ctx.fillText(label, x, y + 12)
  }
}

function drawBall(ctx, ball, time) {
  const r = FIELD.ball
  circle(ctx, ball.x + 2, ball.y + 5, r + 1, '#10271caa')
  ctx.save()
  ctx.translate(ball.x, ball.y)
  const speed = Math.hypot(ball.vx, ball.vy)
  ctx.rotate(speed > 10 ? time * Math.min(speed, 500) * 0.000032 : 0)
  circle(ctx, 0, 0, r, '#faf9df', '#192a21', 2.2)
  for (const [x, y, radius] of [[0, -1, 6.5], [-11, 6, 4.2], [11, 8, 3.7], [8, -11, 3.4]]) {
    ctx.beginPath()
    for (let point = 0; point < 5; point++) {
      const angle = point * Math.PI * 0.4 - Math.PI / 2
      const px = x + Math.cos(angle) * radius
      const py = y + Math.sin(angle) * radius
      if (point === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = '#233127'
    ctx.fill()
  }
  ctx.restore()
}

const background = staticPitch()

function paint(canvas, world, self, names, time) {
  const ctx = canvas.getContext('2d')
  ctx.setTransform(canvas.width / ART_W, 0, 0, canvas.height / ART_H, 0, 0)
  ctx.drawImage(background, 0, 0, ART_W, ART_H)
  ctx.translate(ORIGIN_X, ORIGIN_Y)
  for (const player of world.players) drawToken(ctx, player, player.id === self, world.ball.owner === player.id, names.get(player.id), world.ball)
  drawBall(ctx, world.ball, time)
}

export function paintCover(canvas) {
  const players = [
    { x: 165, y: 540, a: -0.9, vx: 132, vy: -178, id: 'a', team: 0 },
    { x: 380, y: 655, a: -1.87, vx: -43, vy: -180, id: 'b', team: 0 },
    { x: 181, y: 301, a: 0.98, vx: 100, vy: 135, id: 'c', team: 1 },
    { x: 350, y: 407, a: 2.15, vx: -115, vy: 165, id: 'd', team: 1 },
    { x: 230, y: 29, a: 1.57, vx: 0, vy: 0, keeper: true, id: 'g1', team: 1 },
    { x: 265, y: 781, a: -1.57, vx: 0, vy: 0, keeper: true, id: 'g0', team: 0 },
  ]
  const ball = { x: 193, y: 503, vx: 126, vy: -130, owner: 'a' }
  paint(canvas, { players, ball }, 'a', new Map(), 6543)
}

const mix = (a, b, ratio) => a + (b - a) * ratio
function mixBody(a, b, t) {
  const angle = (b.a ?? 0) - (a.a ?? 0)
  return {
    ...b, x: mix(a.x, b.x, t), y: mix(a.y, b.y, t),
    vx: mix(a.vx, b.vx, t), vy: mix(a.vy, b.vy, t),
    a: (a.a ?? 0) + Math.atan2(Math.sin(angle), Math.cos(angle)) * t,
  }
}

export class MatchRenderer {
  constructor(canvas, readInput) {
    this.canvas = canvas
    this.readInput = readInput
    this.frames = []
    this.names = new Map()
    this.active = false
    this.rtt = 0
    this.local = null
    this.view = null
    this.now = 0
    new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width) return
      const pixelRatio = Math.min(devicePixelRatio || 1, 2.5)
      canvas.width = Math.round(rect.width * pixelRatio)
      canvas.height = Math.round(rect.height * pixelRatio)
    }).observe(canvas)
    requestAnimationFrame(time => this.draw(time))
  }

  ingest(frame) {
    const recent = this.frames.at(-1)
    if (!recent || recent.epoch !== frame.epoch || recent.matchId !== frame.matchId) {
      this.frames = []
      this.local = null
      this.offset = null
    } else if (frame.tick < recent.tick) return
    const received = performance.now()
    const observed = received - frame.tick * STEP * 1000
    this.offset = this.offset == null ? observed : mix(this.offset, observed, 0.1)
    this.frames.push({ ...frame, at: received, ms: frame.tick * STEP * 1000 })
    if (this.frames.length > 9) this.frames.shift()
  }

  draw(time) {
    requestAnimationFrame(next => this.draw(next))
    const elapsed = Math.min(0.035, (time - this.now) / 1000)
    this.now = time
    if (!this.active || !this.canvas.width) return
    const newest = this.frames.at(-1)
    if (!newest) {
      paint(this.canvas, { players: [], ball: { x: FIELD.w / 2, y: FIELD.h / 2, vx: 0, vy: 0 } }, null, this.names, time)
      return
    }
    const target = time - this.offset - 96
    const upper = this.frames.findIndex(frame => frame.ms >= target)
    const a = upper <= 0 ? this.frames[upper === 0 ? 0 : this.frames.length - 1] : this.frames[upper - 1]
    const b = upper < 0 ? newest : this.frames[upper]
    const ratio = a.ms === b.ms ? 1 : clamp((target - a.ms) / (b.ms - a.ms), 0, 1)
    const byId = new Map(a.players.map(player => [player.id, player]))
    const online = new Set(newest.players.map(player => player.id))
    const players = b.players.filter(player => online.has(player.id)).map(player => mixBody(byId.get(player.id) ?? player, player, ratio))
    let ball = mixBody(a.ball, b.ball, ratio)
    if (a.ball.owner !== b.ball.owner) ball = ratio < 0.8 ? { ...a.ball } : { ...b.ball }
    const own = newest.players.find(player => player.id === this.self)
    const index = players.findIndex(player => player.id === this.self)
    if (own && index >= 0 && newest.phase === 'live') {
      const desired = { ...own, r: FIELD.player }
      const lead = clamp((time - newest.at + this.rtt / 2) / 1000, 0, 0.085)
      steer(desired, this.readInput(), lead)
      const local = this.local ?? players[index]
      this.local = mixBody(local, desired, 1 - Math.exp(-27 * elapsed))
      if (ball.owner === this.self) {
        ball.x += this.local.x - players[index].x
        ball.y += this.local.y - players[index].y
      }
      players[index] = this.local
    } else this.local = null
    paint(this.canvas, { players, ball }, this.self, this.names, time)
  }
}
