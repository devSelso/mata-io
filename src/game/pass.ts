import { addGold, addSeeds, addSkin, getSave, saveNow } from './save';
import type { Product } from './store';

/**
 * Passe de batalha (temporada).
 * - Trilha grátis: coisas simples (moedas e uma skin simples).
 * - Passe da Mata (R$ 19,90): diamantes, skins de diamante e 2 skins exclusivas.
 * XP do passe: 1 XP por segundo vivo numa partida + 100 por missão. Zera em ~7 h (7 dias × 1 h).
 */

export const SEASON = { id: 's1', name: 'Temporada 1 · Mata em Chamas', ends: '2026-12-31' };
export const TIERS = 30;
export const XP_PER_TIER = 840; // 30 níveis × 840 = 25.200 XP = 7 horas de partida (1 XP por segundo)

export type Reward = { kind: 'gold'; amount: number } | { kind: 'diamond'; amount: number } | { kind: 'skin'; skin: string; name: string };

/** Recompensa da trilha grátis por nível (1..30). */
export function freeReward(tier: number): Reward {
  if (tier === 15) return { kind: 'skin', skin: 'saci_azul', name: 'Gorro Azul' };
  if (tier === 30) return { kind: 'gold', amount: 300 };
  return { kind: 'gold', amount: tier % 5 === 0 ? 60 : 20 };
}

/** Recompensa do Passe da Mata por nível (1..30). */
export function premiumReward(tier: number): Reward {
  switch (tier) {
    case 1: return { kind: 'diamond', amount: 30 };
    case 8: return { kind: 'skin', skin: 'saci_junino', name: 'Saci Junino' };
    case 12: return { kind: 'skin', skin: 'iara_lua', name: 'Iara Lua de Prata' };
    case 20: return { kind: 'skin', skin: 'curupira_azul', name: 'Chama Azul' };
    case 30: return { kind: 'skin', skin: 'boitata_azul', name: 'Boitatá Fogo Azul' };
    default:
      return tier % 5 === 0 ? { kind: 'diamond', amount: 40 } : tier % 2 === 0 ? { kind: 'gold', amount: 120 } : { kind: 'diamond', amount: 10 };
  }
}

export function rewardIcon(r: Reward) {
  if (r.kind === 'gold') return '🪙';
  if (r.kind === 'diamond') return '💎';
  return '🎨';
}

export function rewardText(r: Reward) {
  if (r.kind === 'skin') return r.name;
  return `${r.amount}`;
}

export const PASS_PRODUCT: Product = {
  id: 'pass_s1', icon: '🎫', name: 'Passe da Mata', desc: 'Temporada 1: diamantes e 4 skins, 2 delas exclusivas',
  currency: 'brl', price: 19.9, oneTime: true, grant: () => unlockPremium(),
};

export interface PassState {
  season: string;
  xp: number;
  premium: boolean;
  free: number[]; // níveis já pegos na trilha grátis
  prem: number[]; // níveis já pegos no passe pago
}

export function pass(): PassState {
  const s = getSave();
  if (!s.pass || s.pass.season !== SEASON.id) {
    s.pass = { season: SEASON.id, xp: 0, premium: false, free: [], prem: [] };
    saveNow();
  }
  return s.pass;
}

export function passTier() {
  return Math.min(TIERS, Math.floor(pass().xp / XP_PER_TIER));
}

export function addPassXp(n: number) {
  const p = pass();
  p.xp = Math.min(p.xp + Math.max(0, Math.floor(n)), TIERS * XP_PER_TIER);
  saveNow();
}

/** XP do passe ganho numa partida. */
export function runPassXp(r: { seconds: number }) {
  return Math.floor(r.seconds); // só tempo jogado: 1 XP por segundo vivo
}

export function unlockPremium() {
  pass().premium = true;
  saveNow();
}

function grant(r: Reward) {
  if (r.kind === 'gold') addGold(r.amount);
  else if (r.kind === 'diamond') addSeeds(r.amount);
  else addSkin(r.skin);
}

export function claim(track: 'free' | 'prem', tier: number) {
  const p = pass();
  if (tier > passTier()) return false;
  if (track === 'prem' && !p.premium) return false;
  const list = track === 'free' ? p.free : p.prem;
  if (list.includes(tier)) return false;
  list.push(tier);
  grant(track === 'free' ? freeReward(tier) : premiumReward(tier));
  saveNow();
  return true;
}

export function passPending() {
  const p = pass();
  const tier = passTier();
  let n = 0;
  for (let t = 1; t <= tier; t++) {
    if (!p.free.includes(t)) n++;
    if (p.premium && !p.prem.includes(t)) n++;
  }
  return n;
}

export function daysLeft() {
  const end = new Date(`${SEASON.ends}T23:59:59`);
  return Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86400000));
}
