import { FIELD, STEP, advancePhysics, footPlayer, makeKeepers, newBall } from '../public/physics.js'

export const DEFAULT_SETTINGS = Object.freeze({ maxPlayers: 4, duration: 90, scoreLimit: 3 })
const GOAL_PAUSE = 2.05
const LAST_GOAL_PAUSE = 0.85
const KICKOFF_PAUSE = 1.8

export function createGame(settings, members) {
  const game = {
    remaining: settings.duration,
    scoreLimit: settings.scoreLimit,
    score: [0, 0],
    phase: 'kickoff',
    delay: KICKOFF_PAUSE,
    players: [],
    keepers: makeKeepers(),
    ball: newBall(),
    epoch: 0,
    goal: null,
  }
  for (const member of members) game.players.push(footPlayer(member.id, member.team))
  resetPitch(game)
  return game
}

function resetPitch(game) {
  game.epoch++
  game.ball = newBall()
  game.keepers = makeKeepers()
  for (const team of [0, 1]) {
    const players = game.players.filter(player => player.team === team)
    for (const [index, player] of players.entries()) {
      player.x = FIELD.w * (index + 1) / (players.length + 1)
      player.y = (team === 0 ? 0.72 : 0.28) * FIELD.h
      player.vx = player.vy = 0
      player.a = team === 0 ? -Math.PI / 2 : Math.PI / 2
      player.action = null
    }
  }
}

export function enterPitch(game, member) {
  if (game.players.some(player => player.id === member.id)) return
  const player = footPlayer(member.id, member.team)
  const team = game.players.filter(item => item.team === member.team)
  const slots = [0.5, 0.25, 0.75, 0.12, 0.88]
  const slot = slots.find(x => team.every(item => Math.abs(item.x - x * FIELD.w) > player.r * 2))
  player.x = FIELD.w * (slot ?? 0.5)
  player.y = FIELD.h * (member.team === 0 ? 0.74 : 0.26)
  game.players.push(player)
}

export function leavePitch(game, id) {
  if (!game) return
  game.players = game.players.filter(player => player.id !== id)
  if (game.ball.owner === id) {
    game.ball.owner = null
    game.ball.lock = 0
  }
}

export function stepGame(game, now) {
  if (!game.players.length || game.phase === 'ended') return
  if (game.phase === 'kickoff') {
    game.delay = Math.max(0, game.delay - STEP)
    if (game.delay <= STEP / 2) game.phase = 'live'
    return
  }
  game.remaining = Math.max(0, game.remaining - STEP)
  if (game.phase === 'goal') {
    game.delay = Math.max(0, game.delay - STEP)
    if (game.delay <= STEP / 2 || game.remaining <= STEP / 2) {
      if (game.score.includes(game.scoreLimit) || game.remaining <= STEP / 2) game.phase = 'ended'
      else {
        resetPitch(game)
        game.phase = 'live'
        game.goal = null
      }
    }
    return
  }

  const scorer = advancePhysics(game, now)
  if (scorer !== null) {
    game.score[scorer]++
    game.goal = scorer
    game.delay = game.score[scorer] >= game.scoreLimit ? LAST_GOAL_PAUSE : GOAL_PAUSE
    game.phase = 'goal'
  } else if (game.remaining <= STEP / 2) {
    game.remaining = 0
    game.phase = 'ended'
  }
}

function snapshotBody({ id, team, x, y, vx, vy, a, keeper }) {
  return { id, team, x, y, vx, vy, a, keeper }
}

export function snapshot(game, tick) {
  const { x, y, vx, vy, owner } = game.ball
  return {
    tick, epoch: game.epoch, phase: game.phase, remaining: game.remaining,
    delay: game.delay, score: game.score, goal: game.goal,
    players: [...game.players, ...game.keepers].map(snapshotBody),
    ball: { x, y, vx, vy, owner },
  }
}
