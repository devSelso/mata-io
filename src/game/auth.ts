import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { getSave, replaceSave, saveNow, setPersistHook, type SaveData } from './save';

/**
 * Contas e save na nuvem (Supabase).
 * - Sem as chaves no .env (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) o jogo roda como convidado, só local.
 * - Com as chaves: entrar com Google ou com link por e-mail; o save vai para a nuvem e
 *   o ranking do desafio diário fica global.
 * Tabelas e regras de segurança: supabase/schema.sql
 */

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const AUTH_ENABLED = !!(URL && KEY);
const sb: SupabaseClient | null = AUTH_ENABLED ? createClient(URL!, KEY!) : null;

let session: Session | null = null;
let pushTimer: number | null = null;

export function isLoggedIn() {
  return !!session;
}

export function displayName() {
  const s = getSave();
  if (session) {
    const meta = session.user.user_metadata as { full_name?: string; name?: string };
    return s.name || meta.full_name || meta.name || session.user.email?.split('@')[0] || 'Jogador';
  }
  return 'Convidado';
}

/** Já escolheu como jogar (conta ou convidado) neste aparelho? */
export function hasChosen() {
  return localStorage.getItem('ldm_auth_choice') !== null;
}

export function chooseGuest() {
  localStorage.setItem('ldm_auth_choice', 'guest');
}

/** Chamado na abertura do jogo: recupera a sessão e sincroniza o save. */
export async function initAuth() {
  if (!sb) return;
  const { data } = await sb.auth.getSession();
  session = data.session;
  sb.auth.onAuthStateChange((_e, s) => {
    const was = !!session;
    session = s;
    if (s && !was) void syncSave();
  });
  if (session) await syncSave();
  setPersistHook(() => schedulePush());
}

export async function signInGoogle() {
  if (!sb) return false;
  localStorage.setItem('ldm_auth_choice', 'account');
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } });
  return !error;
}

/** Envia um link de acesso para o e-mail (sem senha). */
export async function signInEmail(email: string) {
  if (!sb) return 'Login ainda não configurado.';
  localStorage.setItem('ldm_auth_choice', 'account');
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } });
  return error ? 'Não deu para enviar. Confira o e-mail.' : null;
}

export async function signOut() {
  if (!sb) return;
  await sb.auth.signOut();
  session = null;
  localStorage.removeItem('ldm_auth_choice');
}

// ------------------------------------------------------------ save na nuvem

/** Junta o save local com o da nuvem: fica o mais recente. */
async function syncSave() {
  if (!sb || !session) return;
  const { data, error } = await sb.from('saves').select('data, updated_at').eq('user_id', session.user.id).maybeSingle();
  if (error) return;
  const local = getSave();
  const cloud = data?.data as SaveData | undefined;
  if (cloud && (cloud.updatedAt ?? 0) > (local.updatedAt ?? 0)) {
    replaceSave(cloud);
  } else {
    await pushNow();
  }
}

function schedulePush() {
  if (!session) return;
  if (pushTimer !== null) clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => { pushTimer = null; void pushNow(); }, 3000);
}

async function pushNow() {
  if (!sb || !session) return;
  await sb.from('saves').upsert({ user_id: session.user.id, data: getSave(), updated_at: new Date().toISOString() });
}

export function setPlayerName(name: string) {
  getSave().name = name.slice(0, 20);
  saveNow();
}

// ------------------------------------------------------------ ranking do desafio diário

export interface ScoreRow { name: string; score: number; hero: string }

export async function submitChallengeScore(day: string, score: number, hero: string) {
  if (!sb || !session) return;
  const { data } = await sb.from('challenge_scores').select('score').eq('day', day).eq('user_id', session.user.id).maybeSingle();
  if (data && data.score >= score) return;
  await sb.from('challenge_scores').upsert({ day, user_id: session.user.id, score, hero, name: displayName() });
}

export async function topScores(day: string, limit = 10): Promise<ScoreRow[] | null> {
  if (!sb) return null;
  const { data, error } = await sb.from('challenge_scores').select('name, score, hero').eq('day', day).order('score', { ascending: false }).limit(limit);
  return error ? null : (data as ScoreRow[]);
}
