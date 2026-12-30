// bridge-queue.js — v50: очередь воспроизведения аудиомоста. Помнит все
// запланированные фрагменты и при сбросе действительно отменяет их (раньше
// сбрасывалось только время, и новые фрагменты ложились поверх старых).
// Запас буфера адаптивный: растёт после опустошения, медленно убывает.

export class PlayoutQueue {
  constructor({ min = 0.05, max = 0.35, maxAhead = 0.8 } = {}) {
    Object.assign(this, { min, max, maxAhead });
    this.target = min;
    this.next = 0;
    this.live = new Set();
    this.underruns = 0;
    this.drops = 0;
  }

  /** src — AudioBufferSourceNode (или совместимый объект), now — ctx.currentTime. */
  push(src, duration, now) {
    if (this.next - now > this.maxAhead) {
      this.flush();
      this.drops++;
    }
    if (this.next <= now) {
      // Пауза дольше 1,5 с — это новая фраза, а не проблема сети.
      if (this.next && now - this.next < 1.5) {
        this.underruns++;
        this.target = Math.min(this.max, this.target + 0.05);
      }
      this.next = now + this.target;
    } else {
      this.target = Math.max(this.min, this.target - 0.0005);
    }
    const at = this.next;
    this.live.add(src);
    src.onended = () => this.live.delete(src);
    src.start(at);
    this.next = at + duration;
    return at;
  }

  flush() {
    for (const src of this.live) {
      try { src.stop(); } catch {}
      try { src.disconnect(); } catch {}
    }
    this.live.clear();
    this.next = 0;
  }
}

/** Голосовой пакет свежий? Номер seq точнее времени ts (старые клиенты шлют только ts). */
export function acceptVoice(peer, m) {
  if (Number.isFinite(m.seq)) {
    if (peer.voiceSeq !== undefined && m.seq <= peer.voiceSeq) return false;
    peer.voiceSeq = m.seq;
    return true;
  }
  if (m.ts < peer.voiceTs) return false;
  peer.voiceTs = m.ts;
  return true;
}
