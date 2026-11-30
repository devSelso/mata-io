// Save local provisório (localStorage). Depois vira save na nuvem (Supabase).
const KEY = 'ldm_save_v1';
const OLD_GOLD_KEY = 'ldm_gold';
export const IDLE_CAP_MS = 8 * 60 * 60 * 1000; // 8 horas

export interface SaveData {
  gold: number;
  tree: Record<string, number>;
  lastIdle: number; // quando a produção da árvore foi coletada pela última vez
}

let cache: SaveData | null = null;

export function getSave(): SaveData {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) cache = JSON.parse(raw) as SaveData;
  } catch { /* save corrompido: começa do zero */ }
  if (!cache) {
    cache = { gold: Number(localStorage.getItem(OLD_GOLD_KEY) ?? 0) || 0, tree: {}, lastIdle: Date.now() };
    persist();
  }
  return cache;
}

function persist() {
  if (cache) localStorage.setItem(KEY, JSON.stringify(cache));
}

export function loadGold() {
  return getSave().gold;
}

export function addGold(n: number) {
  const s = getSave();
  s.gold += Math.max(0, Math.floor(n));
  persist();
  return s.gold;
}

export function spendGold(n: number) {
  const s = getSave();
  if (s.gold < n) return false;
  s.gold -= n;
  persist();
  return true;
}

export function treeLevel(id: string) {
  return getSave().tree[id] ?? 0;
}

export function setTreeLevel(id: string, lv: number) {
  getSave().tree[id] = lv;
  persist();
}

/** Ouro acumulado pela árvore desde a última coleta (limite de 8 h). */
export function idlePending(ratePerMin: number) {
  const ms = Math.min(Date.now() - getSave().lastIdle, IDLE_CAP_MS);
  return Math.floor((ms / 60000) * ratePerMin);
}

export function idleFull() {
  return Date.now() - getSave().lastIdle >= IDLE_CAP_MS;
}

export function collectIdle(ratePerMin: number) {
  const n = idlePending(ratePerMin);
  const s = getSave();
  s.lastIdle = Date.now();
  s.gold += n;
  persist();
  return n;
}
