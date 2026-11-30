import type { Product } from './store';

/**
 * Pagamentos com dinheiro real.
 *
 * HOJE: modo de teste. Nenhum valor é cobrado; o checkout só simula a aprovação.
 *
 * PRODUÇÃO (próximo passo), sem mudar a loja:
 *  1. O jogo chama uma Edge Function do Supabase com o id do produto e do jogador.
 *  2. A função cria o pagamento no Mercado Pago (Pix com QR Code, ou cartão) e devolve o link/QR.
 *  3. O Mercado Pago avisa a função por webhook quando o pagamento for aprovado.
 *  4. Só então o servidor entrega o item no save do jogador (nunca o navegador sozinho, para evitar fraude).
 */

export type PayMethod = 'pix' | 'card';

export const PAYMENTS_MODE: 'test' | 'live' = 'test';

export async function checkout(_product: Product, _method: PayMethod): Promise<boolean> {
  if (PAYMENTS_MODE === 'test') {
    await new Promise((r) => setTimeout(r, 900));
    return true;
  }
  throw new Error('Pagamento real ainda não configurado (precisa do backend Supabase + Mercado Pago).');
}
