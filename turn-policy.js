// turn-policy.js — v51: порядок TURN-провайдеров и повторы. Чистые функции
// (tests/turn-policy.test.mjs).

export const TURN_RETRY_MS = [5000, 15000, 30000];

/** Cloudflare — первая очередь, остальные — резерв. Без Cloudflare всё в первой. */
export function splitTurn(list) {
  const pick = (keep) =>
    list
      .map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53(\?|$)/.test(u) && keep(u)) }))
      .filter((s) => s.urls.length);
  const cf = pick((u) => u.includes('turn.cloudflare.com'));
  if (!cf.length) return { primary: pick(() => true), reserve: [] };
  return { primary: cf, reserve: pick((u) => /^turns?:/.test(u) && !u.includes('turn.cloudflare.com')) };
}
