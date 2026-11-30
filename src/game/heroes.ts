import type { WeaponId } from './upgrades';

export type HeroAnim = 'hop' | 'run' | 'float' | 'snake';

export type Unlock = { type: 'free' } | { type: 'wins'; n: number } | { type: 'gold'; cost: number };

/** Uma arma do kit da lenda: mecânica (id) + nome, ícone e descrição próprios. */
export interface KitWeapon {
  id: WeaponId;
  icon: string;
  name: string;
  desc: string;
}

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  tex: string;
  anim: HeroAnim;
  bodyY: number; // altura do centro do corpo acima dos pés
  desc: string;
  weapon: WeaponId; // arma inicial
  weaponName: string;
  kit: KitWeapon[]; // só estes poderes aparecem ao subir de nível
  projTex: string; // visual do projétil (mecânica 'leaf')
  pulseColor: number; // cor do anel (mecânica 'pulse')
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
    weapon: 'whirl', weaponName: '🌪️ Redemoinho',
    kit: [
      { id: 'whirl', icon: '🌪️', name: 'Redemoinho', desc: '+1 redemoinho girando ao seu redor e mais dano' },
      { id: 'pulse', icon: '🎵', name: 'Assobio do Saci', desc: 'Um assobio que fere tudo em volta' },
      { id: 'leaf', icon: '💨', name: 'Baforada', desc: 'Sopra fumaça do cachimbo no inimigo mais próximo' },
    ],
    projTex: 'smokeball', pulseColor: 0xaef3ff,
    hp: 100, speed: 210, magnetMult: 1, unlock: { type: 'free' }, color: 0xff4d5e,
  },
  {
    id: 'curupira', name: 'Curupira', title: 'O guardião dos pés virados', tex: 'curupira', anim: 'run', bodyY: 32,
    desc: 'Deixa pegadas ao contrário que explodem e confundem os inimigos.',
    weapon: 'trap', weaponName: '👣 Pegadas Trocadas',
    kit: [
      { id: 'trap', icon: '👣', name: 'Pegadas Trocadas', desc: 'Pegadas que explodem e confundem quem pisa' },
      { id: 'leaf', icon: '🍃', name: 'Folhas Afiadas', desc: 'Dispara folhas no inimigo mais próximo' },
      { id: 'pulse', icon: '📣', name: 'Grito da Mata', desc: 'Um grito que empurra e fere tudo em volta' },
    ],
    projTex: 'leaf', pulseColor: 0x9dff6a,
    hp: 125, speed: 200, magnetMult: 1, unlock: { type: 'free' }, color: 0xff8a2a,
  },
  {
    id: 'iara', name: 'Iara', title: 'A mãe das águas', tex: 'iara', anim: 'float', bodyY: 36,
    desc: 'Seu canto encanta os inimigos, que passam a lutar entre si.',
    weapon: 'note', weaponName: '🎶 Canto da Iara',
    kit: [
      { id: 'note', icon: '🎶', name: 'Canto da Iara', desc: 'Notas que encantam: o inimigo luta do seu lado' },
      { id: 'leaf', icon: '🫧', name: 'Bolhas', desc: 'Dispara bolhas d\'água no inimigo mais próximo' },
      { id: 'pulse', icon: '🌊', name: 'Onda', desc: 'Uma onda que fere tudo em volta' },
    ],
    projTex: 'bubble', pulseColor: 0x5fe8ff,
    hp: 85, speed: 205, magnetMult: 1.3, unlock: { type: 'wins', n: 1 }, color: 0x3fd6c4,
  },
  {
    id: 'boitata', name: 'Boitatá', title: 'A cobra de fogo', tex: 'boitata', anim: 'snake', bodyY: 14,
    desc: 'Rápida e incendiária: deixa um rastro em chamas por onde passa.',
    weapon: 'fire', weaponName: '🔥 Rastro de Fogo',
    kit: [
      { id: 'fire', icon: '🔥', name: 'Rastro de Fogo', desc: 'Deixa chamas por onde você passa' },
      { id: 'leaf', icon: '☄️', name: 'Bola de Fogo', desc: 'Cospe bolas de fogo no inimigo mais próximo' },
      { id: 'pulse', icon: '💥', name: 'Explosão', desc: 'Uma explosão de fogo em volta de você' },
    ],
    projTex: 'fireball', pulseColor: 0xffa020,
    hp: 110, speed: 235, magnetMult: 1, unlock: { type: 'gold', cost: 400 }, color: 0xffa020,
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
