import type { WeaponId } from './upgrades';

export type HeroAnim = 'hop' | 'run' | 'float' | 'snake';

export type Unlock = { type: 'free' } | { type: 'wins'; n: number } | { type: 'gold'; cost: number };

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  tex: string;
  anim: HeroAnim;
  bodyY: number; // altura do centro do corpo acima dos pés
  desc: string;
  weapon: WeaponId;
  weaponName: string;
  hp: number;
  speed: number;
  magnetMult: number;
  unlock: Unlock;
  color: number;
}

export const HEROES: HeroDef[] = [
  {
    id: 'saci', name: 'Saci', title: 'O travesso de uma perna', tex: 'saci', anim: 'hop', bodyY: 30,
    desc: 'Rápido e esquivo. Redemoinhos giram ao seu redor.',
    weapon: 'whirl', weaponName: '🌪️ Redemoinho', hp: 100, speed: 210, magnetMult: 1, unlock: { type: 'free' }, color: 0xff4d5e,
  },
  {
    id: 'curupira', name: 'Curupira', title: 'O guardião dos pés virados', tex: 'curupira', anim: 'run', bodyY: 32,
    desc: 'Deixa pegadas ao contrário que explodem e confundem os inimigos.',
    weapon: 'trap', weaponName: '👣 Pegadas Trocadas', hp: 125, speed: 200, magnetMult: 1, unlock: { type: 'free' }, color: 0xff8a2a,
  },
  {
    id: 'iara', name: 'Iara', title: 'A mãe das águas', tex: 'iara', anim: 'float', bodyY: 36,
    desc: 'Seu canto encanta os inimigos, que passam a lutar entre si.',
    weapon: 'note', weaponName: '🎶 Canto da Iara', hp: 85, speed: 205, magnetMult: 1.3, unlock: { type: 'wins', n: 1 }, color: 0x3fd6c4,
  },
  {
    id: 'boitata', name: 'Boitatá', title: 'A cobra de fogo', tex: 'boitata', anim: 'snake', bodyY: 14,
    desc: 'Rápida e incendiária: deixa um rastro em chamas por onde passa.',
    weapon: 'fire', weaponName: '🔥 Rastro de Fogo', hp: 110, speed: 235, magnetMult: 1, unlock: { type: 'gold', cost: 400 }, color: 0xffa020,
  },
];

export function heroById(id: string): HeroDef {
  return HEROES.find((h) => h.id === id) ?? HEROES[0];
}

export function unlockText(u: Unlock) {
  if (u.type === 'wins') return `Vença a Cuca ${u.n} vez${u.n > 1 ? 'es' : ''}`;
  if (u.type === 'gold') return `🪙 ${u.cost}`;
  return '';
}
