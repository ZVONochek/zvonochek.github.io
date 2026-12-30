import test from 'node:test';
import assert from 'node:assert/strict';
import { splitTurn } from '../turn-policy.js';

const cf = { urls: ['turn:turn.cloudflare.com:3478', 'turn:turn.cloudflare.com:53'], username: 'a', credential: 'b' };
const other = { urls: 'turns:relay.example:443', username: 'c', credential: 'd' };

test('Cloudflare первым, остальные сохраняются в резерве, порт 53 убран', () => {
  const { primary, reserve } = splitTurn([other, cf]);
  assert.deepEqual(primary.map((s) => s.urls), [['turn:turn.cloudflare.com:3478']]);
  assert.deepEqual(reserve.map((s) => s.urls), [['turns:relay.example:443']]);
  assert.equal(reserve[0].username, 'c');
});

test('без Cloudflare все провайдеры в первой очереди', () => {
  const { primary, reserve } = splitTurn([other]);
  assert.equal(primary.length, 1);
  assert.equal(reserve.length, 0);
});
