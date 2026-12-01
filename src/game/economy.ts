import type * as Phaser from 'phaser';
import { client, isLoggedIn } from './auth';
import { claimLogin, claimMission, type DailyState, type RunResult } from './daily';
import { claim as claimPassLocal, type PassState } from './pass';
import { PAYMENTS_MODE } from './payments';
import {
  addSkin, applyEconomy, collectIdle, getSave, setTreeLevel, spendGold, spendSeeds, treeLevel, unlockHero, type SaveData,
} from './save';
import { buyWithSeeds, deliver, type Product } from './store';

/**
 * Economia do jogo: tudo que dá ou gasta moeda, diamante, skin, lenda ou passe passa por aqui.
 * - Com conta: o servidor confere a regra, cobra e devolve o estado novo (supabase/economia.sql).
 *   O navegador nunca decide quanto o jogador tem.
 * - Convidado: tudo local neste aparelho (sem loja, passe, diário nem ranking).
 */

/** Estado que o servidor devolve (mesmo formato do save). */
export interface ServerEconomy {
  gold: number;
  seeds: number;
  heroes: string[];
  skins: string[];
  purchases: string[];
  tree: Record<string, number>;
  lastIdle: number;
  wins: number;
  pass: PassState;
  daily: DailyState;
  stats: NonNullable<SaveData['stats']>;
  imported: boolean;
  serverNow: number;
  gained?: number;
  run?: { gold: number; passXp: number; score: number; best: boolean; win: boolean; unlocked: string[] };
}

export type EconResult<T = ServerEconomy> = { ok: true; data: T } | { ok: false; error: string };

const MESSAGES: Record<string, string> = {
  sem_ouro: 'Moedas insuficientes.',
  sem_diamante: 'Diamantes insuficientes.',
  ja_tem: 'Você já tem isso.',
  ja_pego: 'Já foi pego.',
  nivel_baixo: 'Ainda não chegou nesse nível.',
  sem_passe: 'Precisa do Passe da Mata.',
  nao_pronta: 'Missão ainda não concluída.',
  maximo: 'Já está no máximo.',
  lenda_bloqueada: 'Essa lenda ainda está bloqueada.',
  partida_invalida: 'Partida não encontrada.',
  limite_anuncios: 'Limite de anúncios de hoje atingido.',
  pagamento_real: 'Compra simulada desligada.',
  login: 'Entre na sua conta de novo.',
};

function errorText(msg: string) {
  for (const k of Object.keys(MESSAGES)) if (msg.includes(k)) return MESSAGES[k];
  if (/fetch|network|Failed/i.test(msg)) return 'Sem conexão. Tente de novo.';
  return 'Não deu certo agora. Tente de novo.';
}

/** Hoje a conta está jogando com a economia do servidor? */
export function online() {
  return isLoggedIn() && !!client();
}

let lastRefresh = 0;

async function call<T = ServerEconomy>(fn: string, args?: Record<string, unknown>): Promise<EconResult<T>> {
  const sb = client();
  if (!sb) return { ok: false, error: MESSAGES.login };
  try {
    const { data, error } = await sb.rpc(fn, args);
    if (error) return { ok: false, error: errorText(error.message) };
    if (data && typeof data === 'object' && 'gold' in (data as object)) {
      applyEconomy(data as ServerEconomy);
      lastRefresh = Date.now();
    }
    return { ok: true, data: data as T };
  } catch (e) {
    return { ok: false, error: errorText(String(e)) };
  }
}

/** Busca o estado do servidor (vira o dia das missões e do login seguido). */
export async function refreshEconomy() {
  if (!online()) return false;
  return (await call('get_economy')).ok;
}

/** Nas telas da economia: se o estado está velho, busca de novo e redesenha a tela. */
export function refreshIfStale(scene: Phaser.Scene, maxAgeMs = 30_000) {
  if (!online() || Date.now() - lastRefresh < maxAgeMs) return;
  void refreshEconomy().then((ok) => { if (ok && scene.scene.isActive()) scene.scene.restart(); });
}

/** Depois de entrar: carrega a carteira e, na primeira vez, traz o progresso antigo (com limites no servidor). */
export async function initEconomy(previous: SaveData | null) {
  if (!online()) return;
  const r = await call('get_economy');
  if (!r.ok || r.data.imported || !previous) return;
  await call('import_progress', {
    p: {
      gold: previous.gold, tree: previous.tree, heroes: previous.heroes, skins: previous.skins,
      wins: previous.wins, stats: previous.stats,
    },
  });
}

// ------------------------------------------------------------ ações

const local = <T = undefined>(ok: boolean, data?: T): EconResult<T> =>
  ok ? { ok: true, data: data as T } : { ok: false, error: 'Não deu certo.' };

export async function buyTreeUpgrade(id: string, cost: number, max: number): Promise<EconResult<unknown>> {
  if (online()) return call('tree_upgrade', { p_id: id });
  const lv = treeLevel(id);
  if (lv >= max || !spendGold(cost)) return local(false);
  setTreeLevel(id, lv + 1);
  return local(true);
}

/** Coleta a produção da Árvore-Mãe. Devolve quanto ganhou. */
export async function collectTree(ratePerMin: number): Promise<number> {
  if (online()) {
    const r = await call('collect_idle');
    return r.ok ? r.data.gained ?? 0 : 0;
  }
  return collectIdle(ratePerMin);
}

export async function unlockHeroWithGold(id: string, cost: number): Promise<EconResult<unknown>> {
  if (online()) return call('unlock_hero', { p_id: id });
  if (!spendGold(cost)) return local(false);
  unlockHero(id);
  return local(true);
}

export async function buySkin(id: string, currency: 'gold' | 'diamond', price: number): Promise<EconResult<unknown>> {
  if (online()) return call('buy_skin', { p_id: id });
  const paid = currency === 'gold' ? spendGold(price) : spendSeeds(price);
  if (!paid) return local(false);
  addSkin(id);
  return local(true);
}

/** Troca com diamantes (moedas, lenda). */
export async function tradeDiamonds(p: Product): Promise<EconResult<unknown>> {
  if (online()) return call('buy_with_diamonds', { p_product: p.id });
  return local(buyWithSeeds(p));
}

/** Entrega um produto pago em reais. Hoje: checkout simulado (o servidor só aceita em modo de teste). */
export async function deliverPurchase(p: Product): Promise<EconResult<unknown>> {
  if (online()) {
    if (PAYMENTS_MODE !== 'test') return { ok: false, error: 'A entrega vem do servidor depois do pagamento.' };
    return call('test_purchase', { p_product: p.id });
  }
  deliver(p);
  return local(true);
}

export async function claimPassReward(track: 'free' | 'prem', tier: number): Promise<EconResult<unknown>> {
  if (online()) return call('claim_pass', { p_track: track, p_tier: tier });
  return local(claimPassLocal(track, tier));
}

export async function claimLoginReward(): Promise<EconResult<unknown>> {
  if (online()) return call('claim_login');
  return local(!!claimLogin());
}

export async function claimMissionReward(i: number): Promise<EconResult<unknown>> {
  if (online()) return call('claim_mission', { p_index: i });
  return local(claimMission(i));
}

// ------------------------------------------------------------ partidas

/** Começo da partida: o servidor anota a hora e devolve o ticket. */
export async function startRun(hero: string, challenge: boolean): Promise<string | null> {
  if (!online()) return null;
  const r = await call<string>('start_run', { p_hero: hero, p_challenge: challenge });
  return r.ok ? r.data : null;
}

/** Fim da partida: o servidor confere os números e credita ouro, XP do passe, missões e ranking. */
export async function finishRun(runId: string, r: RunResult, win: boolean) {
  const res = await call('finish_run', {
    p_run: runId, p_seconds: Math.floor(r.seconds), p_kills: r.kills, p_level: r.level, p_elites: r.elites, p_gold: r.gold, p_win: win,
  });
  return res.ok ? res.data : null;
}

/** Anúncio "dobrar ouro" (uma vez por partida). */
export async function doubleRunGold(runId: string) {
  const res = await call('ad_double_gold', { p_run: runId });
  return res.ok ? res.data.gold : null;
}

/** Total de moedas agora (para os textos da tela). */
export function goldNow() {
  return getSave().gold;
}
