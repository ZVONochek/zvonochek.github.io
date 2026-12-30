// v49: чистые правила маршрутизации звука (проверяются в tests/audio-route.test.mjs).
export const micEnabled = (micOn, deafened) => !!micOn && !deafened;
// Голос собеседника играет ровно одним путём: элемент, граф Web Audio или мост.
export function voiceRoute(s) {
  const bridge = !!s.bridge && (!s.connected || !!s.peerBridge);
  const engine = !bridge && s.engineReady && !s.volumeLocked && (s.vol > 100 || !!s.comp);
  return { elementMuted: !!s.deafened || bridge || engine, rtcToGraph: !bridge, graphOut: bridge || engine };
}
