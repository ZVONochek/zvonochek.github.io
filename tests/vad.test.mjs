// v50: гейт микрофона и очередь моста — чистая логика без браузера.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VadCore } from '../vad-worklet.js';
import { PlayoutQueue, acceptVoice } from '../bridge-queue.js';

const SR = 48000;
const ms = (n) => Math.round((SR * n) / 1000);
function run(core, signal) {
  const out = new Float32Array(signal.length);
  for (let i = 0; i + 128 <= signal.length; i += 128) core.process(signal.subarray(i, i + 128), out.subarray(i, i + 128));
  return out;
}
// 500 мс тишины, 300 мс «речи», 700 мс тишины
const phrase = () => new Float32Array(ms(1500)).map((_, i) => (i >= ms(500) && i < ms(800) ? (i % 2 ? 0.2 : -0.2) : 0));

test('VAD: с предбуфером начало слова не обрезается', () => {
  const core = new VadCore(SR);
  core.set({ mode: 'vad', preRollMs: 100 });
  const out = run(core, phrase());
  assert.ok(Math.abs(out[ms(600) + 1]) > 0.19, 'первый сэмпл слова проходит с полным уровнем');
  assert.ok(Math.abs(out[ms(895)]) > 0.19, 'окончание слова тоже');
  assert.equal(core.speaking, false, 'после удержания гейт закрылся');
});

test('VAD: открытие быстрее 20 мс и без предбуфера, mute закрывает выход', () => {
  const core = new VadCore(SR);
  core.set({ mode: 'vad' });
  const out = run(core, phrase());
  assert.ok(Math.abs(out[ms(525)]) > 0.1);
  core.set({ mode: 'open', enabled: false });
  assert.ok(run(core, phrase()).every((x) => Math.abs(x) < 1e-6));
});

test('VAD: рация открывает гейт только по кнопке', () => {
  const core = new VadCore(SR);
  core.set({ mode: 'ptt' });
  assert.ok(run(core, phrase()).every((x) => x === 0));
  core.set({ ptt: true });
  assert.ok(run(core, phrase()).some((x) => Math.abs(x) > 0.19));
});

const source = (log) => ({ start: (t) => log.push(['start', t]), stop: () => log.push(['stop']), disconnect() {} });

test('очередь моста: фрагменты встык, при переполнении старые отменяются', () => {
  const log = [];
  const q = new PlayoutQueue({ maxAhead: 0.5 });
  const a = q.push(source(log), 0.4, 10);
  const b = q.push(source(log), 0.4, 10);
  assert.ok(Math.abs(b - a - 0.4) < 1e-9);
  const c = q.push(source(log), 0.4, 10);
  assert.equal(log.filter((e) => e[0] === 'stop').length, 2);
  assert.ok(c < b);
  assert.equal(q.live.size, 1);
});

test('очередь моста: запас растёт после опустошения', () => {
  const q = new PlayoutQueue();
  q.push(source([]), 0.1, 1);
  q.push(source([]), 0.1, 1.3);
  assert.equal(q.underruns, 1);
  assert.ok(q.target > q.min);
});

test('номера пакетов: повторы и опоздавшие отбрасываются, старый клиент — по ts', () => {
  const p = {};
  assert.equal(acceptVoice(p, { seq: 1 }), true);
  assert.equal(acceptVoice(p, { seq: 3 }), true);
  assert.equal(acceptVoice(p, { seq: 2 }), false);
  assert.equal(acceptVoice(p, { seq: 3 }), false);
  const old = {};
  assert.equal(acceptVoice(old, { ts: 5 }), true);
  assert.equal(acceptVoice(old, { ts: 4 }), false);
});
