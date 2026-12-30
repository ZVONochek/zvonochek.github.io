import test from 'node:test';
import assert from 'node:assert/strict';
import { flush, keepOnGone } from '../outbox.js';
const save = async () => {};
test('при обрыве сети очередь цела, после связи уходит по порядку', async () => {
  const rec = { outbox: [1, 2] };
  await assert.rejects(flush(rec, async () => { throw new Error('net'); }, save), { queued: true });
  assert.deepEqual(rec.outbox, [1, 2]);
  const sent = [];
  await flush(rec, async (x) => sent.push(x), save);
  assert.deepEqual([sent, rec.outbox], [[1, 2], []]);
});
test('окончательный отказ не блокирует очередь', async () => {
  const rec = { outbox: [1, 2] };
  await assert.rejects(flush(rec, async () => { throw Object.assign(new Error('413'), { permanent: true }); }, save));
  assert.deepEqual(rec.outbox, [2]);
});
test('звёздочка и выключенное автоудаление сохраняют историю', () => {
  assert.equal(keepOnGone({ keepForever: true }, true), true);
  assert.equal(keepOnGone({}, false), true);
  assert.equal(keepOnGone({}, true), false);
});
