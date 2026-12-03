const ACTIVE_ROOM = 'kurdiyen-room-session'

export class Network extends EventTarget {
  constructor() {
    super()
    this.socket = window.io({ autoConnect: false })
    this.id = null
    this.rtt = 0
    this.socket.on('connect', () => this.dispatchEvent(new Event('connect')))
    this.socket.on('disconnect', () => this.dispatchEvent(new Event('disconnect')))
    this.socket.on('connect_error', () => this.dispatchEvent(new Event('disconnect')))
    for (const type of ['room', 'frame']) {
      this.socket.on(type, detail => this.dispatchEvent(new CustomEvent(type, { detail })))
    }
  }

  open() {
    this.socket.connect()
  }

  get online() {
    return this.socket.connected
  }

  saved() {
    try { return JSON.parse(sessionStorage.getItem(ACTIVE_ROOM)) } catch { return null }
  }

  remember(session) {
    try {
      if (session) sessionStorage.setItem(ACTIVE_ROOM, JSON.stringify(session))
      else sessionStorage.removeItem(ACTIVE_ROOM)
    } catch { /* The current page can still play if storage is disabled. */ }
  }

  async request(event, data = null) {
    if (!this.online) throw new Error('Sunucu bağlantısı bekleniyor.')
    let result
    const sentAt = performance.now()
    try { result = await this.socket.timeout(5500).emitWithAck(event, data) }
    catch { throw new Error('Sunucudan yanıt alınamadı. Bağlantıyı kontrol et.') }
    const elapsed = performance.now() - sentAt
    this.rtt = this.rtt ? this.rtt * 0.65 + elapsed * 0.35 : elapsed
    if (!result.ok) throw Object.assign(new Error(result.error), { duplicate: result.duplicate, expired: result.expired })
    return result
  }

  async enter(event, data) {
    const result = await this.request(event, data)
    this.id = result.id
    this.remember({ code: result.room.code, token: result.token })
    return result.room
  }

  async leave() {
    this.remember(null)
    this.id = null
    if (this.online) await this.request('leave')
    else {
      // Replace the pending reconnection so an explicitly left seat is never restored locally.
      this.socket.disconnect()
      this.open()
    }
  }

  input(vector) {
    if (this.online) this.socket.volatile.emit('input', vector)
  }

  action(kind) {
    if (this.online) this.socket.emit('action', kind)
  }
}
