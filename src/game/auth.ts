import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { initEconomy } from './economy';
import { getSave, replaceSave, resetLocalSave, setPersistHook, type SaveData } from './save';

/**
 * Contas (e-mail e senha), perfil, amigos e rankings no Supabase.
 * Sem as chaves no .env (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) tudo roda como convidado, local.
 * Banco e regras de segurança: supabase/schema.sql
 */

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const AUTH_ENABLED = !!(URL && KEY);
// veio pelo link "criar senha nova" do e-mail? (ler antes do Supabase limpar o endereço)
let recovering = /type=recovery/.test(location.hash);
const sb: SupabaseClient | null = AUTH_ENABLED ? createClient(URL!, KEY!) : null;

/** Cliente do Supabase (economia e outras chamadas ao servidor). */
export function client() {
  return sb;
}

export interface Profile {
  id: string;
  username: string;
  avatar: string;
  play_seconds: number;
  stats: Stats;
  skins: string[];
}

export interface Stats { runs: number; wins: number; kills: number; bestTime: number; bestScore: number }

let session: Session | null = null;
let myProfile: Profile | null = null;
let pushTimer: number | null = null;

export const USERNAME_RULE = /^[a-zA-Z0-9_]{3,16}$/;
export const PASSWORD_MIN = 8;

/** Entrou pelo link de "esqueci minha senha": precisa criar a senha nova. */
export function inPasswordRecovery() {
  return recovering && !!session;
}

/** Troca a senha da conta logada (usado no link de recuperação). */
export async function updatePassword(password: string) {
  if (!sb) return 'Contas ainda não configuradas.';
  const { error } = await sb.auth.updateUser({ password });
  if (error) return ptError(error.message);
  recovering = false;
  return null;
}

export function isLoggedIn() {
  return !!session;
}

export function profile() {
  return myProfile;
}

export function displayName() {
  return myProfile?.username ?? (session ? 'Jogador' : 'Convidado');
}

/** Já escolheu como jogar (conta ou convidado) neste aparelho? */
export function hasChosen() {
  return localStorage.getItem('ldm_auth_choice') !== null;
}

export function chooseGuest() {
  localStorage.setItem('ldm_auth_choice', 'guest');
}

/** Abertura do jogo: recupera a sessão, carrega o perfil e sincroniza o save. */
export async function initAuth() {
  if (!sb) return;
  const { data } = await sb.auth.getSession();
  session = data.session;
  sb.auth.onAuthStateChange((ev, s) => {
    session = s;
    if (ev === 'PASSWORD_RECOVERY') recovering = true;
  });
  if (session) await afterLogin();
  setPersistHook(() => schedulePush());
}

/** Liga os erros do Sentry à conta (só o id aleatório). */
function tagMonitor(id: string | null) {
  if (import.meta.env.VITE_SENTRY_DSN) void import('../monitor').then((m) => m.setMonitorUser(id)).catch(() => undefined);
}

async function afterLogin() {
  tagMonitor(session?.user.id ?? null);
  localStorage.setItem('ldm_auth_choice', 'account');
  await loadMyProfile();
  const local = getSave();
  const guest = local.ownerId ? null : { ...local }; // progresso jogado como convidado neste aparelho
  const cloud = await syncSave();
  // moedas, lendas, skins e passe vêm do servidor; na 1ª vez traz o progresso antigo (com limites)
  await initEconomy(cloud ?? guest);
}

// ------------------------------------------------------------ entrar / cadastro

/** Mensagens de erro do Supabase em português. */
function ptError(msg: string) {
  if (/invalid login/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(msg)) return 'Confirme seu e-mail pelo link que enviamos.';
  if (/already registered|already exists/i.test(msg)) return 'Este e-mail já tem conta. Tente entrar.';
  if (/captcha/i.test(msg)) return 'Confirme que você não é um robô e tente de novo.';
  if (/same.*password|different from the old/i.test(msg)) return 'A senha nova precisa ser diferente da antiga.';
  if (/pwned|leaked|compromised|weak/i.test(msg)) return 'Essa senha apareceu em vazamentos. Escolha outra.';
  if (/password/i.test(msg)) return `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`;
  if (/rate|too many/i.test(msg)) return 'Muitas tentativas. Espere um pouco.';
  return 'Não deu certo agora. Tente de novo.';
}

export async function usernameAvailable(username: string) {
  if (!sb) return false;
  const { data, error } = await sb.rpc('username_available', { p_username: username });
  return !error && data === true;
}

/** Cria a conta. Devolve null se deu certo, ou a mensagem de erro. needsConfirm = precisa confirmar o e-mail. */
export async function signUp(email: string, password: string, username: string, captchaToken?: string): Promise<{ error: string | null; needsConfirm: boolean }> {
  if (!sb) return { error: 'Contas ainda não configuradas.', needsConfirm: false };
  if (!USERNAME_RULE.test(username)) return { error: 'Apelido: 3 a 16 letras, números ou _.', needsConfirm: false };
  if (!(await usernameAvailable(username))) return { error: 'Esse apelido já existe. Escolha outro.', needsConfirm: false };
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: location.origin, captchaToken } });
  if (error) return { error: ptError(error.message), needsConfirm: false };
  session = data.session;
  if (session) await afterLogin();
  return { error: null, needsConfirm: !data.session };
}

export async function signIn(email: string, password: string, captchaToken?: string) {
  if (!sb) return 'Contas ainda não configuradas.';
  const { data, error } = await sb.auth.signInWithPassword({ email, password, options: { captchaToken } });
  if (error) return ptError(error.message);
  session = data.session;
  await afterLogin();
  return null;
}

export async function resetPassword(email: string, captchaToken?: string) {
  if (!sb) return 'Contas ainda não configuradas.';
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin, captchaToken });
  return error ? ptError(error.message) : null;
}

export async function signOut() {
  if (!sb) return;
  if (pushTimer !== null) { clearTimeout(pushTimer); pushTimer = null; await pushNow(); } // manda o que faltava antes de sair
  await sb.auth.signOut();
  resetLocalSave();
  session = null;
  myProfile = null;
  tagMonitor(null);
  localStorage.removeItem('ldm_auth_choice');
}

// ------------------------------------------------------------ perfil

async function loadMyProfile() {
  if (!sb || !session) return;
  const { data } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
  myProfile = (data as Profile) ?? null;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  if (!sb) return null;
  const { data } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle();
  return (data as Profile) ?? null;
}

export async function setAvatar(hero: string) {
  if (!sb || !myProfile) return;
  myProfile.avatar = hero;
  await sb.from('profiles').update({ avatar: hero, updated_at: new Date().toISOString() }).eq('id', myProfile.id);
}

// ------------------------------------------------------------ save e estatísticas na nuvem

/** Preferências do save (lenda escolhida, skins equipadas). Devolve o save que estava na nuvem, se havia. */
async function syncSave(): Promise<SaveData | null> {
  if (!sb || !session) return null;
  const { data, error } = await sb.from('saves').select('data').eq('user_id', session.user.id).maybeSingle();
  if (error) return null;
  const local = getSave();
  const cloud = data?.data as SaveData | undefined;
  const me = session.user.id;
  if (cloud && local.ownerId !== me) {
    // o save do aparelho é de convidado ou de outra conta: o da conta sempre vence
    replaceSave({ ...cloud, ownerId: me });
  } else if (cloud && (cloud.updatedAt ?? 0) > (local.updatedAt ?? 0)) {
    replaceSave({ ...cloud, ownerId: me });
  } else {
    // conta nova (sem save na nuvem) ou aparelho mais atual: o progresso local vai para a conta
    local.ownerId = me;
    await pushNow();
  }
  return cloud ?? null;
}

function schedulePush() {
  if (!session) return;
  if (pushTimer !== null) clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => { pushTimer = null; void pushNow(); }, 3000);
}

/** Manda só as preferências: moedas, skins, passe e estatísticas quem grava é o servidor (economia.sql). */
async function pushNow() {
  if (!sb || !session) return;
  const s = getSave();
  const prefs = { hero: s.hero, equipped: s.equipped, lastAd: s.lastAd, name: s.name, ownerId: s.ownerId, updatedAt: s.updatedAt };
  await sb.from('saves').upsert({ user_id: session.user.id, data: prefs, updated_at: new Date().toISOString() });
}

// ------------------------------------------------------------ amigos

export interface FriendRow { id: string; username: string; avatar: string; status: 'accepted' | 'incoming' | 'outgoing' }

export async function listFriends(): Promise<FriendRow[]> {
  if (!sb || !session) return [];
  const me = session.user.id;
  const { data } = await sb.from('friendships').select('requester, addressee, status');
  const rows = (data ?? []) as { requester: string; addressee: string; status: string }[];
  const ids = rows.map((r) => (r.requester === me ? r.addressee : r.requester));
  if (!ids.length) return [];
  const { data: profs } = await sb.from('profiles').select('id, username, avatar').in('id', ids);
  const byId = new Map(((profs ?? []) as { id: string; username: string; avatar: string }[]).map((p) => [p.id, p]));
  return rows.map((r) => {
    const other = r.requester === me ? r.addressee : r.requester;
    const p = byId.get(other);
    const status = r.status === 'accepted' ? 'accepted' : r.requester === me ? 'outgoing' : 'incoming';
    return { id: other, username: p?.username ?? '?', avatar: p?.avatar ?? 'saci', status } as FriendRow;
  });
}

/** Manda pedido de amizade pelo apelido. Devolve null se deu certo ou a mensagem de erro. */
export async function addFriend(username: string) {
  if (!sb || !session) return 'Entre na sua conta para adicionar amigos.';
  const { data } = await sb.from('profiles').select('id').eq('username', username).maybeSingle();
  if (!data) return 'Não achamos ninguém com esse apelido.';
  if (data.id === session.user.id) return 'Esse é você 😄';
  const { error } = await sb.from('friendships').insert({ requester: session.user.id, addressee: data.id });
  if (!error) return null;
  if (/limite_pedidos/.test(error.message)) return 'Limite de pedidos de hoje atingido.';
  if (/pedido_existe/.test(error.message)) return 'Essa pessoa já te mandou pedido: aceite na lista.';
  return 'Vocês já são amigos ou o pedido já foi enviado.';
}

export async function acceptFriend(otherId: string) {
  if (!sb || !session) return;
  await sb.from('friendships').update({ status: 'accepted' }).eq('requester', otherId).eq('addressee', session.user.id);
}

export async function removeFriend(otherId: string) {
  if (!sb || !session) return;
  const me = session.user.id;
  await sb.from('friendships').delete().or(`and(requester.eq.${me},addressee.eq.${otherId}),and(requester.eq.${otherId},addressee.eq.${me})`);
}

// ------------------------------------------------------------ rankings

export type Board = 'daily' | 'weekly' | 'alltime';

export interface RankRow { pos: number; user_id: string; username: string; avatar: string; hero: string; score: number }

/** Semana ISO, ex.: 2026-W49 (o semanal zera toda segunda). */
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t.getTime() - y0.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}

export async function leaderboard(board: Board, period: string, friendsOnly: boolean): Promise<RankRow[] | null> {
  if (!sb) return null;
  const { data, error } = await sb.rpc('leaderboard', { p_board: board, p_period: period, p_friends: friendsOnly, p_limit: 50 });
  return error ? null : (data as RankRow[]);
}

export function myId() {
  return session?.user.id ?? null;
}

// ------------------------------------------------------------ desafiar amigo

export interface ChallengeRow { id: number; from: string; score: number; period: string }

/** Desafia um amigo com a sua melhor pontuação de hoje (o servidor pega a pontuação do ranking). */
export async function challengeFriend(friendId: string) {
  if (!sb || !session) return 'Entre na sua conta.';
  const { error } = await sb.rpc('challenge_friend', { p_friend: friendId });
  if (!error) return null;
  if (/sem_pontuacao/.test(error.message)) return 'Jogue o desafio de hoje antes de desafiar.';
  if (/limite/.test(error.message)) return 'Limite de desafios de hoje atingido.';
  return 'Não deu para desafiar agora.';
}

export async function myChallenges(period: string): Promise<ChallengeRow[]> {
  if (!sb || !session) return [];
  const { data } = await sb.from('friend_challenges').select('id, from_user, score, period').eq('to_user', session.user.id).eq('period', period).order('score', { ascending: false });
  const rows = (data ?? []) as { id: number; from_user: string; score: number; period: string }[];
  if (!rows.length) return [];
  const { data: profs } = await sb.from('profiles').select('id, username').in('id', rows.map((r) => r.from_user));
  const names = new Map(((profs ?? []) as { id: string; username: string }[]).map((p) => [p.id, p.username]));
  return rows.map((r) => ({ id: r.id, from: names.get(r.from_user) ?? '?', score: r.score, period: r.period }));
}
