import { addGold, addSeeds, getSave, hasPurchase, recordPurchase, spendSeeds, unlockHero } from './save';

/**
 * Catálogo da loja.
 * - Produtos de dinheiro real (BRL) passam pelo checkout (Pix / cartão).
 * - Produtos de Diamante são trocas dentro do jogo. Diamante só se ganha comprando.
 * Regras: preço sempre visível em reais, conteúdo sempre definido (sem caixa
 * de loot aleatória, por causa do ECA Digital) e nada obrigatório para avançar.
 */

export type Currency = 'brl' | 'seeds';

export interface Product {
  id: string;
  icon: string;
  name: string;
  desc: string;
  currency: Currency;
  price: number; // em reais (brl) ou em diamantes
  oneTime?: boolean;
  badge?: string;
  grant: () => void;
}

export const SEED = '💎'; // diamante (moeda premium, só vem de compra)

export const STARTER: Product = {
  id: 'starter', icon: '🎁', name: 'Pacote Inicial', currency: 'brl', price: 4.9, oneTime: true, badge: 'COMPRA ÚNICA',
  desc: 'Boitatá desbloqueada + 100 diamantes + 500 moedas',
  grant: () => { unlockHero('boitata'); addSeeds(100); addGold(500); },
};

export const SEED_PACKS: Product[] = [
  { id: 'seeds100', icon: SEED, name: '100 diamantes', desc: 'Para começar', currency: 'brl', price: 4.9, grant: () => addSeeds(100) },
  { id: 'seeds220', icon: SEED, name: '220 diamantes', desc: '+10% de bônus', currency: 'brl', price: 9.9, grant: () => addSeeds(220) },
  { id: 'seeds600', icon: SEED, name: '600 diamantes', desc: '+20% de bônus', currency: 'brl', price: 24.9, badge: 'POPULAR', grant: () => addSeeds(600) },
  { id: 'seeds1300', icon: SEED, name: '1300 diamantes', desc: '+30% de bônus', currency: 'brl', price: 49.9, badge: 'MELHOR VALOR', grant: () => addSeeds(1300) },
];

export const GOLD_TRADES: Product[] = [
  { id: 'gold300', icon: '🪙', name: '300 moedas', desc: 'Troca rápida', currency: 'seeds', price: 30, grant: () => addGold(300) },
  { id: 'gold1100', icon: '🪙', name: '1.100 moedas', desc: '+10% de bônus', currency: 'seeds', price: 100, grant: () => addGold(1100) },
  { id: 'gold3000', icon: '🪙', name: '3.000 moedas', desc: '+20% de bônus', currency: 'seeds', price: 250, grant: () => addGold(3000) },
];

export const NOADS: Product = {
  id: 'noads', icon: '🚫', name: 'Sem anúncios', desc: 'Sem intervalos; opcionais continuam',
  currency: 'brl', price: 9.9, oneTime: true, grant: () => undefined,
};

export const LEGENDS: Product[] = [
  {
    id: 'hero_boitata', icon: '🔥', name: 'Boitatá', desc: 'A cobra de fogo', currency: 'seeds', price: 120, oneTime: true,
    grant: () => unlockHero('boitata'),
  },
];

export function brl(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function priceLabel(p: Product) {
  return p.currency === 'brl' ? brl(p.price) : `${SEED} ${p.price}`;
}

/** Já comprado (compra única) ou já possui o que o produto dá. */
export function owned(p: Product) {
  if (p.id === 'hero_boitata') return getSave().heroes.includes('boitata');
  return !!p.oneTime && hasPurchase(p.id);
}

/** Troca com diamantes: acontece na hora, sem checkout. */
export function buyWithSeeds(p: Product) {
  if (p.currency !== 'seeds' || owned(p) || !spendSeeds(p.price)) return false;
  p.grant();
  if (p.oneTime) recordPurchase(p.id);
  return true;
}

/** Entrega um produto pago em reais (chamado só depois do pagamento aprovado). */
export function deliver(p: Product) {
  p.grant();
  if (p.oneTime) recordPurchase(p.id);
}
