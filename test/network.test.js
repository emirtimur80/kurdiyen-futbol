import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { io as client } from 'socket.io-client'
import { attachNetwork } from '../server/network.js'

function event(socket, name, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off(name, handler)
      reject(new Error('Beklenen olay alınamadı: ' + name))
    }, 4500)
    function handler(data) {
      if (!predicate(data)) return
      clearTimeout(timeout)
      socket.off(name, handler)
      resolve(data)
    }
    socket.on(name, handler)
  })
}

const request = (socket, action, value = null) => socket.timeout(2000).emitWithAck(action, value)

test('two clients create, join, play, drop and recover the same seat', async t => {
  const http = createServer()
  const io = attachNetwork(http)
  await new Promise(resolve => http.listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + http.address().port
  const sockets = []
  t.after(async () => {
    for (const socket of sockets) socket.disconnect()
    await io.close()
  })

  async function connect() {
    const socket = client(origin, { transports: ['websocket'], forceNew: true, autoConnect: false })
    sockets.push(socket)
    const ready = event(socket, 'connect')
    socket.connect()
    await ready
    return socket
  }
  const host = await connect()
  const guest = await connect()
  const third = await connect()
  const created = await request(host, 'create', { name: 'Ev Sahibi', settings: { maxPlayers: 2, duration: 45, scoreLimit: 2 } })
  assert.equal(created.ok, true)
  assert.match(created.room.code, /^[A-Z2-9]{5}$/)
  const joined = await request(guest, 'join', { code: created.room.code, name: 'Misafir' })
  assert.equal(joined.ok, true)
  assert.equal(joined.room.members.find(member => member.id === joined.id).team, 1)
  assert.equal((await request(third, 'join', { code: created.room.code })).error, 'Oda dolu.')
  assert.match((await request(guest, 'settings', { duration: 60 })).error, /oda sahibi/iu)
  assert.equal((await request(host, 'settings', { duration: 60 })).ok, true)
  assert.equal((await request(guest, 'team', 0)).ok, true)
  assert.match((await request(host, 'start')).error, /iki takımda/)
  assert.equal((await request(guest, 'team', 1)).ok, true)

  const live = event(guest, 'frame', frame => frame.phase === 'live')
  assert.equal((await request(host, 'start')).ok, true)
  const initial = await live
  const original = initial.players.find(player => player.id === joined.id)
  assert.ok(initial.remaining > 59)
  const movement = event(host, 'frame', frame => frame.players.find(player => player.id === joined.id)?.y > original.y + 25)
  const send = setInterval(() => guest.emit('input', { x: 0, y: 1, playerId: created.id }), 32)
  try { await movement } finally { clearInterval(send) }

  const dropped = event(host, 'frame', frame => !frame.players.some(player => player.id === joined.id))
  guest.disconnect()
  await dropped
  assert.equal((await request(third, 'join', { code: created.room.code })).error, 'Oda dolu.')
  const reconnect = await connect()
  const restored = await request(reconnect, 'join', { code: created.room.code, token: joined.token })
  assert.equal(restored.id, joined.id)
  assert.equal(restored.room.phase, 'playing')
  const onPitch = event(host, 'frame', frame => frame.players.some(player => player.id === joined.id))
  await onPitch

  const benched = event(host, 'frame', frame => !frame.players.some(player => player.id === joined.id))
  assert.equal((await request(reconnect, 'participate', false)).ok, true)
  await benched
  const returnToPitch = event(host, 'frame', frame => frame.players.some(player => player.id === joined.id))
  assert.equal((await request(reconnect, 'participate', true)).ok, true)
  await returnToPitch

  const reassigned = event(reconnect, 'room', room => room.hostId === joined.id)
  assert.equal((await request(host, 'leave')).ok, true)
  await reassigned
})
