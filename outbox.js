// v53: постоянная очередь исходящих. Живёт в записи комнаты (IndexedDB),
// поэтому переживает перезагрузку. Отправка строго по порядку.
export async function flush(rec, deliver, save) {
  let last = null;
  while (rec.outbox?.length) {
    const item = rec.outbox[0];
    try {
      last = await deliver(item);
    } catch (e) {
      if (e.permanent) { rec.outbox.shift(); await save(rec); }
      else e.queued = true;
      throw e;
    }
    rec.outbox.shift();
    await save(rec);
  }
  return last;
}
// Защищённую историю ответ сервера 410 не стирает.
export const keepOnGone = (rec, autoDelete) => !!rec && (!!rec.keepForever || !autoDelete);
