export const STEP = 1 / 60
export const FIELD = Object.freeze({
  w: 510, h: 810, goal: 168, depth: 42,
  circle: 125, boxWidth: 216, boxDepth: 96,
  player: 26, keeper: 24, ball: 18, post: 7,
})
export const MOTION = Object.freeze({
  speed: 210, acceleration: 12, brake: 15, turn: 13, carryTurn: 21,
  carryGap: 50, front: 0.66, ballDrag: 0.59,
  bounce: 0.80, shot: 810, pass: 490,
})
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const blend = (rate, dt) => 1 - Math.exp(-rate * dt)
const angleBetween = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const goalLeft = (FIELD.w - FIELD.goal) / 2
const goalRight = goalLeft + FIELD.goal
const posts = [0, FIELD.h].flatMap(y => [goalLeft, goalRight].map(x => ({
  x, y, r: FIELD.post, vx: 0, vy: 0, inv: 0,
})))

export function disk(x, y, r, mass) {
  return { x, y, r, vx: 0, vy: 0, inv: 1 / mass }
}

export function footPlayer(id, team) {
  return {
    ...disk(FIELD.w / 2, FIELD.h / 2, FIELD.player, 4.4),
    id, team, a: team === 0 ? -Math.PI / 2 : Math.PI / 2,
    input: { x: 0, y: 0 }, action: null,
  }
}

export function newBall() {
  return {
    ...disk(FIELD.w / 2, FIELD.h / 2, FIELD.ball, 0.85),
    owner: null, carryAngle: 0, shield: 0, lock: 0, lastKick: null,
  }
}

export function steer(player, input, dt) {
  const active = Math.hypot(input.x, input.y) > 0.04
  const rate = active ? MOTION.acceleration : MOTION.brake
  player.vx += ((active ? input.x * MOTION.speed : 0) - player.vx) * blend(rate, dt)
  player.vy += ((active ? input.y * MOTION.speed : 0) - player.vy) * blend(rate, dt)
  if (!active && Math.hypot(player.vx, player.vy) < 2) player.vx = player.vy = 0
  if (active) {
    const heading = Math.atan2(input.y, input.x)
    player.a += angleBetween(player.a, heading) * blend(MOTION.turn, dt)
  }
  player.x += player.vx * dt
  player.y += player.vy * dt
  boundPlayer(player)
}

function rebound(body, axis, min, max, elasticity) {
  const velocity = axis === 'x' ? 'vx' : 'vy'
  if (body[axis] < min) {
    body[axis] = min
    if (body[velocity] < 0) body[velocity] *= -elasticity
  } else if (body[axis] > max) {
    body[axis] = max
    if (body[velocity] > 0) body[velocity] *= -elasticity
  }
}

function boundPlayer(body) {
  rebound(body, 'x', body.r, FIELD.w - body.r, 0.25)
  rebound(body, 'y', body.r, FIELD.h - body.r, 0.25)
}

function between(a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const gap = Math.hypot(dx, dy)
  return gap > 0.0001 ? { nx: dx / gap, ny: dy / gap, gap } : { nx: 1, ny: 0, gap: 0 }
}

export function resolveDisks(a, b, elasticity) {
  const { nx, ny, gap } = between(a, b)
  const penetration = a.r + b.r - gap
  const totalInv = a.inv + b.inv
  if (penetration <= 0 || !totalInv) return false
  const displacement = penetration / totalInv
  a.x -= nx * displacement * a.inv
  a.y -= ny * displacement * a.inv
  b.x += nx * displacement * b.inv
  b.y += ny * displacement * b.inv
  const separationSpeed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
  if (separationSpeed < 0) {
    const impulse = -(1 + elasticity) * separationSpeed / totalInv
    a.vx -= nx * impulse * a.inv
    a.vy -= ny * impulse * a.inv
    b.vx += nx * impulse * b.inv
    b.vy += ny * impulse * b.inv
  }
  return true
}

function boundBall(ball) {
  for (const post of posts) resolveDisks(post, ball, MOTION.bounce)
  rebound(ball, 'x', ball.r, FIELD.w - ball.r, MOTION.bounce)
  const inMouth = ball.x > goalLeft + ball.r && ball.x < goalRight - ball.r
  const limit = inMouth ? -FIELD.depth + ball.r : ball.r
  rebound(ball, 'y', limit, FIELD.h - limit, MOTION.bounce)
}

function frontContact(player, ball) {
  const { nx, ny, gap } = between(player, ball)
  const alignment = nx * Math.cos(player.a) + ny * Math.sin(player.a)
  return { gap, alignment }
}

function takeBall(ball, player) {
  ball.owner = player.id
  ball.carryAngle = player.a
  ball.shield = 0.18
  ball.lastKick = null
}

function carryBall(ball, player, dt) {
  ball.carryAngle += angleBetween(ball.carryAngle, player.a) * blend(MOTION.carryTurn, dt)
  const desiredX = player.x + Math.cos(ball.carryAngle) * MOTION.carryGap
  const desiredY = player.y + Math.sin(ball.carryAngle) * MOTION.carryGap
  Object.assign(ball, { x: desiredX, y: desiredY, vx: player.vx, vy: player.vy })
  boundBall(ball)
  // Keep room for the carried ball when the front of the player meets the boundary.
  const correctionX = ball.x - desiredX
  const correctionY = ball.y - desiredY
  player.x += correctionX
  player.y += correctionY
  if (correctionX * player.vx < 0) player.vx = ball.vx = 0
  if (correctionY * player.vy < 0) player.vy = ball.vy = 0
  boundPlayer(player)
}

function canTake(player, ball) {
  const { gap, alignment } = frontContact(player, ball)
  return gap <= player.r + ball.r + 0.75 && alignment >= MOTION.front
}

function passAngle(player, players) {
  let angle = player.a
  let best = Infinity
  for (const other of players) {
    if (player.id === other.id || player.team !== other.team) continue
    const dx = other.x + other.vx * 0.13 - player.x
    const dy = other.y + other.vy * 0.13 - player.y
    const heading = Math.atan2(dy, dx)
    const distance = Math.hypot(dx, dy)
    if (distance < best && distance <= 345 && Math.abs(angleBetween(player.a, heading)) < 0.77) {
      best = distance
      angle = heading
    }
  }
  return angle
}

function kick(ball, player, players) {
  const isPass = player.action.kind === 'pass'
  const angle = isPass ? passAngle(player, players) : player.a
  const speed = isPass ? MOTION.pass : MOTION.shot
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  ball.owner = null
  ball.x = player.x + ux * MOTION.carryGap
  ball.y = player.y + uy * MOTION.carryGap
  ball.vx = ux * speed + player.vx * 0.25
  ball.vy = uy * speed + player.vy * 0.25
  ball.lastKick = player.id
  ball.lock = 0.19
  player.action = null
}

function parry(ball, keeper) {
  if (!resolveDisks(keeper, ball, MOTION.bounce)) return false
  const away = keeper.team === 0 ? -1 : 1
  ball.owner = null
  ball.vy = away * Math.max(294, Math.abs(ball.vy))
  ball.vx = clamp(ball.vx + (ball.x - keeper.x) * 5, -460, 460)
  ball.lock = 0.09
  ball.lastKick = null
  return true
}

function moveKeepers(keepers, ball, dt) {
  for (const keeper of keepers) {
    const patrol = clamp(ball.x, goalLeft + 19, goalRight - 19)
    const active = Math.abs(keeper.y - ball.y) < FIELD.h * 0.52
    const target = active ? patrol : FIELD.w / 2
    keeper.vx = clamp((target - keeper.x) * 7, -148, 148)
    keeper.x += keeper.vx * dt
  }
}

export function makeKeepers() {
  return [
    { ...disk(FIELD.w / 2, FIELD.h - 29, FIELD.keeper, Infinity), id: 'k0', team: 0, a: -Math.PI / 2, keeper: true },
    { ...disk(FIELD.w / 2, 29, FIELD.keeper, Infinity), id: 'k1', team: 1, a: Math.PI / 2, keeper: true },
  ]
}

export function advancePhysics(world, now, dt = STEP) {
  const { players, keepers, ball } = world
  ball.shield = Math.max(0, ball.shield - dt)
  ball.lock = Math.max(0, ball.lock - dt)
  let owner = players.find(player => player.id === ball.owner)
  if (!owner) ball.owner = null
  for (const player of players) {
    steer(player, player.input, dt)
    if (player.action?.until < now) player.action = null
  }
  moveKeepers(keepers, ball, dt)
  for (let i = 0; i < players.length; i++) {
    const player = players[i]
    for (let j = i + 1; j < players.length; j++) resolveDisks(player, players[j], 0.66)
    for (const keeper of keepers) resolveDisks(keeper, player, 0.51)
    boundPlayer(player)
  }

  if (owner) {
    carryBall(ball, owner, dt)
    const tackler = !ball.shield && players.find(player => player.team !== owner.team && canTake(player, ball))
    if (tackler) {
      owner = tackler
      takeBall(ball, owner)
      carryBall(ball, owner, 0)
    }
    for (const player of players) {
      if (player === owner) continue
      // A sideways contact transfers impulse to the carrier through the held ball.
      const coupled = { ...ball, inv: owner.inv }
      if (resolveDisks(player, coupled, 0.48)) {
        owner.x += (coupled.x - ball.x) * 0.72
        owner.y += (coupled.y - ball.y) * 0.72
        owner.vx += coupled.vx - ball.vx
        owner.vy += coupled.vy - ball.vy
        boundPlayer(player)
        boundPlayer(owner)
        carryBall(ball, owner, 0)
      }
    }
    if (owner.action) kick(ball, owner, players)
    if (ball.owner && keepers.some(keeper => parry(ball, keeper))) owner = null
  } else {
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    const drag = Math.exp(-MOTION.ballDrag * dt)
    ball.vx *= drag
    ball.vy *= drag
    if (Math.hypot(ball.vx, ball.vy) < 4) ball.vx = ball.vy = 0
    const keeperHit = keepers.some(keeper => parry(ball, keeper))
    for (const player of players) {
      const locked = ball.lock && (ball.lastKick === player.id || ball.lastKick === null)
      if (!keeperHit && !locked && canTake(player, ball)) {
        takeBall(ball, player)
        carryBall(ball, player, 0)
        if (player.action) kick(ball, player, players)
        break
      }
      resolveDisks(player, ball, MOTION.bounce)
    }
  }
  boundBall(ball)
  if (ball.x <= goalLeft + ball.r || ball.x >= goalRight - ball.r) return null
  if (ball.y + ball.r <= 0) return 0
  if (ball.y - ball.r >= FIELD.h) return 1
  return null
}
