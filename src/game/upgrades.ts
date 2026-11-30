export interface Stats {
  maxHp: number;
  speed: number;
  magnet: number;
  damageMult: number;
  whirlLevel: number;
  leafLevel: number;
  pulseLevel: number;
}

export const MAX_WEAPON_LEVEL = 5;

export function baseStats(): Stats {
  return { maxHp: 100, speed: 170, magnet: 90, damageMult: 1, whirlLevel: 1, leafLevel: 0, pulseLevel: 0 };
}

// Parâmetros das armas por nível
export const whirl = (lv: number) => ({ orbs: 1 + lv, damage: 6 + 3 * lv, radius: 62 + 6 * lv, spin: 2.6 + 0.2 * lv });
export const leaf = (lv: number) => ({ count: lv, cooldown: 950 - 80 * lv, damage: 9 + 4 * lv, pierce: 1 + Math.floor(lv / 2), speed: 420 });
export const pulse = (lv: number) => ({ radius: 95 + 22 * lv, damage: 10 + 7 * lv, cooldown: 2300 - 170 * lv });

export interface Upgrade {
  id: string;
  name: string;
  desc: (s: Stats) => string;
  can: (s: Stats) => boolean;
  apply: (s: Stats) => void;
}

const lvlTag = (lv: number) => (lv === 0 ? 'NOVO' : `nível ${lv + 1}`);

export const UPGRADES: Upgrade[] = [
  {
    id: 'whirl', name: 'Redemoinho',
    desc: (s) => `${lvlTag(s.whirlLevel)}: +1 redemoinho girando ao seu redor, mais dano`,
    can: (s) => s.whirlLevel < MAX_WEAPON_LEVEL,
    apply: (s) => { s.whirlLevel++; },
  },
  {
    id: 'leaf', name: 'Folhas Afiadas',
    desc: (s) => `${lvlTag(s.leafLevel)}: dispara folhas no inimigo mais próximo`,
    can: (s) => s.leafLevel < MAX_WEAPON_LEVEL,
    apply: (s) => { s.leafLevel++; },
  },
  {
    id: 'pulse', name: 'Assobio do Saci',
    desc: (s) => `${lvlTag(s.pulseLevel)}: um assobio que fere tudo em volta`,
    can: (s) => s.pulseLevel < MAX_WEAPON_LEVEL,
    apply: (s) => { s.pulseLevel++; },
  },
  {
    id: 'speed', name: 'Pé Ligeiro', desc: () => '+10% de velocidade',
    can: (s) => s.speed < 280, apply: (s) => { s.speed *= 1.1; },
  },
  {
    id: 'hp', name: 'Fôlego da Mata', desc: () => '+25 de vida máxima e cura total',
    can: () => true, apply: (s) => { s.maxHp += 25; },
  },
  {
    id: 'magnet', name: 'Ímã de Sementes', desc: () => '+35% de alcance para pegar XP e ouro',
    can: (s) => s.magnet < 300, apply: (s) => { s.magnet *= 1.35; },
  },
  {
    id: 'dmg', name: 'Força Ancestral', desc: () => '+15% de dano em tudo',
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
