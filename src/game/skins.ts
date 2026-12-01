/**
 * Skins: só visual (nunca muda poder).
 * - Moeda (🪙): troca de cores simples, dá para conseguir jogando.
 * - Diamante (💎): visual caprichado com efeitos (rastro, aura, cores). Diamante só vem de compra.
 * - Passe (🎫): exclusivas do Passe da Mata pago.
 */

export type Rarity = 'Clássica' | 'Comum' | 'Rara' | 'Épica' | 'Lendária';
export type SkinCurrency = 'free' | 'gold' | 'diamond' | 'pass';

export interface SkinFx {
  trailKey?: string; // textura das partículas do rastro
  trailTint?: number[];
  aura?: number; // cor da aura pulsante
  hitTint?: number[]; // cor das faíscas de acerto
  deathTint?: number[]; // cor da fumaça quando o inimigo morre
  segTint?: number; // cor do corpo da Boitatá
}

export interface SkinDef {
  id: string;
  hero: string;
  name: string;
  desc: string;
  rarity: Rarity;
  currency: SkinCurrency;
  price: number;
  tex: string;
  fx: SkinFx;
}

export const RARITY_COLOR: Record<Rarity, number> = {
  Clássica: 0x3a4a44,
  Comum: 0x6f8f7d,
  Rara: 0x38c9f2,
  Épica: 0x9d4edd,
  Lendária: 0xffa020,
};

const classic = (hero: string): SkinDef => ({
  id: hero, hero, name: 'Clássico', desc: 'O visual de sempre', rarity: 'Clássica', currency: 'free', price: 0, tex: hero, fx: {},
});

export const SKINS: SkinDef[] = [
  // ---------------- Saci
  classic('saci'),
  { id: 'saci_azul', hero: 'saci', name: 'Gorro Azul', desc: 'O gorro em outra cor', rarity: 'Comum', currency: 'gold', price: 600, tex: 'skin_saci_azul', fx: {} },
  { id: 'saci_mateiro', hero: 'saci', name: 'Saci Mateiro', desc: 'Gorro e bermuda verdes', rarity: 'Comum', currency: 'gold', price: 900, tex: 'skin_saci_mateiro', fx: {} },
  {
    id: 'saci_junino', hero: 'saci', name: 'Saci Junino', desc: 'Arraiá na mata: solta confete a cada pulo',
    rarity: 'Rara', currency: 'diamond', price: 90, tex: 'skin_saci_junino',
    fx: { trailKey: 'confetti', trailTint: [0xff4d5e, 0xffd23f, 0x38c9f2, 0x4be06a], hitTint: [0xffd23f, 0xff4d5e], deathTint: [0xff4d5e, 0xffd23f, 0x38c9f2] },
  },
  {
    id: 'saci_noturno', hero: 'saci', name: 'Saci da Noite', desc: 'Gorro estrelado e vaga-lumes no rastro',
    rarity: 'Épica', currency: 'diamond', price: 150, tex: 'skin_saci_noturno',
    fx: { trailKey: 'spark', trailTint: [0xd4ff4a, 0x9df7ff], aura: 0x6a7dff, hitTint: [0x9df7ff], deathTint: [0x3a3a9a, 0x6a7dff] },
  },
  {
    id: 'saci_dourado', hero: 'saci', name: 'Saci Dourado', desc: 'Brilha em ouro; inimigos viram luz dourada',
    rarity: 'Lendária', currency: 'diamond', price: 220, tex: 'skin_saci_dourado',
    fx: { trailKey: 'spark', trailTint: [0xffd23f, 0xfff2a8], aura: 0xffc933, hitTint: [0xffe066], deathTint: [0xffd23f, 0xffb000] },
  },
  // ---------------- Curupira
  classic('curupira'),
  { id: 'curupira_dourado', hero: 'curupira', name: 'Cabelo Dourado', desc: 'Fogo amarelo no cabelo', rarity: 'Comum', currency: 'gold', price: 600, tex: 'skin_curupira_dourado', fx: {} },
  { id: 'curupira_bananeira', hero: 'curupira', name: 'Saia de Bananeira', desc: 'Folhas amarelas na saia', rarity: 'Comum', currency: 'gold', price: 900, tex: 'skin_curupira_bananeira', fx: {} },
  {
    id: 'curupira_outono', hero: 'curupira', name: 'Curupira do Outono', desc: 'Folhas secas caem pelo caminho',
    rarity: 'Rara', currency: 'diamond', price: 90, tex: 'skin_curupira_outono',
    fx: { trailKey: 'leaf', trailTint: [0xff9a3a, 0xffd23f, 0xd9480f], hitTint: [0xffb347], deathTint: [0xd9480f, 0xffb347] },
  },
  {
    id: 'curupira_azul', hero: 'curupira', name: 'Chama Azul', desc: 'Cabelo de fogo azul e faíscas geladas',
    rarity: 'Épica', currency: 'diamond', price: 150, tex: 'skin_curupira_azul',
    fx: { trailKey: 'spark', trailTint: [0x7fd8ff, 0x2b7bff], aura: 0x3fa9ff, hitTint: [0x9fe4ff], deathTint: [0x2b7bff, 0x7fd8ff] },
  },
  {
    id: 'curupira_sombrio', hero: 'curupira', name: 'Curupira Sombrio', desc: 'Fogo roxo e olhos que brilham no escuro',
    rarity: 'Lendária', currency: 'diamond', price: 220, tex: 'skin_curupira_sombrio',
    fx: { trailKey: 'puff', trailTint: [0x7b2cbf, 0xc77dff], aura: 0xb44dff, hitTint: [0xe0aaff], deathTint: [0x3c096c, 0x9d4edd] },
  },
  // ---------------- Iara
  classic('iara'),
  { id: 'iara_coral', hero: 'iara', name: 'Cauda Coral', desc: 'Cauda rosa e flor amarela', rarity: 'Comum', currency: 'gold', price: 800, tex: 'skin_iara_coral', fx: {} },
  { id: 'iara_sol', hero: 'iara', name: 'Iara Pôr do Sol', desc: 'Cauda laranja e cabelo ruivo', rarity: 'Comum', currency: 'gold', price: 900, tex: 'skin_iara_sol', fx: {} },
  {
    id: 'iara_funda', hero: 'iara', name: 'Iara das Profundezas', desc: 'Pintas que brilham e bolhas no rastro',
    rarity: 'Épica', currency: 'diamond', price: 150, tex: 'skin_iara_funda',
    fx: { trailKey: 'bubble', trailTint: [0xffffff, 0x7ff7ff], aura: 0x3fd6ff, hitTint: [0x7ff7ff], deathTint: [0x1a3a8a, 0x3fd6ff] },
  },
  {
    id: 'iara_rainha', hero: 'iara', name: 'Rainha do Rio', desc: 'Cauda de ouro, coroa e brilho dourado',
    rarity: 'Lendária', currency: 'diamond', price: 220, tex: 'skin_iara_rainha',
    fx: { trailKey: 'spark', trailTint: [0xffd23f, 0x4fe3cf], aura: 0xffc933, hitTint: [0xffe066], deathTint: [0xffd23f, 0x4fe3cf] },
  },
  {
    id: 'iara_lua', hero: 'iara', name: 'Iara Lua de Prata', desc: 'Exclusiva do Passe da Mata: brilho de lua cheia',
    rarity: 'Lendária', currency: 'pass', price: 0, tex: 'skin_iara_lua',
    fx: { trailKey: 'spark', trailTint: [0xffffff, 0xcfe0ff], aura: 0xcfe0ff, hitTint: [0xe0ecff], deathTint: [0x8a96b0, 0xcfe0ff] },
  },
  // ---------------- Boitatá
  classic('boitata'),
  {
    id: 'boitata_verde', hero: 'boitata', name: 'Fogo Verde', desc: 'Chamas verdes', rarity: 'Comum', currency: 'gold', price: 1000,
    tex: 'skin_boitata_verde', fx: { segTint: 0x9dff6a },
  },
  {
    id: 'boitata_roxo', hero: 'boitata', name: 'Fogo Roxo', desc: 'Chamas roxas', rarity: 'Comum', currency: 'gold', price: 1000,
    tex: 'skin_boitata_roxo', fx: { segTint: 0xc77dff },
  },
  {
    id: 'boitata_brasa', hero: 'boitata', name: 'Boitatá Brasa', desc: 'Brasa viva que solta cinzas por onde passa',
    rarity: 'Épica', currency: 'diamond', price: 150, tex: 'skin_boitata_brasa',
    fx: { segTint: 0xff4a2a, trailKey: 'puff', trailTint: [0x6a5a5a, 0x3a3030], aura: 0xff4a2a, hitTint: [0xffb347], deathTint: [0x3a3030, 0xff6b3a] },
  },
  {
    id: 'boitata_arco', hero: 'boitata', name: 'Boitatá Arco-Íris', desc: 'Fogo de todas as cores',
    rarity: 'Lendária', currency: 'diamond', price: 220, tex: 'skin_boitata_arco',
    fx: { segTint: 0xffc8f5, trailKey: 'confetti', trailTint: [0xff4d5e, 0xffb347, 0xffe066, 0x4be06a, 0x38c9f2, 0x9d4edd], aura: 0xff7cf2, hitTint: [0xffe066, 0x38c9f2], deathTint: [0xff7cf2, 0x7cf7ff] },
  },
  {
    id: 'boitata_azul', hero: 'boitata', name: 'Boitatá Fogo Azul', desc: 'Exclusiva do Passe da Mata: fogo azul que congela',
    rarity: 'Lendária', currency: 'pass', price: 0, tex: 'skin_boitata_azul',
    fx: { segTint: 0x66aaff, trailKey: 'spark', trailTint: [0x9fdcff, 0x3a8aff], aura: 0x3a8aff, hitTint: [0x9fdcff], deathTint: [0x1e6bff, 0x9fdcff] },
  },
];

export function skinsOf(hero: string) {
  return SKINS.filter((s) => s.hero === hero);
}

export function skinById(id: string | undefined, hero: string): SkinDef {
  return SKINS.find((s) => s.id === id && s.hero === hero) ?? skinsOf(hero)[0] ?? classic(hero);
}

export const CURRENCY_ICON: Record<SkinCurrency, string> = { free: '', gold: '🪙', diamond: '💎', pass: '🎫' };

/**
 * Preço das skins de moeda: a 1ª sai com ~30 min de jogo e cada nova fica 1,8× mais cara
 * (500, 900, 1.600, 2.900, 5.250, 9.450...).
 */
export function goldSkinPrice(ownedGoldSkins: number) {
  return Math.round((500 * Math.pow(1.8, ownedGoldSkins)) / 50) * 50;
}

export function ownedGoldSkins(owned: string[]) {
  return SKINS.filter((s) => s.currency === 'gold' && owned.includes(s.id)).length;
}
