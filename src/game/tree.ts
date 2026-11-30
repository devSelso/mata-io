import { treeLevel } from './save';
import type { Stats } from './upgrades';

/** Upgrades permanentes da Árvore-Mãe (nomes provisórios). */
export interface TreeUpgrade {
  id: string;
  icon: string;
  name: string;
  max: number;
  baseCost: number;
  growth: number;
  effect: (lv: number) => string;
}

export const idleRate = (lv: number) => 0.5 + 0.5 * lv; // ouro por minuto

export const TREE: TreeUpgrade[] = [
  { id: 'vida', icon: '❤️', name: 'Casca Forte', max: 10, baseCost: 15, growth: 1.45, effect: (lv) => `+${lv * 10} de vida` },
  { id: 'dano', icon: '⚔️', name: 'Seiva Ancestral', max: 10, baseCost: 20, growth: 1.5, effect: (lv) => `+${lv * 6}% de dano` },
  { id: 'veloc', icon: '💨', name: 'Vento da Mata', max: 5, baseCost: 25, growth: 1.6, effect: (lv) => `+${lv * 4}% de velocidade` },
  { id: 'ima', icon: '🧲', name: 'Raízes que Puxam', max: 5, baseCost: 15, growth: 1.5, effect: (lv) => `+${lv * 15}% de alcance de coleta` },
  { id: 'xp', icon: '📖', name: 'Sabedoria Antiga', max: 5, baseCost: 30, growth: 1.6, effect: (lv) => `+${lv * 8}% de XP` },
  { id: 'ouro', icon: '🪙', name: 'Sorte do Saci', max: 5, baseCost: 30, growth: 1.7, effect: (lv) => `+${lv * 20}% de ouro` },
  { id: 'regen', icon: '💧', name: 'Orvalho', max: 5, baseCost: 40, growth: 1.7, effect: (lv) => `+${(lv * 0.3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vida/s` },
  { id: 'idle', icon: '🌱', name: 'Raízes Profundas', max: 10, baseCost: 25, growth: 1.5, effect: (lv) => `árvore produz ${idleRate(lv)} ouro/min` },
  { id: 'reviver', icon: '✨', name: 'Segunda Chance', max: 1, baseCost: 250, growth: 1, effect: () => 'revive 1 vez por partida' },
];

export function treeCost(u: TreeUpgrade, lv: number) {
  return Math.round(u.baseCost * Math.pow(u.growth, lv));
}

/** Aplica os upgrades comprados aos atributos iniciais da partida. */
export function applyTree(s: Stats) {
  s.maxHp += 10 * treeLevel('vida');
  s.damageMult *= 1 + 0.06 * treeLevel('dano');
  s.speed *= 1 + 0.04 * treeLevel('veloc');
  s.magnet *= 1 + 0.15 * treeLevel('ima');
  s.xpMult = 1 + 0.08 * treeLevel('xp');
  s.goldMult = 1 + 0.2 * treeLevel('ouro');
  s.regen += 0.3 * treeLevel('regen');
  s.revives = treeLevel('reviver');
}

export function currentIdleRate() {
  return idleRate(treeLevel('idle'));
}
