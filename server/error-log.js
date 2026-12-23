// Errors that must not stop the server: each kind is logged once, then every thousandth time.
const REPEAT_EVERY = 1000;

const timesSeen = new Map(); // 'where: message' -> count

export function logError(where, error, detail = '') {
  const kind = `${where}: ${error?.message || error}`;
  const times = (timesSeen.get(kind) || 0) + 1;
  timesSeen.set(kind, times);
  if (times > 1 && times % REPEAT_EVERY) return;
  const count = times > 1 ? ` (×${times})` : '';
  const stack = error?.stack?.split('\n').slice(1, 3).join('\n') || '';
  console.error(`! ${kind}${count}${detail && ` ${detail}`}\n${stack}`);
}
