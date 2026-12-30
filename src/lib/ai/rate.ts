/**
 * Each call costs money, so one address and the whole server have a ceiling.
 * It lives in memory: every server instance counts for itself. That is enough
 * against a stuck client; the hard limit is the spend limit of the API key.
 */
const WINDOW_MS = 10 * 60_000;
const PER_ADDRESS = 20;
const TOGETHER = 300;

let since = 0;
let total = 0;
const calls = new Map<string, number>();

export function allow(address: string, now: number): boolean {
  if (now - since >= WINDOW_MS) {
    since = now;
    total = 0;
    calls.clear();
  }
  const mine = (calls.get(address) ?? 0) + 1;
  if (mine > PER_ADDRESS || total >= TOGETHER) return false;
  calls.set(address, mine);
  total++;
  return true;
}
