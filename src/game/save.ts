// Save local provisório (localStorage). Depois vira save na nuvem (Supabase).
import type { DailyState } from './daily';
import type { PassState } from './pass';
const KEY = 'ldm_save_v1';
const OLD_GOLD_KEY = 'ldm_gold';
export const IDLE_CAP_MS = 8 * 60 * 60 * 1000; // 8 horas

export interface SaveData {
  gold: number;
  tree: Record<string, number>;
  lastIdle: number; // quando a produção da árvore foi coletada pela última vez
  heroes: string[]; // lendas desbloqueadas
  hero: string; // lenda escolhida
  wins: number;
  seeds: number; // Sementes de Ouro (moeda premium)
  purchases: string[]; // compras únicas já feitas (ex.: pacote inicial)
  skins: string[]; // skins compradas
  equipped: Record<string, string>; // skin em uso por lenda
  lastAd: number; // quando o último anúncio terminou (limite de frequência)
  daily?: DailyState; // missões, login seguido e desafio do dia
  pass?: PassState; // passe de batalha da temporada
  updatedAt?: number; // para decidir entre save local e da nuvem
  name?: string; // nome do jogador (conta)
  ownerId?: string; // conta dona deste save (vazio = convidado)
  stats?: { runs: number; wins: number; kills: number; bestTime: number; bestScore: number; playSeconds: number };
}

let cache: SaveData | null = null;
/** Avisado a cada gravação (usado para enviar o save à nuvem). */
let onPersist: ((s: SaveData) => void) | null = null;

export function addSeeds(n: number) {
  const s = getSave();
  s.seeds += Math.max(0, Math.floor(n));
  persist();
  return s.seeds;
}

export function spendSeeds(n: number) {
  const s = getSave();
  if (s.seeds < n) return false;
  s.seeds -= n;
  persist();
  return true;
}

export function hasPurchase(id: string) {
  return getSave().purchases.includes(id);
}

export function recordPurchase(id: string) {
  const s = getSave();
  if (!s.purchases.includes(id)) s.purchases.push(id);
  persist();
}

export function getSave(): SaveData {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) cache = JSON.parse(raw) as SaveData;
  } catch { /* save corrompido: começa do zero */ }
  if (!cache) {
    cache = { gold: Number(localStorage.getItem(OLD_GOLD_KEY) ?? 0) || 0, tree: {}, lastIdle: Date.now(), heroes: [], hero: 'saci', wins: 0, seeds: 0, purchases: [], skins: [], equipped: {}, lastAd: 0 };
  }
  // campos novos em saves antigos
  cache.heroes ??= [];
  for (const h of ['saci', 'curupira']) if (!cache.heroes.includes(h)) cache.heroes.push(h);
  cache.hero ??= 'saci';
  cache.wins ??= 0;
  cache.seeds ??= 0;
  cache.purchases ??= [];
  cache.skins ??= [];
  cache.equipped ??= {};
  cache.lastAd ??= 0;
  persist();
  return cache;
}

export function unlockHero(id: string) {
  const s = getSave();
  if (!s.heroes.includes(id)) s.heroes.push(id);
  persist();
}

export function selectHero(id: string) {
  getSave().hero = id;
  persist();
}

/** Registra uma vitória e devolve as lendas desbloqueadas por ela. */
export function recordWin(): string[] {
  const s = getSave();
  s.wins++;
  const fresh: string[] = [];
  if (s.wins >= 1 && !s.heroes.includes('iara')) { s.heroes.push('iara'); fresh.push('iara'); }
  persist();
  return fresh;
}

function persist() {
  if (!cache) return;
  cache.updatedAt = Date.now();
  localStorage.setItem(KEY, JSON.stringify(cache));
  onPersist?.(cache);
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

export function ownsSkin(id: string, price: number) {
  return price === 0 || getSave().skins.includes(id);
}

export function addSkin(id: string) {
  const s = getSave();
  if (!s.skins.includes(id)) s.skins.push(id);
  persist();
}

export function equipSkin(hero: string, id: string) {
  getSave().equipped[hero] = id;
  persist();
}

export function markAd() {
  getSave().lastAd = Date.now();
  persist();
}

/** Grava o save depois de mudanças feitas direto no objeto (ex.: estado diário). */
export function saveNow() {
  persist();
}

export function setPersistHook(fn: ((s: SaveData) => void) | null) {
  onPersist = fn;
}

/**
 * Aplica o estado que o servidor devolveu (conta logada): moedas, diamantes, lendas, skins,
 * árvore, passe, missões e estatísticas. O relógio da árvore é convertido para o relógio deste aparelho.
 */
export function applyEconomy(e: {
  gold: number; seeds: number; heroes: string[]; skins: string[]; purchases: string[]; tree: Record<string, number>;
  lastIdle: number; wins: number; pass: PassState; daily: DailyState; stats: NonNullable<SaveData['stats']>; serverNow: number;
}) {
  const s = getSave();
  s.gold = e.gold;
  s.seeds = e.seeds;
  s.heroes = [...e.heroes];
  s.skins = [...e.skins];
  s.purchases = [...e.purchases];
  s.tree = { ...e.tree };
  s.lastIdle = e.lastIdle + (Date.now() - e.serverNow);
  s.wins = e.wins;
  s.pass = { ...e.pass, free: [...(e.pass.free ?? [])], prem: [...(e.pass.prem ?? [])] };
  s.daily = { ...s.daily, ...e.daily } as DailyState;
  s.stats = { ...{ runs: 0, wins: 0, kills: 0, bestTime: 0, bestScore: 0, playSeconds: 0 }, ...e.stats };
  persist();
}

/** Troca o save inteiro (ex.: veio da nuvem mais novo que o local). */
export function replaceSave(data: SaveData) {
  cache = data;
  localStorage.setItem(KEY, JSON.stringify(cache));
  getSave(); // completa campos que faltarem
}

/** Soma uma partida às estatísticas do perfil. */
export function recordStats(r: { kills: number; seconds: number; score: number; win: boolean }) {
  const s = getSave();
  const st = (s.stats ??= { runs: 0, wins: 0, kills: 0, bestTime: 0, bestScore: 0, playSeconds: 0 });
  st.runs++;
  if (r.win) st.wins++;
  st.kills += r.kills;
  st.playSeconds += r.seconds;
  st.bestTime = Math.max(st.bestTime, Math.floor(r.seconds));
  st.bestScore = Math.max(st.bestScore, r.score);
  persist();
}

/** Nível da conta pelo tempo total jogado: cada nível pede um pouco mais (1º em 10 min). */
export function accountLevel(playSeconds: number) {
  let lv = 1, need = 600, left = playSeconds;
  while (left >= need) { left -= need; lv++; need = Math.round(need * 1.15); }
  return { level: lv, into: left, need };
}

/** Apaga o save deste aparelho (ao sair da conta: o progresso dela fica na nuvem, não vaza para a próxima conta). */
export function resetLocalSave() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(OLD_GOLD_KEY);
  cache = null;
  getSave();
}
