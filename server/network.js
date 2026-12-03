import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { Server } from 'socket.io'
import { STEP } from '../public/physics.js'
import { createGame, DEFAULT_SETTINGS, enterPitch, leavePitch, snapshot, stepGame } from './game.js'

const roomAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const GRACE = 60_000
const INPUT_TIMEOUT = 330
const EMPTY_INPUT = { x: 0, y: 0 }

function roomCode(rooms) {
  let code
  do {
    code = Array.from({ length: 5 }, () => roomAlphabet[randomInt(roomAlphabet.length)]).join('')
  } while (rooms.has(code))
  return code
}

function boundedInt(value, fallback, min, max) {
  return Number.isInteger(value) ? Math.max(min, Math.min(max, value)) : fallback
}

function sanitizeSettings(data, count = 0, current = DEFAULT_SETTINGS) {
  return {
    maxPlayers: boundedInt(data?.maxPlayers, current.maxPlayers, Math.max(2, count), 8),
    duration: boundedInt(data?.duration, current.duration, 30, 600),
    scoreLimit: boundedInt(data?.scoreLimit, current.scoreLimit, 1, 15),
  }
}

function teamFor(room) {
  let balance = 0
  for (const member of room.members.values()) balance += member.team === 0 ? 1 : -1
  return balance <= 0 ? 0 : 1
}

function keepHost(room) {
  if (room.members.get(room.hostId)?.socketId) return
  const online = [...room.members.values()].find(member => member.socketId)
  if (online) room.hostId = online.id
}

function roomView(room) {
  return {
    code: room.code, hostId: room.hostId, settings: room.settings,
    phase: room.phase, matchId: room.matchId,
    result: room.phase === 'finished' ? room.game.score : null,
    members: [...room.members.values()].map(member => ({
      id: member.id, name: member.name, team: member.team,
      online: Boolean(member.socketId), playing: member.playing,
    })),
  }
}

export function attachNetwork(http) {
  const io = new Server(http, { maxHttpBufferSize: 8192 })
  const rooms = new Map()
  let tick = 0
  let last = performance.now()
  let accumulated = 0
  let lastSweep = 0
  const publish = room => io.to(room.code).emit('room', roomView(room))

  function depart(socket, reserve) {
    const { room, member } = socket.data
    if (!room || member.socketId !== socket.id) return
    leavePitch(room.game, member.id)
    member.socketId = null
    member.expires = Date.now() + GRACE
    if (!reserve) room.members.delete(member.id)
    keepHost(room)
    delete socket.data.room
    delete socket.data.member
    socket.leave(room.code)
    if (room.members.size) publish(room)
    else rooms.delete(room.code)
  }

  function connectRoom(socket, room, member) {
    member.socketId = socket.id
    member.expires = 0
    member.lastInput = 0
    socket.data.room = room
    socket.data.member = member
    socket.join(room.code)
    keepHost(room)
    if (room.phase === 'playing' && member.playing) enterPitch(room.game, member)
    return { ok: true, id: member.id, token: member.token, room: roomView(room) }
  }

  function newMember(room, value) {
    const id = randomUUID()
    const name = typeof value === 'string' ? value.trim().replace(/[\p{Cc}\p{Cf}]/gu, '').slice(0, 20) : ''
    return {
      id, name: name || `Oyuncu ${randomInt(100, 1000)}`, token: randomBytes(24).toString('base64url'),
      team: teamFor(room), playing: room.phase !== 'finished',
    }
  }

  function initialState(socket, room) {
    publish(room)
    if (room.game) socket.emit('frame', { ...snapshot(room.game, tick), matchId: room.matchId })
  }

  io.on('connection', socket => {
    socket.on('create', (data, ack) => {
      if (typeof ack !== 'function') return
      if (rooms.size >= 500) return ack({ error: 'Sunucu dolu. Biraz sonra tekrar dene.' })
      const room = {
        code: roomCode(rooms), settings: sanitizeSettings(data?.settings),
        phase: 'lobby', members: new Map(), hostId: null, matchId: 0, game: null,
      }
      const member = newMember(room, data?.name)
      depart(socket, false)
      rooms.set(room.code, room)
      room.members.set(member.id, member)
      ack(connectRoom(socket, room, member))
      initialState(socket, room)
    })

    socket.on('join', (data, ack) => {
      if (typeof ack !== 'function') return
      const code = typeof data?.code === 'string' ? data.code.trim().toUpperCase() : ''
      const room = rooms.get(code)
      if (!room) return ack({ error: 'Oda bulunamadı. Kodu kontrol et.' })
      if (socket.data.room === room) {
        const member = socket.data.member
        ack(connectRoom(socket, room, member))
        return initialState(socket, room)
      }
      const reserved = typeof data?.token === 'string' && [...room.members.values()]
        .find(member => member.token === data.token)
      if (data?.token && !reserved) return ack({ error: 'Yeniden bağlanma süresi doldu. Odaya tekrar katılabilirsin.', expired: true })
      if (reserved?.socketId) return ack({ error: 'Bu oyuncu başka bir sekmede bağlı.', duplicate: true })
      if (reserved && reserved.expires < Date.now()) {
        return ack({ error: 'Yeniden bağlanma süresi doldu.', expired: true })
      }
      if (!reserved && room.members.size >= room.settings.maxPlayers) return ack({ error: 'Oda dolu.' })
      depart(socket, false)
      const member = reserved || newMember(room, data?.name)
      if (reserved && data?.playing === false) member.playing = false
      room.members.set(member.id, member)
      ack(connectRoom(socket, room, member))
      initialState(socket, room)
    })

    socket.on('team', (team, ack) => {
      if (typeof ack !== 'function') return
      const { room, member } = socket.data
      if (room?.phase !== 'lobby' || ![0, 1].includes(team)) return ack({ error: 'Takım seçimi lobi açıkken yapılır.' })
      member.team = team
      ack({ ok: true })
      publish(room)
    })

    socket.on('settings', (data, ack) => {
      if (typeof ack !== 'function') return
      const { room, member } = socket.data
      if (room?.phase !== 'lobby' || room.hostId !== member?.id) return ack({ error: 'Ayarları oda sahibi değiştirebilir.' })
      room.settings = sanitizeSettings(data, room.members.size, room.settings)
      ack({ ok: true })
      publish(room)
    })

    socket.on('start', (_, ack) => {
      if (typeof ack !== 'function') return
      const { room, member } = socket.data
      if (room?.phase !== 'lobby' || room.hostId !== member?.id) return ack({ error: 'Maçı oda sahibi başlatabilir.' })
      const online = [...room.members.values()].filter(item => item.socketId)
      if (online.length > 1 && online.every(item => item.team === online[0].team)) {
        return ack({ error: 'Başlamak için iki takımda da oyuncu olmalı.' })
      }
      for (const item of room.members.values()) item.playing = true
      room.game = createGame(room.settings, online)
      room.phase = 'playing'
      room.matchId++
      ack({ ok: true })
      initialState(socket, room)
    })

    socket.on('participate', (playing, ack) => {
      if (typeof ack !== 'function') return
      const { room, member } = socket.data
      if (room?.phase !== 'playing') return ack({ error: 'Şu anda devam eden maç yok.' })
      member.playing = playing === true
      if (member.playing) enterPitch(room.game, member)
      else leavePitch(room.game, member.id)
      ack({ ok: true })
      initialState(socket, room)
    })

    socket.on('return', (_, ack) => {
      if (typeof ack !== 'function') return
      const { room, member } = socket.data
      if (room?.phase !== 'finished' || room.hostId !== member?.id) return ack({ error: 'Yeni turu oda sahibi açabilir.' })
      room.game = null
      room.phase = 'lobby'
      ack({ ok: true })
      publish(room)
    })

    socket.on('input', data => {
      const { room, member } = socket.data
      if (room?.phase !== 'playing' || !member.playing || !Number.isFinite(data?.x) || !Number.isFinite(data?.y)) return
      const now = performance.now()
      if (now - member.lastInput < 10) return
      const player = room.game.players.find(item => item.id === member.id)
      if (!player) return
      const x = Math.max(-1, Math.min(1, data.x))
      const y = Math.max(-1, Math.min(1, data.y))
      const magnitude = Math.max(1, Math.hypot(x, y))
      player.input = { x: x / magnitude, y: y / magnitude }
      member.lastInput = now
    })

    socket.on('action', kind => {
      const { room, member } = socket.data
      if (room?.phase !== 'playing' || room.game.phase !== 'live' || !member.playing || !['shot', 'pass'].includes(kind)) return
      const player = room.game.players.find(item => item.id === member.id)
      const now = performance.now()
      if (player && now >= (member.nextAction || 0)) {
        player.action = { kind, until: now + 140 }
        member.nextAction = now + 95
      }
    })

    socket.on('leave', (_, ack) => {
      depart(socket, false)
      if (typeof ack === 'function') ack({ ok: true })
    })
    socket.on('disconnecting', () => depart(socket, true))
  })

  const clock = setInterval(() => {
    const now = performance.now()
    accumulated += Math.min(0.25, (now - last) / 1000)
    last = now
    while (accumulated >= STEP) {
      accumulated -= STEP
      tick++
      for (const room of rooms.values()) {
        if (room.phase !== 'playing') continue
        for (const player of room.game.players) {
          if (now - room.members.get(player.id).lastInput > INPUT_TIMEOUT) player.input = EMPTY_INPUT
        }
        stepGame(room.game, now)
        if (room.game.phase === 'ended') {
          room.phase = 'finished'
          io.to(room.code).emit('frame', { ...snapshot(room.game, tick), matchId: room.matchId })
          publish(room)
        } else if (tick % 3 === 0 && room.game.players.length) {
          io.to(room.code).volatile.emit('frame', { ...snapshot(room.game, tick), matchId: room.matchId })
        }
      }
    }
    if (now - lastSweep >= 1000) {
      lastSweep = now
      for (const room of rooms.values()) {
        let changed = false
        for (const member of room.members.values()) {
          if (!member.socketId && member.expires <= Date.now()) {
            room.members.delete(member.id)
            changed = true
          }
        }
        if (!room.members.size) rooms.delete(room.code)
        else if (changed) publish(room)
      }
    }
  }, 8)
  http.on('close', () => clearInterval(clock))
  return io
}
