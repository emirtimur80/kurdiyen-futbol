import test from 'node:test'
import assert from 'node:assert/strict'
import { FIELD, MOTION, STEP, advancePhysics, footPlayer, makeKeepers, newBall } from '../public/physics.js'
import { createGame, stepGame } from '../server/game.js'

function duel(kind) {
  const carrier = Object.assign(footPlayer('carrier', 0), { x: 220, y: 380, a: 0 })
  const ball = Object.assign(newBall(), { x: carrier.x + MOTION.carryGap, y: carrier.y, owner: carrier.id })
  const opponent = footPlayer('opponent', 1)
  if (kind === 'front') Object.assign(opponent, { x: ball.x + 42, y: ball.y, a: Math.PI })
  else Object.assign(opponent, { x: ball.x, y: ball.y + 39, a: 0 })
  return { carrier, opponent, ball, players: [carrier, opponent], keepers: [] }
}

test('front contact transfers possession and places the ball in front of the tackler', () => {
  const world = duel('front')
  advancePhysics(world, 10)
  assert.equal(world.ball.owner, 'opponent')
  assert.ok(world.ball.x < world.opponent.x)
  assert.ok(world.ball.shield > 0)
  assert.ok(Math.abs(world.opponent.x - world.ball.x - MOTION.carryGap) < 0.01)
})

test('side contact pushes the carrier and keeps possession, while a teammate cannot steal', () => {
  const world = duel('side')
  const start = world.carrier.y
  world.opponent.vy = -55
  advancePhysics(world, 10)
  assert.equal(world.ball.owner, 'carrier')
  assert.ok(world.carrier.y < start)
  assert.ok(Math.abs(world.ball.y - world.carrier.y) < 0.01)
  const teammates = duel('front')
  teammates.opponent.team = teammates.carrier.team
  advancePhysics(teammates, 10)
  assert.equal(teammates.ball.owner, 'carrier')
})

test('front alignment still requires disk contact', () => {
  const world = duel('front')
  world.opponent.x += 7
  advancePhysics(world, 10)
  assert.equal(world.ball.owner, 'carrier')
})

test('held ball follows a direction change, stays attached on release and at the wall', () => {
  const world = duel('side')
  world.players.pop()
  const { carrier, ball } = world
  carrier.input = { x: 0, y: -1 }
  advancePhysics(world, 0)
  assert.ok(ball.x > carrier.x && ball.y < carrier.y)
  for (let tick = 1; tick <= 40; tick++) advancePhysics(world, tick * 1000 * STEP)
  assert.ok(ball.y < carrier.y - 46)
  const beforeStop = carrier.y
  carrier.input = { x: 0, y: 0 }
  for (let tick = 41; tick <= 95; tick++) advancePhysics(world, tick * 1000 * STEP)
  assert.equal(carrier.vy, 0)
  assert.ok(beforeStop - carrier.y > 9 && beforeStop - carrier.y < 16)
  assert.ok(Math.abs(ball.y - carrier.y + MOTION.carryGap) < 0.02)
  carrier.x = ball.x = 96
  carrier.input = { x: 0, y: -1 }
  for (let tick = 96; tick <= 250; tick++) advancePhysics(world, tick * 1000 * STEP)
  assert.equal(ball.owner, carrier.id)
  assert.ok(Math.abs(ball.y - FIELD.ball) < 0.01)
  assert.ok(carrier.y > ball.y)
})

test('free ball rebounds from the side and from a goal post', () => {
  const ball = Object.assign(newBall(), { x: FIELD.ball + 3, y: 240, vx: -400 })
  const world = { players: [], keepers: [], ball }
  advancePhysics(world, 0)
  assert.ok(ball.vx > 290 && ball.x >= ball.r)
  Object.assign(ball, { x: (FIELD.w - FIELD.goal) / 2 + 6, y: 29, vx: 0, vy: -510 })
  assert.equal(advancePhysics(world, 16), null)
  assert.ok(ball.vy > 0)
})

test('shot, directed pass, keeper deflection and a full goal crossing', () => {
  const world = duel('side')
  const { carrier, opponent, ball } = world
  opponent.team = carrier.team
  Object.assign(opponent, { x: 340, y: 420 })
  carrier.action = { kind: 'pass', until: 180 }
  advancePhysics(world, 15)
  assert.equal(ball.owner, null)
  assert.ok(ball.vx > 420 && ball.vy > 90)
  assert.ok(Math.hypot(ball.vx, ball.vy) < MOTION.shot)
  Object.assign(ball, { owner: carrier.id, carryAngle: 0 })
  carrier.action = { kind: 'shot', until: 180 }
  advancePhysics(world, 30)
  assert.ok(ball.vx > 800)
  world.players = []
  world.keepers = makeKeepers()
  Object.assign(ball, { x: FIELD.w / 2, y: 76, vx: 0, vy: -510 })
  advancePhysics(world, 45)
  assert.ok(ball.vy > 250)
  world.keepers = []
  Object.assign(ball, { x: FIELD.w / 2, y: 2, vx: 0, vy: -800 })
  assert.equal(advancePhysics(world, 60), null)
  assert.equal(advancePhysics(world, 75), 0)
})

test('goal limit and match clock produce the final state', () => {
  const settings = { duration: 90, scoreLimit: 1 }
  const game = createGame(settings, [{ id: 'one', team: 0 }])
  for (let tick = 0; tick < 110; tick++) stepGame(game, tick * 1000 * STEP)
  assert.equal(game.phase, 'live')
  Object.assign(game.ball, { x: FIELD.w / 2, y: -12, vy: -600 })
  stepGame(game, 1900)
  assert.equal(game.score[0], 1)
  assert.equal(game.phase, 'goal')
  for (let tick = 0; tick < 100; tick++) stepGame(game, 1900 + tick * 1000 * STEP)
  assert.equal(game.phase, 'ended')
  const timed = createGame(settings, [{ id: 'one', team: 0 }])
  timed.phase = 'live'
  timed.remaining = STEP
  stepGame(timed, 2000)
  assert.equal(timed.phase, 'ended')
  assert.equal(timed.remaining, 0)
})
