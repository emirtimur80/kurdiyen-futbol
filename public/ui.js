import { MatchRenderer, paintCover } from './game.js'
import { Network } from './network.js'

const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const matchTeams = ['Limon', 'Mercan']
const screens = new Set(['home', 'join', 'create', 'room', 'match', 'result'])
const joystick = $('#joystick')
const knob = $('#stick')
const dialog = $('#exit')
const net = new Network()
const keys = new Set()
const movementKeys = new Map([
  ['KeyW', [0, -1]], ['ArrowUp', [0, -1]], ['KeyS', [0, 1]], ['ArrowDown', [0, 1]],
  ['KeyA', [-1, 0]], ['ArrowLeft', [-1, 0]], ['KeyD', [1, 0]], ['ArrowRight', [1, 0]],
])
const inviteCode = (new URL(location.href).searchParams.get('room') ?? '').trim().toUpperCase()
let screen = 'home'
let room = null
let seenResult = null
let noticeTimer
let pointer = null
let stick = { x: 0, y: 0 }
let closing = false
let joining = false
let triedInvite = false
let allowFocus = false
let benchWhenReconnected = false

function vector() {
  if (pointer !== null) return { ...stick }
  let x = 0
  let y = 0
  for (const key of keys) {
    const [dx, dy] = movementKeys.get(key)
    x += dx
    y += dy
  }
  const norm = Math.max(1, Math.hypot(x, y))
  return { x: x / norm, y: y / norm }
}

const renderer = new MatchRenderer($('#pitch'), vector)
paintCover($('#hero-field'))
$('#brand-icon').src = $('link[rel="icon"]').href

function savedName() {
  try { return localStorage.getItem('kurdiyen-name') ?? '' } catch { return '' }
}

function rememberName(name) {
  try { localStorage.setItem('kurdiyen-name', name) } catch { /* Optional. */ }
}

function notify(message) {
  if (!message) return
  const notice = $('#notice')
  notice.textContent = message
  notice.hidden = false
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { notice.hidden = true }, 4200)
}

function roomLink(code) {
  const url = new URL('/', location.href)
  if (code) url.searchParams.set('room', code)
  return url.href
}

function routeUrl(next) {
  if (['room', 'match', 'result'].includes(next)) return roomLink(room?.code)
  if (next === 'join' && $('#join-form').elements.code.value === inviteCode) return roomLink(inviteCode)
  return roomLink()
}

function refreshConnection() {
  const status = $('#connection')
  status.closest('.connection').classList.toggle('online', net.online)
  status.textContent = net.online ? 'Çevrimiçi' : room ? 'Yeniden bağlanıyor' : 'Bağlanıyor'
  if (screen === 'match' && !net.online) fieldMessage('Yeniden bağlanıyor')
}

function fieldMessage(label) {
  const banner = $('#field-message')
  if (banner.textContent !== label) banner.textContent = label
  banner.hidden = !label
}

function clearInput() {
  keys.clear()
  pointer = null
  stick = { x: 0, y: 0 }
  knob.style.transform = ''
  net.input({ x: 0, y: 0 })
}

function show(next, mode = 'push') {
  if (screen === 'match' && next !== 'match') clearInput()
  if (mode === 'replace') history.replaceState({ view: next }, '', routeUrl(next))
  if (mode === 'push' && next !== screen) history.pushState({ view: next }, '', routeUrl(next))
  screen = next
  for (const section of $$('[data-screen]')) section.hidden = section.dataset.screen !== next
  $('#back').disabled = next === 'home'
  document.body.classList.toggle('in-match', next === 'match')
  renderer.active = next === 'match'
  refreshConnection()
  if (next === 'room' && room) renderRoom()
  if (next === 'result' && room?.result) renderResult()
  if (next === 'match') {
    if (net.online) fieldMessage('Santra')
    const frame = renderer.frames.at(-1)
    if (frame?.matchId === room?.matchId && renderer.matchCode === room?.code) renderScore(frame)
    else if (room) renderScore({ score: [0, 0], remaining: room.settings.duration, phase: 'kickoff', delay: 2 })
  }
  if (allowFocus && ['join', 'create'].includes(next)) {
    const field = next === 'create' ? $('#create-form').elements.name : $('#join-form').elements.code
    field.focus({ preventScroll: true })
  }
  window.scrollTo(0, 0)
}

function renderRoom() {
  const me = room.members.find(member => member.id === net.id)
  const host = room.hostId === net.id
  const active = room.members.filter(member => member.online).length
  $('#players-count').textContent = `${active} / ${room.settings.maxPlayers} oyuncu bağlı`
  $('#room-code').textContent = room.code
  $('#invite-url').value = roomLink(room.code)
  for (const team of [0, 1]) {
    const list = $(`#team-${team}`)
    list.replaceChildren()
    const members = room.members.filter(member => member.team === team)
    for (const member of members) {
      const li = document.createElement('li')
      li.textContent = member.name
      const tags = [member.id === net.id && 'Sen', member.id === room.hostId && 'Oda sahibi', !member.online && 'Bağlantı koptu']
        .filter(Boolean)
      if (tags.length) {
        const detail = document.createElement('small')
        detail.textContent = tags.join(' · ')
        li.append(detail)
      }
      list.append(li)
    }
    if (!members.length) {
      const li = document.createElement('li')
      li.textContent = 'Oyuncu bekleniyor'
      list.append(li)
    }
    const button = $(`[data-action="team-${team}"]`)
    button.textContent = me?.team === team ? 'Takımın' : team === 0 ? 'Limon’a katıl' : 'Mercan’a katıl'
    button.disabled = room.phase !== 'lobby' || me?.team === team
  }

  const form = $('#settings-form')
  const editable = host && room.phase === 'lobby'
  for (const [name, value] of Object.entries(room.settings)) {
    const input = form.elements[name]
    if (document.activeElement !== input) input.value = value
    input.disabled = !editable
  }
  form.elements.maxPlayers.min = Math.max(2, room.members.length)
  $('#save-settings').hidden = !editable

  const button = $('#room-primary')
  button.hidden = room.phase !== 'playing' && !host
  button.textContent = { lobby: 'Maçı başlat', playing: 'Maça dön', finished: 'Yeni tur aç' }[room.phase]
  $('#lobby-status').textContent = ({
    lobby: host ? '' : 'Maçı oda sahibi başlatacak.',
    playing: 'Maç devam ediyor.',
    finished: host ? 'Maç sona erdi.' : 'Oda sahibinin yeni tur açması bekleniyor.',
  })[room.phase]
}

function renderScore(frame) {
  $('#score-0').textContent = frame.score[0]
  $('#score-1').textContent = frame.score[1]
  const seconds = Math.max(0, Math.ceil(frame.remaining - 0.000001))
  $('#match-time').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  if (!net.online) fieldMessage('Yeniden bağlanıyor')
  else if (frame.phase === 'kickoff') fieldMessage(`Santra · ${Math.max(1, Math.ceil(frame.delay))}`)
  else if (frame.phase === 'goal') fieldMessage(`GOL! · ${matchTeams[frame.goal]}`)
  else fieldMessage('')
}

function renderResult() {
  const [limon, mercan] = room.result
  $('#result-0').textContent = limon
  $('#result-1').textContent = mercan
  $('#winner').textContent = limon === mercan ? 'Berabere' : `${limon > mercan ? 'Limon' : 'Mercan'} kazandı!`
}

function syncRoom(next) {
  if (!net.id || !next.members.some(member => member.id === net.id)) return
  if (room && room.code !== next.code) return
  const newRound = renderer.matchCode === next.code && renderer.matchId !== next.matchId
  if (renderer.matchCode !== next.code || renderer.matchId !== next.matchId) {
    renderer.frames = []
    renderer.local = null
    renderer.matchCode = next.code
    renderer.matchId = next.matchId
  }
  room = next
  renderer.self = net.id
  renderer.rtt = net.rtt
  renderer.names = new Map(room.members.map(member => [member.id, member.name]))
  const self = room.members.find(member => member.id === net.id)
  if (screen === 'room') renderRoom()
  if (closing || benchWhenReconnected) return
  if (room.phase === 'playing' && self.playing) {
    if (screen === 'room') show('match')
    else if (screen === 'result' && newRound) show('match', 'replace')
  }
  if (room.phase === 'finished' && (screen === 'match' || (screen === 'room' && self.playing && seenResult !== room.matchId))) {
    if (dialog.open) dialog.close('cancel')
    seenResult = room.matchId
    show('result', screen === 'match' ? 'replace' : 'push')
  }
}

function formSettings(form) {
  const result = {}
  for (const key of ['maxPlayers', 'duration', 'scoreLimit']) result[key] = form.elements[key].valueAsNumber
  return result
}

async function enter(event, data) {
  if (joining) return
  joining = true
  try {
    const next = await net.enter(event, data)
    room = null
    benchWhenReconnected = false
    seenResult = null
    const profile = next.members.find(member => member.id === net.id)
    if (profile) rememberName(profile.name)
    room = next
    show('room', 'replace')
    syncRoom(next)
  } finally { joining = false }
}

function confirmExit() {
  if (dialog.open) return Promise.resolve(false)
  dialog.returnValue = 'cancel'
  dialog.showModal()
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'exit'), { once: true }))
}

async function moveBack(next) {
  if (closing) return
  if (screen === 'match' && next !== 'match') {
    closing = true
    clearInput()
    const exit = await confirmExit()
    if (!exit) {
      closing = false
      history.pushState({ view: 'match' }, '', routeUrl('match'))
      if (room) syncRoom(room)
      return
    }
    benchWhenReconnected = room?.phase === 'playing'
    if (net.online && benchWhenReconnected) {
      try {
        await net.request('participate', false)
        benchWhenReconnected = false
      }
      catch (error) { notify(error.message) }
    }
    closing = false
    if (room) show('room', next === 'room' ? 'none' : 'replace')
    else show('home', 'replace')
    return
  }
  if (next === 'match' && room?.phase === 'playing') {
    show('room', 'replace')
    try { await net.request('participate', true) }
    catch (error) { notify(error.message) }
    return
  }
  if (['room', 'result', 'match'].includes(next)) {
    if (!room) { show('home', 'replace'); return }
    if (next === 'result' && room.result) show('result', 'none')
    else show('room', next === 'room' ? 'none' : 'replace')
    return
  }
  if (room) {
    room = null
    benchWhenReconnected = false
    renderer.frames = []
    try { await net.leave() } catch (error) { notify(error.message) }
  }
  show(next, 'none')
}

function buttonAction(kind) {
  if (screen !== 'match' || dialog.open) return
  net.action(kind)
  const button = $(kind === 'shot' ? '#shot' : '#pass')
  button.classList.add('pressed')
  setTimeout(() => button.classList.remove('pressed'), 115)
}

function positionStick(event) {
  const box = joystick.getBoundingClientRect()
  const max = box.width * 0.36
  const dx = event.clientX - box.left - box.width / 2
  const dy = event.clientY - box.top - box.height / 2
  const scale = Math.max(max, Math.hypot(dx, dy))
  stick = { x: dx / scale, y: dy / scale }
  knob.style.transform = `translate(${stick.x * max}px, ${stick.y * max}px)`
  net.input(vector())
}

joystick.addEventListener('pointerdown', event => {
  if (pointer !== null || event.button !== 0) return
  event.preventDefault()
  pointer = event.pointerId
  joystick.setPointerCapture(pointer)
  positionStick(event)
})
joystick.addEventListener('pointermove', event => {
  if (pointer === event.pointerId) positionStick(event)
})
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joystick.addEventListener(type, event => {
    if (event.pointerId !== pointer) return
    pointer = null
    stick = { x: 0, y: 0 }
    knob.style.transform = ''
    net.input(vector())
  })
}
for (const [selector, action] of [['#shot', 'shot'], ['#pass', 'pass']]) {
  $(selector).addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    event.preventDefault()
    buttonAction(action)
  })
  $(selector).addEventListener('click', event => {
    if (event.detail === 0) buttonAction(action)
  })
}
window.addEventListener('keydown', event => {
  if (screen !== 'match' || dialog.open) return
  if (movementKeys.has(event.code)) {
    event.preventDefault()
    keys.add(event.code)
    if (!event.repeat) net.input(vector())
  }
  if (event.code === 'Space' || event.code === 'KeyE') {
    event.preventDefault()
    if (!event.repeat) buttonAction(event.code === 'Space' ? 'shot' : 'pass')
  }
  if (event.code === 'Escape') {
    event.preventDefault()
    history.back()
  }
})
window.addEventListener('keyup', event => {
  if (keys.delete(event.code) && screen === 'match') net.input(vector())
})
window.addEventListener('blur', clearInput)
document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput() })
setInterval(() => { if (screen === 'match') net.input(dialog.open ? { x: 0, y: 0 } : vector()) }, 1000 / 30)

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]')
  if (!button || button.disabled) return
  const action = button.dataset.action
  allowFocus = matchMedia('(pointer: fine)').matches
  try {
    if (action === 'back') history.back()
    else if (action === 'create' || action === 'join') show(action)
    else if (action === 'copy') {
      const code = $('#invite-url')
      try {
        await navigator.clipboard.writeText(code.value)
        notify('Davet bağlantısı kopyalandı.')
      } catch {
        code.focus()
        code.select()
        notify('Bağlantı seçildi. Kopyalayabilirsin.')
      }
    } else if (action.startsWith('team-')) await net.request('team', Number(action.at(-1)))
    else if (action === 'room-primary') {
      if (room.phase === 'lobby') await net.request('start')
      else if (room.phase === 'playing') await net.request('participate', true)
      else await net.request('return')
    } else if (action === 'result-room') {
      if (room?.phase === 'finished' && room.hostId === net.id) await net.request('return')
      history.back()
    }
  } catch (error) { notify(error.message) }
})
for (const name of ['create', 'join', 'settings']) {
  const form = $(`#${name}-form`)
  if (name !== 'settings') form.elements.name.value = savedName()
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const button = form.querySelector('button')
    button.disabled = true
    try {
      if (name === 'settings') await net.request('settings', formSettings(form))
      else if (name === 'create') await enter('create', { name: form.elements.name.value, settings: formSettings(form) })
      else await enter('join', { name: form.elements.name.value, code: form.elements.code.value })
    } catch (error) { notify(error.message) }
    finally { button.disabled = false }
  })
}
window.addEventListener('popstate', event => {
  const target = screens.has(event.state?.view) ? event.state.view : 'home'
  void moveBack(target)
})

net.addEventListener('connect', async () => {
  refreshConnection()
  const session = net.saved()
  if (session && (room?.code === session.code || inviteCode === session.code)) {
    try {
      if (room) {
        const next = await net.enter('join', { ...session, name: savedName(), playing: benchWhenReconnected ? false : undefined })
        benchWhenReconnected = false
        syncRoom(next)
        if (screen === 'room' && next.phase === 'playing' && !next.members.find(member => member.id === net.id)?.playing) renderRoom()
      } else await enter('join', { ...session, name: savedName() })
    } catch (error) {
      net.remember(null)
      net.id = null
      const lost = room?.code ?? session.code
      room = null
      notify(error.message)
      $('#join-form').elements.code.value = lost
      show('join', 'replace')
    }
    return
  }
  if (screen === 'join' && /^[A-Z2-9]{5}$/.test(inviteCode) && !triedInvite) {
    triedInvite = true
    try { await enter('join', { code: inviteCode, name: savedName() }) }
    catch (error) { notify(error.message) }
  }
})
net.addEventListener('disconnect', () => {
  clearInput()
  refreshConnection()
})
net.addEventListener('room', event => syncRoom(event.detail))
net.addEventListener('frame', event => {
  if (!room || event.detail.matchId !== room.matchId) return
  renderer.ingest(event.detail)
  if (screen === 'match') renderScore(event.detail)
})

show('home', 'replace')
if (/^[A-Z2-9]{5}$/.test(inviteCode)) {
  $('#join-form').elements.code.value = inviteCode
  show('join')
}
net.open()
