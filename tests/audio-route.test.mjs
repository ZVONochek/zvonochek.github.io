import test from 'node:test';
import assert from 'node:assert/strict';
import { micEnabled, voiceRoute } from '../audio-route.js';
const base = { engineReady: true, connected: true, vol: 100 };
test('микрофон следует за Deafen', () => {
  assert.equal(micEnabled(true, true), false);
  assert.equal(micEnabled(true, false), true);
});
test('WebRTC никогда не звучит двумя путями', () => {
  for (const bridge of [0, 1]) for (const peerBridge of [0, 1]) for (const connected of [0, 1])
    for (const comp of [0, 1]) for (const vol of [100, 150]) {
      const r = voiceRoute({ ...base, bridge, peerBridge, connected, comp, vol });
      assert.ok(!(!r.elementMuted && r.graphOut && r.rtcToGraph));
    }
});
test('компрессор работает при 100 %', () => assert.equal(voiceRoute({ ...base, comp: true }).elementMuted, true));
test('собеседник без режима моста остаётся слышен', () =>
  assert.equal(voiceRoute({ ...base, bridge: true }).elementMuted, false));
