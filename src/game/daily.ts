import * as Phaser from 'phaser';
import { addGold, addSeeds, getSave, saveNow } from './save';
import { addPassXp } from './pass';

/**
 * Conteúdo diário: o que faz o jogador voltar todo dia.
 * - 3 missões por dia (iguais para todos, sorteadas pela data).
 * - Prêmio por login seguido, 7 dias.
 * - Desafio diário: mesma lenda, mesmos modificadores e mesma semente para todos.
 * O ranking global entra com o backend (Supabase); hoje o recorde é local.
 */

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

/** Semente numérica do dia (igual para todo mundo). */
export function daySeed(key = dayKey()) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

// ------------------------------------------------------------ missões

export type MissionType = 'kills' | 'gold' | 'survive' | 'level' | 'runs' | 'elite';

export interface Mission {
  type: MissionType;
  target: number;
  progress: number;
  claimed: boolean;
  gold: number;
  seeds: number;
}

const MISSION_POOL: { type: MissionType; targets: number[]; text: (n: number) => string }[] = [
  { type: 'kills', targets: [300, 500, 800], text: (n) => `Derrote ${n} inimigos` },
  { type: 'gold', targets: [30, 50, 80], text: (n) => `Junte ${n} de ouro nas partidas` },
  { type: 'survive', targets: [180, 300, 420], text: (n) => `Sobreviva ${n / 60} minutos numa partida` },
  { type: 'level', targets: [10, 15, 20], text: (n) => `Chegue ao nível ${n} numa partida` },
  { type: 'runs', targets: [2, 3, 5], text: (n) => `Jogue ${n} partidas` },
  { type: 'elite', targets: [1, 1, 2], text: (n) => `Derrote ${n} Lobisome${n > 1 ? 'ns' : 'm'}` },
];

export function missionText(m: Mission) {
  return MISSION_POOL.find((p) => p.type === m.type)!.text(m.target);
}

export const MISSION_ICON: Record<MissionType, string> = {
  kills: '💀', gold: '🪙', survive: '⏱️', level: '⭐', runs: '🎮', elite: '🐺',
};

function rollMissions(key: string): Mission[] {
  const rnd = new Phaser.Math.RandomDataGenerator([key, 'missoes']);
  const pool = rnd.shuffle([...MISSION_POOL]);
  return pool.slice(0, 3).map((p, i) => ({
    type: p.type,
    target: p.targets[Math.min(i, 2)],
    progress: 0,
    claimed: false,
    gold: [30, 50, 80][i],
    seeds: 0, // diamante só vem de compra
  }));
}

// ------------------------------------------------------------ login seguido

export const LOGIN_REWARDS: { gold: number; seeds: number }[] = [
  { gold: 20, seeds: 0 }, { gold: 30, seeds: 0 }, { gold: 40, seeds: 0 }, { gold: 50, seeds: 0 },
  { gold: 60, seeds: 0 }, { gold: 80, seeds: 0 }, { gold: 150, seeds: 0 },
];

// ------------------------------------------------------------ desafio diário

export interface ChallengeDef {
  day: string;
  seed: number;
  hero: string;
  mods: string[];
}

export const MOD_TEXT: Record<string, string> = {
  fast: '💨 Inimigos 30% mais rápidos',
  horde: '🐜 50% mais inimigos',
  glass: '💔 Metade da vida, dobro do dano',
  rich: '🪙 Ouro em dobro',
  armed: '⚔️ Começa com todas as armas no nível 2',
  night: '🦇 Morcegos desde o início',
};

export const CHALLENGE_TIME = 300; // 5 minutos

export function todayChallenge(): ChallengeDef {
  const day = dayKey();
  const rnd = new Phaser.Math.RandomDataGenerator([day, 'desafio']);
  const hero = rnd.pick(['saci', 'curupira']); // lendas grátis: todo mundo pode jogar
  const mods = rnd.shuffle(Object.keys(MOD_TEXT)).slice(0, 2);
  return { day, seed: daySeed(day), hero, mods };
}

export function challengeScore(r: { seconds: number; kills: number; level: number }) {
  return Math.round(r.seconds * 3 + r.kills + r.level * 25);
}

// ------------------------------------------------------------ estado salvo

export interface DailyState {
  day: string;
  missions: Mission[];
  lastLogin: string;
  streak: number; // dia atual da sequência (1..7)
  loginClaimed: boolean;
  challengeDay: string;
  challengeBest: number;
  challengeTries: number;
}

/** Estado do dia, renovando missões, sequência de login e desafio quando a data muda. */
export function daily(): DailyState {
  const s = getSave();
  const today = dayKey();
  let d = s.daily;
  if (!d) {
    d = { day: '', missions: [], lastLogin: '', streak: 0, loginClaimed: false, challengeDay: '', challengeBest: 0, challengeTries: 0 };
    s.daily = d;
  }
  // conta logada: missões, login seguido e desafio vêm do servidor (economy.ts), nada é sorteado aqui
  if (s.ownerId) return d;
  const before = JSON.stringify(d);
  if (d.day !== today) {
    d.day = today;
    d.missions = rollMissions(today);
  }
  for (const m of d.missions) m.seeds = 0; // diamante só vem de compra (corrige missões antigas)
  if (d.lastLogin !== today) {
    d.streak = d.lastLogin === yesterdayKey() ? (d.streak % 7) + 1 : 1;
    d.lastLogin = today;
    d.loginClaimed = false;
  }
  if (d.challengeDay !== today) {
    d.challengeDay = today;
    d.challengeBest = 0;
    d.challengeTries = 0;
  }
  if (JSON.stringify(d) !== before) saveNow(); // só grava se mudou
  return d;
}

export function claimLogin() {
  const d = daily();
  if (d.loginClaimed) return null;
  const r = LOGIN_REWARDS[d.streak - 1];
  d.loginClaimed = true;
  addGold(r.gold);
  addSeeds(r.seeds);
  saveNow();
  return r;
}

export function claimMission(i: number) {
  const m = daily().missions[i];
  if (!m || m.claimed || m.progress < m.target) return false;
  m.claimed = true;
  addPassXp(100);
  addGold(m.gold);
  addSeeds(m.seeds);
  saveNow();
  return true;
}

/** Quantas recompensas estão esperando (para o aviso no menu). */
export function pendingRewards() {
  const d = daily();
  return (d.loginClaimed ? 0 : 1) + d.missions.filter((m) => !m.claimed && m.progress >= m.target).length;
}

export interface RunResult { kills: number; gold: number; seconds: number; level: number; elites: number }

/** Chamado uma vez no fim de cada partida. */
export function recordRun(r: RunResult) {
  const d = daily();
  for (const m of d.missions) {
    if (m.claimed) continue;
    switch (m.type) {
      case 'kills': m.progress += r.kills; break;
      case 'gold': m.progress += r.gold; break;
      case 'survive': m.progress = Math.max(m.progress, Math.floor(r.seconds)); break;
      case 'level': m.progress = Math.max(m.progress, r.level); break;
      case 'runs': m.progress += 1; break;
      case 'elite': m.progress += r.elites; break;
    }
    m.progress = Math.min(m.progress, m.target);
  }
  saveNow();
}

/** Registra uma tentativa do desafio; devolve true se for recorde. */
export function recordChallenge(score: number) {
  const d = daily();
  d.challengeTries++;
  const best = score > d.challengeBest;
  if (best) d.challengeBest = score;
  saveNow();
  return best;
}

export function shareText(score: number, r: RunResult, hero: string) {
  const c = todayChallenge();
  const [, m, dd] = c.day.split('-');
  return `🌿 Lendas da Mata · Desafio ${dd}/${m}\n${hero} · ⏱️ ${Math.floor(r.seconds / 60)}:${String(Math.floor(r.seconds % 60)).padStart(2, '0')} · 💀 ${r.kills} · ⭐ ${r.level}\n🏅 ${score.toLocaleString('pt-BR')} pontos`;
}
