export type WeaponId = 'whirl' | 'leaf' | 'pulse' | 'trap' | 'note' | 'fire';

export interface Stats {
  maxHp: number;
  speed: number;
  magnet: number;
  damageMult: number;
  xpMult: number;
  goldMult: number;
  regen: number;
  revives: number;
  weapons: Record<WeaponId, number>; // nível de cada arma (0 = não tem)
}

export const MAX_WEAPON_LEVEL = 5;

export function baseStats(): Stats {
  return {
    maxHp: 100, speed: 210, magnet: 110, damageMult: 1, xpMult: 1, goldMult: 1, regen: 0.4, revives: 0,
    weapons: { whirl: 0, leaf: 0, pulse: 0, trap: 0, note: 0, fire: 0 },
  };
}

// Parâmetros das armas por nível
export const whirl = (lv: number) => ({ orbs: 1 + lv, damage: 6 + 3 * lv, radius: 80 + 8 * lv, spin: 2.6 + 0.2 * lv });
export const leaf = (lv: number) => ({ count: lv, cooldown: 950 - 80 * lv, damage: 9 + 4 * lv, pierce: 1 + Math.floor(lv / 2), speed: 520 });
export const pulse = (lv: number) => ({ radius: 120 + 26 * lv, damage: 10 + 7 * lv, cooldown: 2300 - 170 * lv });
export const trap = (lv: number) => ({ interval: 1300 - 110 * lv, damage: 16 + 9 * lv, radius: 80 + 10 * lv, confuse: 1500 + 300 * lv, max: 3 + lv, life: 7000 });
export const note = (lv: number) => ({ cooldown: 1150 - 110 * lv, count: 1 + Math.floor(lv / 2), damage: 11 + 5 * lv, charm: 0.25 + 0.1 * lv, charmTime: 3000 + 300 * lv, speed: 330 });
export const fire = (lv: number) => ({ life: 1300 + 250 * lv, damage: 5 + 3 * lv, tick: 300, radius: 24 + 3 * lv });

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

const weaponUp = (id: WeaponId, icon: string, name: string, desc: string): Upgrade => ({
  id, icon, name, desc,
  tag: (s) => lvlTag(s.weapons[id]),
  can: (s) => s.weapons[id] < MAX_WEAPON_LEVEL,
  apply: (s) => { s.weapons[id]++; },
});

export const UPGRADES: Upgrade[] = [
  weaponUp('whirl', '🌪️', 'Redemoinho', '+1 redemoinho girando ao seu redor e mais dano'),
  weaponUp('leaf', '🍃', 'Folhas Afiadas', 'Dispara folhas no inimigo mais próximo'),
  weaponUp('pulse', '🎵', 'Assobio do Saci', 'Um assobio que fere tudo em volta'),
  weaponUp('trap', '👣', 'Pegadas Trocadas', 'Pegadas que explodem e confundem quem pisa'),
  weaponUp('note', '🎶', 'Canto da Iara', 'Notas que encantam: o inimigo passa a lutar do seu lado'),
  weaponUp('fire', '🔥', 'Rastro de Fogo', 'Deixa chamas por onde você passa'),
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

/** Sorteia 3 opções; armas que o herói já tem aparecem com mais frequência. */
export function rollUpgrades(s: Stats, n = 3): Upgrade[] {
  const pool = UPGRADES.filter((u) => u.can(s));
  const owned = (u: Upgrade) => (u.id in s.weapons && s.weapons[u.id as WeaponId] > 0 ? 2 : 1);
  const picked: Upgrade[] = [];
  while (picked.length < n && pool.length > 0) {
    const total = pool.reduce((a, u) => a + owned(u), 0);
    let r = Math.random() * total;
    const i = pool.findIndex((u) => (r -= owned(u)) < 0);
    picked.push(pool.splice(i < 0 ? 0 : i, 1)[0]);
  }
  return picked;
}
