/**
 * Skins: só visual (nunca muda poder). Cada uma tem visual próprio e efeitos:
 * rastro ao andar, aura e cor das faíscas/mortes. Vendidas por Sementes de Ouro.
 */

export type Rarity = 'Clássica' | 'Rara' | 'Épica' | 'Lendária';

export interface SkinFx {
  trailKey?: string; // textura das partículas do rastro
  trailTint?: number[];
  aura?: number; // cor da aura pulsante
  hitTint?: number[]; // cor das faíscas de acerto
  deathTint?: number[]; // cor da fumaça quando o inimigo morre
}

export interface SkinDef {
  id: string;
  hero: string;
  name: string;
  desc: string;
  rarity: Rarity;
  price: number; // sementes (0 = grátis)
  tex: string;
  fx: SkinFx;
}

export const RARITY_COLOR: Record<Rarity, number> = {
  Clássica: 0x3a4a44,
  Rara: 0x38c9f2,
  Épica: 0x9d4edd,
  Lendária: 0xffa020,
};

export const SKINS: SkinDef[] = [
  { id: 'saci', hero: 'saci', name: 'Clássico', desc: 'O Saci de sempre', rarity: 'Clássica', price: 0, tex: 'saci', fx: {} },
  {
    id: 'saci_junino', hero: 'saci', name: 'Saci Junino', desc: 'Arraiá na mata: solta confete a cada pulo',
    rarity: 'Rara', price: 90, tex: 'skin_saci_junino',
    fx: { trailKey: 'confetti', trailTint: [0xff4d5e, 0xffd23f, 0x38c9f2, 0x4be06a], hitTint: [0xffd23f, 0xff4d5e], deathTint: [0xff4d5e, 0xffd23f, 0x38c9f2] },
  },
  {
    id: 'saci_noturno', hero: 'saci', name: 'Saci da Noite', desc: 'Gorro estrelado e vaga-lumes no rastro',
    rarity: 'Épica', price: 150, tex: 'skin_saci_noturno',
    fx: { trailKey: 'spark', trailTint: [0xd4ff4a, 0x9df7ff], aura: 0x6a7dff, hitTint: [0x9df7ff], deathTint: [0x3a3a9a, 0x6a7dff] },
  },
  {
    id: 'saci_dourado', hero: 'saci', name: 'Saci Dourado', desc: 'Brilha em ouro; inimigos viram moedinhas de luz',
    rarity: 'Lendária', price: 220, tex: 'skin_saci_dourado',
    fx: { trailKey: 'spark', trailTint: [0xffd23f, 0xfff2a8], aura: 0xffc933, hitTint: [0xffe066], deathTint: [0xffd23f, 0xffb000] },
  },
  { id: 'curupira', hero: 'curupira', name: 'Clássico', desc: 'O guardião de sempre', rarity: 'Clássica', price: 0, tex: 'curupira', fx: {} },
  {
    id: 'curupira_outono', hero: 'curupira', name: 'Curupira do Outono', desc: 'Saia de folhas secas que caem pelo caminho',
    rarity: 'Rara', price: 90, tex: 'skin_curupira_outono',
    fx: { trailKey: 'leaf', trailTint: [0xff9a3a, 0xffd23f, 0xd9480f], hitTint: [0xffb347], deathTint: [0xd9480f, 0xffb347] },
  },
  {
    id: 'curupira_azul', hero: 'curupira', name: 'Chama Azul', desc: 'Cabelo de fogo azul e faíscas geladas',
    rarity: 'Épica', price: 150, tex: 'skin_curupira_azul',
    fx: { trailKey: 'spark', trailTint: [0x7fd8ff, 0x2b7bff], aura: 0x3fa9ff, hitTint: [0x9fe4ff], deathTint: [0x2b7bff, 0x7fd8ff] },
  },
  {
    id: 'curupira_sombrio', hero: 'curupira', name: 'Curupira Sombrio', desc: 'Fogo roxo e olhos que brilham no escuro',
    rarity: 'Lendária', price: 220, tex: 'skin_curupira_sombrio',
    fx: { trailKey: 'puff', trailTint: [0x7b2cbf, 0xc77dff], aura: 0xb44dff, hitTint: [0xe0aaff], deathTint: [0x3c096c, 0x9d4edd] },
  },
];

export function skinsOf(hero: string) {
  return SKINS.filter((s) => s.hero === hero);
}

export function skinById(id: string | undefined, hero: string): SkinDef {
  // lenda sem skins cadastradas: visual padrão (a textura tem o mesmo nome da lenda)
  const classic: SkinDef = { id: hero, hero, name: 'Clássico', desc: '', rarity: 'Clássica', price: 0, tex: hero, fx: {} };
  return SKINS.find((s) => s.id === id && s.hero === hero) ?? skinsOf(hero)[0] ?? classic;
}
