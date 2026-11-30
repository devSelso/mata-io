-- =====================================================================
-- Lendas da Mata: banco de dados (rodar inteiro no SQL Editor do Supabase)
-- =====================================================================
-- Tabelas:
--   profiles          perfil público de cada jogador (apelido, avatar, estatísticas, skins)
--   saves             save completo do jogo (só o dono vê)
--   friendships       pedidos de amizade e amizades aceitas
--   scores            rankings: diário (desafio), semanal e recorde de todos os tempos
--   friend_challenges "te desafiei: bata minha pontuação"
-- Toda tabela tem RLS (cada um só mexe no que é seu).
-- =====================================================================

create extension if not exists citext;

-- ---------------------------------------------------------------- perfis
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username citext unique not null check (username ~ '^[a-zA-Z0-9_]{3,16}$'),
  avatar text not null default 'saci',          -- id da lenda usada como avatar
  play_seconds bigint not null default 0,       -- tempo total jogado (nível da conta)
  stats jsonb not null default '{}'::jsonb,     -- partidas, vitórias, abates, melhor tempo, melhor pontuação
  skins text[] not null default '{}',           -- coleção de skins
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "perfis são públicos" on public.profiles;
create policy "perfis são públicos" on public.profiles for select using (true);
drop policy if exists "editar o próprio perfil" on public.profiles;
create policy "editar o próprio perfil" on public.profiles for update using (auth.uid() = id);

-- cria o perfil sozinho no cadastro, com o apelido escolhido
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', 'jogador_' || substr(new.id::text, 1, 6)));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- apelido livre? (usado na tela de cadastro, funciona sem login)
create or replace function public.username_available(p_username text) returns boolean
language sql security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where username = p_username::citext);
$$;
grant execute on function public.username_available(text) to anon, authenticated;

-- ---------------------------------------------------------------- save
create table if not exists public.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
drop policy if exists "ler o próprio save" on public.saves;
create policy "ler o próprio save" on public.saves for select using (auth.uid() = user_id);
drop policy if exists "criar o próprio save" on public.saves;
create policy "criar o próprio save" on public.saves for insert with check (auth.uid() = user_id);
drop policy if exists "atualizar o próprio save" on public.saves;
create policy "atualizar o próprio save" on public.saves for update using (auth.uid() = user_id);

-- ---------------------------------------------------------------- amigos
create table if not exists public.friendships (
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
alter table public.friendships enable row level security;
drop policy if exists "ver minhas amizades" on public.friendships;
create policy "ver minhas amizades" on public.friendships for select using (auth.uid() in (requester, addressee));
drop policy if exists "pedir amizade" on public.friendships;
create policy "pedir amizade" on public.friendships for insert with check (auth.uid() = requester and status = 'pending');
drop policy if exists "aceitar pedido recebido" on public.friendships;
create policy "aceitar pedido recebido" on public.friendships for update using (auth.uid() = addressee) with check (status = 'accepted');
drop policy if exists "desfazer amizade" on public.friendships;
create policy "desfazer amizade" on public.friendships for delete using (auth.uid() in (requester, addressee));

-- ids dos meus amigos (aceitos)
create or replace function public.my_friend_ids() returns setof uuid
language sql security definer set search_path = public stable as $$
  select case when requester = auth.uid() then addressee else requester end
  from public.friendships
  where status = 'accepted' and auth.uid() in (requester, addressee);
$$;

-- ---------------------------------------------------------------- rankings
-- board: 'daily' (desafio do dia, period = '2026-11-30'),
--        'weekly' (partidas normais, period = '2026-W49'),
--        'alltime' (partidas normais, period = 'all')
create table if not exists public.scores (
  user_id uuid not null references public.profiles(id) on delete cascade,
  board text not null check (board in ('daily', 'weekly', 'alltime')),
  period text not null,
  score integer not null check (score between 0 and 100000),
  hero text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, board, period)
);
alter table public.scores enable row level security;
drop policy if exists "rankings são públicos" on public.scores;
create policy "rankings são públicos" on public.scores for select using (true);
create index if not exists scores_top on public.scores (board, period, score desc);

-- envia pontuação e guarda só o recorde (a escrita passa só por aqui)
create or replace function public.submit_score(p_board text, p_period text, p_score integer, p_hero text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'precisa estar logado'; end if;
  insert into public.scores (user_id, board, period, score, hero)
  values (auth.uid(), p_board, p_period, p_score, p_hero)
  on conflict (user_id, board, period) do update
    set score = greatest(public.scores.score, excluded.score),
        hero = case when excluded.score > public.scores.score then excluded.hero else public.scores.hero end,
        updated_at = now();
end $$;
grant execute on function public.submit_score(text, text, integer, text) to authenticated;

-- ranking pronto: global ou só amigos (+ eu), com apelido e avatar
create or replace function public.leaderboard(p_board text, p_period text, p_friends boolean default false, p_limit integer default 50)
returns table (pos bigint, user_id uuid, username citext, avatar text, hero text, score integer)
language sql security definer set search_path = public stable as $$
  select row_number() over (order by s.score desc, s.updated_at), s.user_id, p.username, p.avatar, s.hero, s.score
  from public.scores s join public.profiles p on p.id = s.user_id
  where s.board = p_board and s.period = p_period
    and (not p_friends or s.user_id = auth.uid() or s.user_id in (select public.my_friend_ids()))
  order by s.score desc, s.updated_at
  limit p_limit;
$$;
grant execute on function public.leaderboard(text, text, boolean, integer) to anon, authenticated;

-- ---------------------------------------------------------------- desafiar amigo
create table if not exists public.friend_challenges (
  id bigint generated always as identity primary key,
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  board text not null,
  period text not null,
  score integer not null,
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.friend_challenges enable row level security;
drop policy if exists "ver desafios meus" on public.friend_challenges;
create policy "ver desafios meus" on public.friend_challenges for select using (auth.uid() in (from_user, to_user));
drop policy if exists "desafiar só amigos" on public.friend_challenges;
create policy "desafiar só amigos" on public.friend_challenges for insert
  with check (auth.uid() = from_user and to_user in (select public.my_friend_ids()));
drop policy if exists "marcar como visto" on public.friend_challenges;
create policy "marcar como visto" on public.friend_challenges for update using (auth.uid() = to_user);

-- ATENÇÃO: o navegador ainda envia pontuação e save. Antes de lançar com prêmios ou compras reais,
-- valide partidas no servidor (Edge Function) para evitar trapaça.
