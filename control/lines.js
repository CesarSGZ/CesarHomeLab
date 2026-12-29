// How the games of Click Noiz put several people together: a room the server keeps (who is in, and their letters) and a line from browser to
// browser (WebRTC), through the server when they cannot reach each other. Used by Aniquilación Planetaria and Marea Negra.
const ICE = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] };
const CHUNK = 15000;

// The room as the server tells it: polls while there is something to wait for.
export class Room {
  constructor(api, info) { this.api = api; this.id = info.room.id; this.me = info.me; this.room = info.room; this.since = info.since || 0; this.every = 1500; this.on = {}; this.wait = []; this.loop(); }
  get host() { return this.room.host === this.me; }
  async loop() {
    if (this.closed) return; let next = this.every;
    try { const r = await this.api.rooms(`?room=${this.id}&since=${this.since}`); if (this.closed) return; this.fails = 0; this.room = r.room; for (const m of r.msgs) { this.since = Math.max(this.since, m.id); this.wait.push(m); } this.hand(); this.on.room?.(r.room); if (r.msgs.length >= 60) next = 50; }
    catch (e) { this.fails = (this.fails || 0) + 1; if (e.status === 404 || e.status === 403) { this.closed = true; this.on.gone?.(e.message); return; } }
    this.timer = setTimeout(() => this.loop(), next);
  }
  // Letters that arrive before the game is on screen wait for it (the first one often comes with the news that it has started).
  hand() { if (this.on.msg) for (const m of this.wait.splice(0)) this.on.msg(m.from, m.body); }
  poke() { clearTimeout(this.timer); this.loop(); }
  async post(body) { const r = await this.api.rooms(null, { ...body, room: this.id }); if (r.room) { this.room = r.room; this.on.room?.(r.room); } return r; }
  say(to, body) { return this.api.rooms(null, { a: 'say', room: this.id, to, body }).catch(() => {}); }
  close(leave = true) { if (this.closed) return; this.closed = true; clearTimeout(this.timer); if (leave) this.api.rooms(null, { a: 'leave', room: this.id }).catch(() => {}); }
}
// One line to one person: a data channel if it opens; through the server after three seconds without one, and until it opens.
export class Line {
  constructor(room, uid, first, hear) {
    this.room = room; this.uid = uid; this.hear = hear; this.out = []; this.parts = []; this.up = false; this.relay = false; this.last = performance.now(); this.born = performance.now();
    try {
      const pc = this.pc = new RTCPeerConnection(ICE); pc.ondatachannel = e => this.use(e.channel); pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) this.up = false; };
      if (first) { this.use(pc.createDataChannel('o', { ordered: true })); pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => this.ready()).then(() => room.say(uid, { rtc: pc.localDescription })).catch(() => { this.relay = true; }); }
    } catch { this.relay = true; }
  }
  ready() { const pc = this.pc; return pc.iceGatheringState === 'complete' ? Promise.resolve() : new Promise(ok => { const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); }); }
  async letter(d) { try { await this.pc.setRemoteDescription(d); if (d.type === 'offer') { await this.pc.setLocalDescription(await this.pc.createAnswer()); await this.ready(); this.room.say(this.uid, { rtc: this.pc.localDescription }); } } catch { this.relay = true; } }
  use(ch) { this.ch = ch; ch.onopen = () => { this.up = true; this.relay = false; this.flush(); }; ch.onclose = () => { this.up = false; }; ch.onmessage = e => { this.last = performance.now(); const [n, of, s] = [e.data.slice(0, 4), e.data.slice(4, 8), e.data.slice(8)].map((v, i) => (i < 2 ? parseInt(v, 36) : v)); this.parts[n] = s; if (n === of - 1) { const all = this.parts.join(''); this.parts = []; try { this.hear(this.uid, JSON.parse(all)); } catch { /* a broken letter is dropped: the check will notice */ } } }; }
  send(m) { this.out.push(m); this.flush(); }
  flush(now = performance.now()) {
    if (!this.out.length) return;
    if (this.up && this.ch?.readyState === 'open') { for (const m of this.out) { const t = JSON.stringify(m), n = Math.max(1, Math.ceil(t.length / CHUNK)); for (let i = 0; i < n; i++) this.ch.send(i.toString(36).padStart(4, '0') + n.toString(36).padStart(4, '0') + t.slice(i * CHUNK, (i + 1) * CHUNK)); } this.out = []; return; }
    if (!this.relay && now - this.born > 3000) this.relay = true;
    if (this.relay && now - (this.posted || 0) > 1000 && !this.busy) { const b = this.out; this.out = []; this.posted = now; this.busy = true; this.room.say(this.uid, { m: b }).finally(() => { this.busy = false; }); }
  }
  close() { try { this.ch?.close(); this.pc?.close(); } catch { /* already gone */ } }
}
