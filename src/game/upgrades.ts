export interface Stats {
  maxHp: number;
  speed: number;
  magnet: number;
  damageMult: number;
  xpMult: number;
  goldMult: number;
  regen: number;
  revives: number;
  whirlLevel: number;
  leafLevel: number;
  pulseLevel: number;
}

export const MAX_WEAPON_LEVEL = 5;

export function baseStats(): Stats {
  return {
    maxHp: 100, speed: 210, magnet: 110, damageMult: 1, xpMult: 1, goldMult: 1, regen: 0, revives: 0,
    whirlLevel: 1, leafLevel: 0, pulseLevel: 0,
  };
}

// Parâmetros das armas por nível
export const whirl = (lv: number) => ({ orbs: 1 + lv, damage: 6 + 3 * lv, radius: 80 + 8 * lv, spin: 2.6 + 0.2 * lv });
export const leaf = (lv: number) => ({ count: lv, cooldown: 950 - 80 * lv, damage: 9 + 4 * lv, pierce: 1 + Math.floor(lv / 2), speed: 520 });
export const pulse = (lv: number) => ({ radius: 120 + 26 * lv, damage: 10 + 7 * lv, cooldown: 2300 - 170 * lv });

export interface Upgrade {
  id: string;
  icon: string;
  name: string;
  tag: (s: Stats) => string;
  desc: string;
  can: (s: Stats) => boolean;
  apply: (s: Stats) => void;
}

const lvlTag = (lv: number) => (lv === 0 ? 'NOVO' : `NÍVEL ${lv + 1}`);

export const UPGRADES: Upgrade[] = [
  {
    id: 'whirl', icon: '🌪️', name: 'Redemoinho', tag: (s) => lvlTag(s.whirlLevel),
    desc: '+1 redemoinho girando ao seu redor e mais dano',
    can: (s) => s.whirlLevel < MAX_WEAPON_LEVEL, apply: (s) => { s.whirlLevel++; },
  },
  {
    id: 'leaf', icon: '🍃', name: 'Folhas Afiadas', tag: (s) => lvlTag(s.leafLevel),
    desc: 'Dispara folhas no inimigo mais próximo',
    can: (s) => s.leafLevel < MAX_WEAPON_LEVEL, apply: (s) => { s.leafLevel++; },
  },
  {
    id: 'pulse', icon: '🎵', name: 'Assobio do Saci', tag: (s) => lvlTag(s.pulseLevel),
    desc: 'Um assobio que fere tudo em volta',
    can: (s) => s.pulseLevel < MAX_WEAPON_LEVEL, apply: (s) => { s.pulseLevel++; },
  },
  {
    id: 'speed', icon: '💨', name: 'Pé Ligeiro', tag: () => 'ATRIBUTO', desc: '+10% de velocidade',
    can: (s) => s.speed < 330, apply: (s) => { s.speed *= 1.1; },
  },
  {
    id: 'hp', icon: '❤️', name: 'Fôlego da Mata', tag: () => 'ATRIBUTO', desc: '+25 de vida máxima e cura total',
    can: () => true, apply: (s) => { s.maxHp += 25; },
  },
  {
    id: 'magnet', icon: '🧲', name: 'Ímã de Sementes', tag: () => 'ATRIBUTO', desc: '+35% de alcance para pegar XP e ouro',
    can: (s) => s.magnet < 360, apply: (s) => { s.magnet *= 1.35; },
  },
  {
    id: 'dmg', icon: '⚔️', name: 'Força Ancestral', tag: () => 'ATRIBUTO', desc: '+15% de dano em tudo',
    can: () => true, apply: (s) => { s.damageMult *= 1.15; },
  },
];

export function rollUpgrades(s: Stats, n = 3): Upgrade[] {
  const pool = UPGRADES.filter((u) => u.can(s));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}
