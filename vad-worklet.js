// vad-worklet.js — v50: гейт микрофона в аудиопотоке (AudioWorklet).
// Решение «речь / тишина» принимается каждые 10 мс, а не раз в 220 мс из
// таймера страницы. В режиме гейта звук задерживается на preRollMs, поэтому
// к моменту, когда в выход попадает начало слова, гейт уже открыт.
// VadCore — чистая логика без Web Audio (tests/vad.test.mjs).

export class VadCore {
  constructor(sampleRate) {
    this.sr = sampleRate;
    this.win = Math.round(sampleRate / 100); // окно анализа 10 мс
    this.sum = 0;
    this.n = 0;
    this.db = -75;
    this.holdLeft = 0; // сэмплы
    this.speaking = false;
    this.gain = 0;
    this.ring = new Float32Array(Math.ceil(sampleRate * 0.2) + 1);
    this.pos = 0;
    this.cfg = { mode: 'open', gate: -45, enabled: true, ptt: false, preRollMs: 0, holdMs: 400 };
  }

  set(cfg) {
    const before = this.delaySamples();
    Object.assign(this.cfg, cfg);
    // Смена задержки: в буфере старый звук — выбрасываем, чтобы не повторить его.
    if (this.delaySamples() !== before) this.ring.fill(0);
  }

  delaySamples() {
    return Math.min(this.ring.length - 1, Math.round((this.sr * (this.cfg.preRollMs || 0)) / 1000));
  }

  analyse() {
    const rms = Math.sqrt(this.sum / this.n);
    this.sum = 0;
    this.n = 0;
    this.db = rms > 0.00001 ? Math.max(-75, Math.min(0, 20 * Math.log10(rms))) : -75;
    const { mode, gate, holdMs } = this.cfg;
    const threshold = mode === 'open' ? -55 : gate;
    const hold = Math.round((this.sr * holdMs) / 1000);
    if (this.db >= threshold) this.holdLeft = hold;
    else if (this.db >= threshold - 7 && this.holdLeft > 0) this.holdLeft = Math.max(this.holdLeft, hold >> 1);
    else this.holdLeft = Math.max(0, this.holdLeft - this.win);
  }

  /** Обрабатывает блок; true — изменилось состояние «речь». */
  process(input, output) {
    const { mode, enabled, ptt } = this.cfg;
    const delay = this.delaySamples();
    const len = this.ring.length;
    // Атака 8 мс, спад 40 мс — без щелчков и без «съеденного» первого слога.
    const up = 1 - Math.exp(-1 / (0.008 * this.sr));
    const down = 1 - Math.exp(-1 / (0.04 * this.sr));
    let changed = false;
    for (let i = 0; i < output.length; i++) {
      const x = input ? input[i] : 0;
      this.sum += x * x;
      if (++this.n >= this.win) this.analyse();
      const voice = mode === 'ptt' ? !!ptt : this.holdLeft > 0;
      const speaking = enabled && voice;
      if (speaking !== this.speaking) {
        this.speaking = speaking;
        changed = true;
      }
      const target = !enabled ? 0 : mode === 'open' ? 1 : voice ? 1 : 0;
      this.gain += (target - this.gain) * (target > this.gain ? up : down);
      this.ring[this.pos] = x;
      output[i] = this.ring[(this.pos - delay + len) % len] * this.gain;
      this.pos = (this.pos + 1) % len;
    }
    return changed;
  }
}

if (typeof registerProcessor === 'function') {
  registerProcessor(
    'zv-vad',
    class extends AudioWorkletProcessor {
      constructor() {
        super();
        this.core = new VadCore(sampleRate);
        this.port.onmessage = (e) => this.core.set(e.data);
      }
      process(inputs, outputs) {
        if (this.core.process(inputs[0]?.[0], outputs[0][0])) {
          this.port.postMessage({ speaking: this.core.speaking });
        }
        return true;
      }
    }
  );
}
