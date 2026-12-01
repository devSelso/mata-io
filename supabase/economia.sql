-- =====================================================================
-- Lendas da Mata: economia no servidor (rodar DEPOIS de schema.sql)
-- =====================================================================
-- Moedas, diamantes, lendas, skins, Árvore-Mãe, passe, missões e compras moram aqui.
-- O navegador NÃO escreve nessas tabelas: ele pede uma ação (comprar skin, coletar a árvore,
-- terminar uma partida...) e o servidor confere as regras, cobra e devolve o estado novo.
-- Pode rodar de novo quantas vezes precisar.
--
-- As tabelas de preço abaixo precisam bater com o jogo:
--   src/game/tree.ts, skins.ts, store.ts, pass.ts, daily.ts e heroes.ts
-- =====================================================================

-- ---------------------------------------------------------------- configuração
create table if not exists public.app_config (key text primary key, value text not null);
alter table public.app_config enable row level security; -- sem regras: ninguém de fora lê nem escreve
-- 'test' = checkout simulado libera o produto. Troque para 'live' quando o Mercado Pago estiver ligado.
insert into public.app_config (key, value) values ('payments_mode', 'test') on conflict (key) do nothing;

create or replace function public._season() returns text language sql immutable as $$ select 's1' $$;
create or replace function public._today() returns date language sql stable as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- ---------------------------------------------------------------- carteira de cada jogador
create table if not exists public.economy (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gold integer not null default 0 check (gold >= 0),
  diamonds integer not null default 0 check (diamonds >= 0),
  heroes text[] not null default array['saci', 'curupira'],
  skins text[] not null default '{}',
  purchases text[] not null default '{}',
  tree jsonb not null default '{}'::jsonb,
  last_idle timestamptz not null default now(),
  wins integer not null default 0,
  pass jsonb not null default '{}'::jsonb,   -- {season, xp, premium, free[], prem[]}
  daily jsonb not null default '{}'::jsonb,  -- missões, login seguido, desafio do dia
  stats jsonb not null default '{}'::jsonb,  -- partidas, vitórias, abates, recordes, tempo jogado
  imported boolean not null default false,   -- já trouxe o progresso de convidado?
  updated_at timestamptz not null default now()
);
alter table public.economy enable row level security;
drop policy if exists "ler a própria carteira" on public.economy;
create policy "ler a própria carteira" on public.economy for select using (auth.uid() = user_id);
revoke insert, update, delete on public.economy from anon, authenticated;

-- partidas: o servidor anota a hora de início; no fim confere se o resultado é possível
create table if not exists public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  hero text not null,
  challenge boolean not null default false,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  abandoned boolean not null default false,
  seconds integer, kills integer, level integer, elites integer,
  gold integer,          -- ouro creditado (depois da conferência)
  score integer,
  win boolean,
  doubled boolean not null default false,
  flagged boolean not null default false  -- mandou números impossíveis (corrigidos para o máximo)
);
create index if not exists runs_user_recent on public.runs (user_id, started_at desc);
alter table public.runs enable row level security;
drop policy if exists "ver minhas partidas" on public.runs;
create policy "ver minhas partidas" on public.runs for select using (auth.uid() = user_id);
revoke insert, update, delete on public.runs from anon, authenticated;

-- compras com dinheiro real (registro e proteção contra entregar duas vezes o mesmo pagamento)
create table if not exists public.purchase_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product text not null,
  ref text not null unique, -- id do pagamento no Mercado Pago (ou 'test-...')
  created_at timestamptz not null default now()
);
alter table public.purchase_log enable row level security;
drop policy if exists "ver minhas compras" on public.purchase_log;
create policy "ver minhas compras" on public.purchase_log for select using (auth.uid() = user_id);
revoke insert, update, delete on public.purchase_log from anon, authenticated;

-- ---------------------------------------------------------------- tabelas de regras
-- Árvore-Mãe (tree.ts): custo = round(base × crescimento^nível)
create or replace function public._tree_def(p_id text, out max_lv integer, out base numeric, out growth numeric)
language sql immutable as $$
  select v.m, v.b, v.g from (values
    ('vida', 10, 15, 1.45), ('dano', 10, 20, 1.5), ('veloc', 5, 25, 1.6), ('ima', 5, 15, 1.5), ('xp', 5, 30, 1.6),
    ('ouro', 5, 30, 1.7), ('regen', 5, 40, 1.7), ('idle', 10, 25, 1.5), ('reviver', 1, 250, 1)
  ) v(id, m, b, g) where v.id = p_id
$$;

-- skins (skins.ts): moeda (preço cresce 1,8× a cada skin de moeda), diamante (preço fixo) ou passe
create or replace function public._skin_def(p_id text, out hero text, out currency text, out price integer)
language sql immutable as $$
  select v.h, v.c, v.p from (values
    ('saci_azul', 'saci', 'gold', 0), ('saci_mateiro', 'saci', 'gold', 0),
    ('saci_junino', 'saci', 'diamond', 90), ('saci_noturno', 'saci', 'diamond', 150), ('saci_dourado', 'saci', 'diamond', 220),
    ('curupira_dourado', 'curupira', 'gold', 0), ('curupira_bananeira', 'curupira', 'gold', 0),
    ('curupira_outono', 'curupira', 'diamond', 90), ('curupira_azul', 'curupira', 'diamond', 150), ('curupira_sombrio', 'curupira', 'diamond', 220),
    ('iara_coral', 'iara', 'gold', 0), ('iara_sol', 'iara', 'gold', 0),
    ('iara_funda', 'iara', 'diamond', 150), ('iara_rainha', 'iara', 'diamond', 220), ('iara_lua', 'iara', 'pass', 0),
    ('boitata_verde', 'boitata', 'gold', 0), ('boitata_roxo', 'boitata', 'gold', 0),
    ('boitata_brasa', 'boitata', 'diamond', 150), ('boitata_arco', 'boitata', 'diamond', 220), ('boitata_azul', 'boitata', 'pass', 0)
  ) v(id, h, c, p) where v.id = p_id
$$;

create or replace function public._gold_skin_price(p_owned integer) returns integer language sql immutable as $$
  select (round(500 * power(1.8::numeric, p_owned) / 50) * 50)::integer
$$;

-- passe (pass.ts): recompensa por nível. kind = gold | diamond | skin
create or replace function public._pass_reward(p_track text, p_tier integer, out kind text, out amount integer, out skin text)
language plpgsql immutable as $$
begin
  if p_track = 'free' then
    if p_tier = 15 then kind := 'skin'; skin := 'saci_azul';
    elsif p_tier = 30 then kind := 'gold'; amount := 300;
    else kind := 'gold'; amount := case when p_tier % 5 = 0 then 60 else 20 end;
    end if;
  else
    case p_tier
      when 1 then kind := 'diamond'; amount := 30;
      when 8 then kind := 'skin'; skin := 'saci_junino';
      when 12 then kind := 'skin'; skin := 'iara_lua';
      when 20 then kind := 'skin'; skin := 'curupira_azul';
      when 30 then kind := 'skin'; skin := 'boitata_azul';
      else
        if p_tier % 5 = 0 then kind := 'diamond'; amount := 40;
        elsif p_tier % 2 = 0 then kind := 'gold'; amount := 120;
        else kind := 'diamond'; amount := 10;
        end if;
    end case;
  end if;
end $$;

-- 3 missões do dia (daily.ts), iguais para todo mundo
create or replace function public._roll_missions(p_day text) returns jsonb language sql immutable as $$
  select jsonb_agg(jsonb_build_object(
           'type', t, 'target', tg[n::int], 'progress', 0, 'claimed', false, 'gold', (array[30, 50, 80])[n::int], 'seeds', 0
         ) order by n)
  from (
    select t, tg, row_number() over (order by md5(p_day || ':' || t)) as n
    from (values
      ('kills', array[300, 500, 800]), ('gold', array[30, 50, 80]), ('survive', array[180, 300, 420]),
      ('level', array[10, 15, 20]), ('runs', array[2, 3, 5]), ('elite', array[1, 1, 2])
    ) v(t, tg)
  ) x
  where n <= 3
$$;

-- ---------------------------------------------------------------- carregar / gravar
-- Abre a carteira travada (uma ação por vez) e vira o dia / a temporada quando precisa.
create or replace function public._econ_load(p_user uuid) returns public.economy
language plpgsql security definer set search_path = public as $$
declare
  e public.economy;
  d jsonb;
  v_today text := to_char(public._today(), 'YYYY-MM-DD');
  v_yest text := to_char(public._today() - 1, 'YYYY-MM-DD');
begin
  insert into public.economy (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into e from public.economy where user_id = p_user for update;

  if coalesce(e.pass->>'season', '') <> public._season() then
    e.pass := jsonb_build_object('season', public._season(), 'xp', 0, 'premium', false, 'free', '[]'::jsonb, 'prem', '[]'::jsonb);
  end if;

  d := e.daily;
  if coalesce(d->>'day', '') <> v_today then
    d := d || jsonb_build_object('day', v_today, 'missions', public._roll_missions(v_today));
  end if;
  if coalesce(d->>'lastLogin', '') <> v_today then
    d := d || jsonb_build_object(
      'streak', case when d->>'lastLogin' = v_yest then (coalesce((d->>'streak')::int, 0) % 7) + 1 else 1 end,
      'lastLogin', v_today, 'loginClaimed', false);
  end if;
  if coalesce(d->>'challengeDay', '') <> v_today then
    d := d || jsonb_build_object('challengeDay', v_today, 'challengeBest', 0, 'challengeTries', 0);
  end if;
  e.daily := d;
  return e;
end $$;

-- Grava a carteira, atualiza o perfil público e devolve o estado no formato do jogo.
create or replace function public._econ_save(e public.economy) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  update public.economy set
    gold = e.gold, diamonds = e.diamonds, heroes = e.heroes, skins = e.skins, purchases = e.purchases,
    tree = e.tree, last_idle = e.last_idle, wins = e.wins, pass = e.pass, daily = e.daily, stats = e.stats,
    imported = e.imported, updated_at = now()
  where user_id = e.user_id;
  update public.profiles set
    play_seconds = coalesce((e.stats->>'playSeconds')::bigint, 0),
    stats = jsonb_build_object(
      'runs', coalesce((e.stats->>'runs')::int, 0), 'wins', coalesce((e.stats->>'wins')::int, 0),
      'kills', coalesce((e.stats->>'kills')::int, 0), 'bestTime', coalesce((e.stats->>'bestTime')::int, 0),
      'bestScore', coalesce((e.stats->>'bestScore')::int, 0)),
    skins = e.skins, updated_at = now()
  where id = e.user_id;
  return jsonb_build_object(
    'gold', e.gold, 'seeds', e.diamonds, 'heroes', to_jsonb(e.heroes), 'skins', to_jsonb(e.skins),
    'purchases', to_jsonb(e.purchases), 'tree', e.tree, 'lastIdle', floor(extract(epoch from e.last_idle) * 1000),
    'wins', e.wins, 'pass', e.pass, 'daily', e.daily, 'stats', e.stats, 'imported', e.imported,
    'serverNow', floor(extract(epoch from now()) * 1000));
end $$;

create or replace function public._uid() returns uuid language plpgsql stable as $$
begin
  if auth.uid() is null then raise exception 'login'; end if;
  return auth.uid();
end $$;

create or replace function public._add_pass_xp(e public.economy, n integer) returns jsonb language sql immutable as $$
  select jsonb_set((e).pass, '{xp}', to_jsonb(least(coalesce(((e).pass->>'xp')::int, 0) + greatest(n, 0), 30 * 840)))
$$;

-- ---------------------------------------------------------------- ações do jogador
-- estado atual (cria a carteira na primeira vez)
create or replace function public.get_economy() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return public._econ_save(public._econ_load(public._uid()));
end $$;

-- traz o progresso de convidado (uma única vez por conta, com limites)
create or replace function public.import_progress(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; k text; lv integer; d record; s text;
begin
  e := public._econ_load(public._uid());
  if e.imported then return public._econ_save(e); end if;
  e.imported := true;
  e.gold := e.gold + least(greatest(coalesce((p->>'gold')::numeric, 0), 0), 3000)::integer;
  for k in select jsonb_object_keys(coalesce(p->'tree', '{}'::jsonb)) loop
    select * into d from public._tree_def(k);
    if d.max_lv is null then continue; end if;
    lv := least(greatest(coalesce((p->'tree'->>k)::numeric, 0), 0), d.max_lv)::integer;
    e.tree := e.tree || jsonb_build_object(k, greatest(lv, coalesce((e.tree->>k)::int, 0)));
  end loop;
  for s in select jsonb_array_elements_text(coalesce(p->'heroes', '[]'::jsonb)) loop
    if s in ('iara', 'boitata') and not s = any(e.heroes) then e.heroes := e.heroes || s; end if;
  end loop;
  for s in select jsonb_array_elements_text(coalesce(p->'skins', '[]'::jsonb)) loop
    if (select currency from public._skin_def(s)) = 'gold' and not s = any(e.skins) then e.skins := e.skins || s; end if;
  end loop;
  e.wins := e.wins + least(greatest(coalesce((p->>'wins')::numeric, 0), 0), 20)::integer;
  if p ? 'stats' then
    e.stats := jsonb_build_object(
      'runs', least(coalesce((p->'stats'->>'runs')::numeric, 0), 200)::int,
      'wins', least(coalesce((p->'stats'->>'wins')::numeric, 0), 20)::int,
      'kills', least(coalesce((p->'stats'->>'kills')::numeric, 0), 100000)::int,
      'bestTime', least(coalesce((p->'stats'->>'bestTime')::numeric, 0), 1500)::int,
      'bestScore', least(coalesce((p->'stats'->>'bestScore')::numeric, 0), 20000)::int,
      'playSeconds', least(coalesce((p->'stats'->>'playSeconds')::numeric, 0), 36000)::int);
  end if;
  return public._econ_save(e);
end $$;

-- Árvore-Mãe: comprar um nível
create or replace function public.tree_upgrade(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; d record; lv integer; cost integer;
begin
  e := public._econ_load(public._uid());
  select * into d from public._tree_def(p_id);
  if d.max_lv is null then raise exception 'invalido'; end if;
  lv := coalesce((e.tree->>p_id)::int, 0);
  if lv >= d.max_lv then raise exception 'maximo'; end if;
  cost := round(d.base * power(d.growth, lv))::integer;
  if e.gold < cost then raise exception 'sem_ouro'; end if;
  e.gold := e.gold - cost;
  e.tree := e.tree || jsonb_build_object(p_id, lv + 1);
  return public._econ_save(e);
end $$;

-- Árvore-Mãe: coletar a produção (relógio do servidor, até 8 h)
create or replace function public.collect_idle() returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; ms numeric; rate numeric; n integer;
begin
  e := public._econ_load(public._uid());
  ms := least(extract(epoch from now() - e.last_idle) * 1000, 8 * 3600 * 1000);
  rate := 0.5 + 0.5 * coalesce((e.tree->>'idle')::int, 0);
  n := floor(ms / 60000 * rate);
  if n > 0 then
    e.gold := e.gold + n;
    e.last_idle := now();
  end if;
  return public._econ_save(e) || jsonb_build_object('gained', greatest(n, 0));
end $$;

-- desbloquear lenda com moedas (heroes.ts)
create or replace function public.unlock_hero(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; cost integer;
begin
  e := public._econ_load(public._uid());
  cost := case p_id when 'boitata' then 400 end;
  if cost is null then raise exception 'invalido'; end if;
  if p_id = any(e.heroes) then return public._econ_save(e); end if;
  if e.gold < cost then raise exception 'sem_ouro'; end if;
  e.gold := e.gold - cost;
  e.heroes := e.heroes || p_id;
  return public._econ_save(e);
end $$;

-- comprar skin com moeda ou diamante
create or replace function public.buy_skin(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; d record; owned_gold integer; cost integer;
begin
  e := public._econ_load(public._uid());
  select * into d from public._skin_def(p_id);
  if d.currency is null or d.currency = 'pass' then raise exception 'invalido'; end if;
  if p_id = any(e.skins) then return public._econ_save(e); end if;
  if d.currency = 'gold' then
    select count(*) into owned_gold from unnest(e.skins) as u(sk) where (select currency from public._skin_def(u.sk)) = 'gold';
    cost := public._gold_skin_price(owned_gold);
    if e.gold < cost then raise exception 'sem_ouro'; end if;
    e.gold := e.gold - cost;
  else
    cost := d.price;
    if e.diamonds < cost then raise exception 'sem_diamante'; end if;
    e.diamonds := e.diamonds - cost;
  end if;
  e.skins := e.skins || p_id;
  return public._econ_save(e);
end $$;

-- trocas com diamante (store.ts)
create or replace function public.buy_with_diamonds(p_product text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; cost integer;
begin
  e := public._econ_load(public._uid());
  cost := case p_product when 'gold300' then 30 when 'gold1100' then 100 when 'gold3000' then 250 when 'hero_boitata' then 120 end;
  if cost is null then raise exception 'invalido'; end if;
  if p_product = 'hero_boitata' and 'boitata' = any(e.heroes) then raise exception 'ja_tem'; end if;
  if e.diamonds < cost then raise exception 'sem_diamante'; end if;
  e.diamonds := e.diamonds - cost;
  case p_product
    when 'gold300' then e.gold := e.gold + 300;
    when 'gold1100' then e.gold := e.gold + 1100;
    when 'gold3000' then e.gold := e.gold + 3000;
    when 'hero_boitata' then e.heroes := e.heroes || 'boitata'::text;
  end case;
  return public._econ_save(e);
end $$;

-- passe: pegar recompensa de um nível
create or replace function public.claim_pass(p_track text, p_tier integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; r record; tier integer; v_key text;
begin
  e := public._econ_load(public._uid());
  if p_track not in ('free', 'prem') or p_tier < 1 or p_tier > 30 then raise exception 'invalido'; end if;
  tier := least(30, coalesce((e.pass->>'xp')::int, 0) / 840);
  if p_tier > tier then raise exception 'nivel_baixo'; end if;
  if p_track = 'prem' and not coalesce((e.pass->>'premium')::boolean, false) then raise exception 'sem_passe'; end if;
  v_key := p_track;
  if coalesce(e.pass->v_key, '[]'::jsonb) @> to_jsonb(p_tier) then raise exception 'ja_pego'; end if;
  e.pass := jsonb_set(e.pass, array[v_key], coalesce(e.pass->v_key, '[]'::jsonb) || to_jsonb(p_tier));
  select * into r from public._pass_reward(p_track, p_tier);
  if r.kind = 'gold' then e.gold := e.gold + r.amount;
  elsif r.kind = 'diamond' then e.diamonds := e.diamonds + r.amount;
  elsif not r.skin = any(e.skins) then e.skins := e.skins || r.skin;
  end if;
  return public._econ_save(e);
end $$;

-- prêmio de login do dia (daily.ts: 20, 30, 40, 50, 60, 80, 150)
create or replace function public.claim_login() returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; streak integer;
begin
  e := public._econ_load(public._uid());
  if coalesce((e.daily->>'loginClaimed')::boolean, false) then raise exception 'ja_pego'; end if;
  streak := least(greatest(coalesce((e.daily->>'streak')::int, 1), 1), 7);
  e.gold := e.gold + (array[20, 30, 40, 50, 60, 80, 150])[streak];
  e.daily := e.daily || jsonb_build_object('loginClaimed', true);
  return public._econ_save(e);
end $$;

-- pegar recompensa de missão (0, 1 ou 2)
create or replace function public.claim_mission(p_index integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; m jsonb;
begin
  e := public._econ_load(public._uid());
  if p_index < 0 or p_index > 2 then raise exception 'invalido'; end if;
  m := e.daily->'missions'->p_index;
  if m is null or (m->>'claimed')::boolean or (m->>'progress')::int < (m->>'target')::int then raise exception 'nao_pronta'; end if;
  e.daily := jsonb_set(e.daily, array['missions', p_index::text, 'claimed'], 'true'::jsonb);
  e.gold := e.gold + (m->>'gold')::int;
  e.pass := public._add_pass_xp(e, 100);
  return public._econ_save(e);
end $$;

-- começo de partida: devolve o "ticket" (id) que precisa ser usado no fim
create or replace function public.start_run(p_hero text, p_challenge boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare e public.economy; v_id uuid;
begin
  e := public._econ_load(public._uid());
  if p_challenge then
    if p_hero not in ('saci', 'curupira') then raise exception 'invalido'; end if;
  elsif not p_hero = any(e.heroes) then
    raise exception 'lenda_bloqueada';
  end if;
  -- só a partida mais nova vale: as abertas antes são abandonadas
  update public.runs set finished_at = now(), abandoned = true where user_id = e.user_id and finished_at is null;
  insert into public.runs (user_id, hero, challenge) values (e.user_id, p_hero, p_challenge) returning id into v_id;
  return v_id;
end $$;

-- fim de partida: confere se os números são possíveis, credita ouro, XP, missões, recordes e ranking
create or replace function public.finish_run(
  p_run uuid, p_seconds numeric, p_kills integer, p_level integer, p_elites integer, p_gold integer, p_win boolean
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  e public.economy; r public.runs; m jsonb; ms jsonb := '[]'::jsonb; i integer;
  v_real numeric; v_secs integer; v_kills integer; v_level integer; v_elites integer; v_gold integer; v_cap integer;
  v_win boolean; v_score integer; v_best boolean := false; v_unlocked text[] := '{}'; v_today text := to_char(public._today(), 'YYYY-MM-DD');
  st jsonb;
begin
  e := public._econ_load(public._uid());
  select * into r from public.runs where id = p_run and user_id = e.user_id for update;
  if not found or r.finished_at is not null then raise exception 'partida_invalida'; end if;

  -- limites do que é possível: o relógio do jogo nunca anda mais rápido que o do servidor
  v_real := extract(epoch from now() - r.started_at);
  v_secs := floor(least(greatest(coalesce(p_seconds, 0), 0), v_real + 3, case when r.challenge then 300 else 1500 end));
  v_kills := least(greatest(coalesce(p_kills, 0), 0), v_secs * 12);
  v_level := least(greatest(coalesce(p_level, 1), 1), 60);
  v_elites := least(greatest(coalesce(p_elites, 0), 0), v_secs / 60);
  -- ouro: 1 a cada 4 s + moedas dos inimigos (até 2,5× de bônus) + Lobisomens + Cuca (só depois dos 10 min) + folga pequena
  v_cap := v_secs / 4 + ceil(v_kills * 0.03 * 2.5)::int + v_elites * 15 + case when v_secs >= 595 then 40 else 0 end + least(10, v_secs / 10);
  v_gold := least(greatest(coalesce(p_gold, 0), 0), v_cap);
  v_win := coalesce(p_win, false) and v_secs >= case when r.challenge then 295 else 595 end;
  v_score := round(v_secs * 3 + v_kills + v_level * 25);

  update public.runs set
    finished_at = now(), seconds = v_secs, kills = v_kills, level = v_level, elites = v_elites, gold = v_gold,
    score = v_score, win = v_win,
    flagged = (coalesce(p_seconds, 0) > v_secs + 1 or coalesce(p_kills, 0) > v_kills or coalesce(p_gold, 0) > v_gold or coalesce(p_elites, 0) > v_elites)
  where id = r.id;

  e.gold := e.gold + v_gold;
  e.pass := public._add_pass_xp(e, v_secs);

  -- missões do dia
  for i in 0 .. jsonb_array_length(coalesce(e.daily->'missions', '[]'::jsonb)) - 1 loop
    m := e.daily->'missions'->i;
    if not (m->>'claimed')::boolean then
      m := jsonb_set(m, '{progress}', to_jsonb(least((m->>'target')::int, case m->>'type'
        when 'kills' then (m->>'progress')::int + v_kills
        when 'gold' then (m->>'progress')::int + v_gold
        when 'survive' then greatest((m->>'progress')::int, v_secs)
        when 'level' then greatest((m->>'progress')::int, v_level)
        when 'runs' then (m->>'progress')::int + 1
        when 'elite' then (m->>'progress')::int + v_elites
        else (m->>'progress')::int end)));
    end if;
    ms := ms || jsonb_build_array(m);
  end loop;
  e.daily := jsonb_set(e.daily, '{missions}', ms);

  -- estatísticas do perfil
  st := e.stats;
  e.stats := jsonb_build_object(
    'runs', coalesce((st->>'runs')::int, 0) + 1,
    'wins', coalesce((st->>'wins')::int, 0) + case when v_win and not r.challenge then 1 else 0 end,
    'kills', coalesce((st->>'kills')::int, 0) + v_kills,
    'bestTime', greatest(coalesce((st->>'bestTime')::int, 0), v_secs),
    'bestScore', greatest(coalesce((st->>'bestScore')::int, 0), v_score),
    'playSeconds', coalesce((st->>'playSeconds')::int, 0) + v_secs);

  if r.challenge then
    v_best := v_score > coalesce((e.daily->>'challengeBest')::int, 0);
    e.daily := e.daily || jsonb_build_object(
      'challengeTries', coalesce((e.daily->>'challengeTries')::int, 0) + 1,
      'challengeBest', greatest(coalesce((e.daily->>'challengeBest')::int, 0), v_score));
    perform public._submit_score(e.user_id, 'daily', v_today, v_score, r.hero);
  else
    if v_win then
      e.wins := e.wins + 1;
      if not 'iara' = any(e.heroes) then e.heroes := e.heroes || 'iara'::text; v_unlocked := v_unlocked || 'iara'::text; end if;
    end if;
    perform public._submit_score(e.user_id, 'weekly', to_char(public._today(), 'IYYY-"W"IW'), v_score, r.hero);
    perform public._submit_score(e.user_id, 'alltime', 'all', v_score, r.hero);
  end if;

  return public._econ_save(e) || jsonb_build_object('run', jsonb_build_object(
    'gold', v_gold, 'passXp', v_secs, 'score', v_score, 'best', v_best, 'win', v_win, 'unlocked', to_jsonb(v_unlocked)));
end $$;

-- anúncio "dobrar ouro": uma vez por partida, até 15 min depois dela, no máximo 30 por dia
create or replace function public.ad_double_gold(p_run uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; r public.runs;
begin
  e := public._econ_load(public._uid());
  select * into r from public.runs where id = p_run and user_id = e.user_id for update;
  if not found or r.finished_at is null or r.abandoned or r.challenge or r.doubled or r.finished_at < now() - interval '15 minutes' then
    raise exception 'invalido';
  end if;
  if (select count(*) from public.runs where user_id = e.user_id and doubled and finished_at > now() - interval '1 day') >= 30 then
    raise exception 'limite_anuncios';
  end if;
  update public.runs set doubled = true where id = r.id;
  e.gold := e.gold + coalesce(r.gold, 0);
  return public._econ_save(e);
end $$;

-- ---------------------------------------------------------------- compras com dinheiro real
-- Entrega um produto pago. Só o servidor chama (webhook do Mercado Pago, com a chave de serviço).
-- O mesmo pagamento (p_ref) nunca é entregue duas vezes.
create or replace function public._grant_product(p_user uuid, p_product text, p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.economy; v_new bigint;
begin
  if p_product not in ('starter', 'seeds100', 'seeds220', 'seeds600', 'seeds1300', 'noads', 'pass_s1') then raise exception 'invalido'; end if;
  e := public._econ_load(p_user);
  insert into public.purchase_log (user_id, product, ref) values (p_user, p_product, p_ref) on conflict (ref) do nothing returning id into v_new;
  if v_new is null then return public._econ_save(e); end if; -- já entregue
  case p_product
    when 'starter' then
      if 'boitata' <> all(e.heroes) then e.heroes := e.heroes || 'boitata'::text; end if;
      e.diamonds := e.diamonds + 100; e.gold := e.gold + 500;
    when 'seeds100' then e.diamonds := e.diamonds + 100;
    when 'seeds220' then e.diamonds := e.diamonds + 220;
    when 'seeds600' then e.diamonds := e.diamonds + 600;
    when 'seeds1300' then e.diamonds := e.diamonds + 1300;
    when 'pass_s1' then e.pass := jsonb_set(e.pass, '{premium}', 'true'::jsonb);
    else null;
  end case;
  if p_product in ('starter', 'noads', 'pass_s1') and not p_product = any(e.purchases) then e.purchases := e.purchases || p_product; end if;
  return public._econ_save(e);
end $$;

-- Checkout simulado: só funciona enquanto app_config.payments_mode = 'test'.
create or replace function public.test_purchase(p_product text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public._uid(); e public.economy;
begin
  if (select value from public.app_config where key = 'payments_mode') is distinct from 'test' then raise exception 'pagamento_real'; end if;
  e := public._econ_load(v_uid);
  if p_product in ('starter', 'noads', 'pass_s1') and p_product = any(e.purchases) then raise exception 'ja_tem'; end if;
  return public._grant_product(v_uid, p_product, 'test-' || gen_random_uuid());
end $$;

-- ---------------------------------------------------------------- quem pode chamar o quê
do $$
declare f text;
begin
  -- funções internas: ninguém de fora
  foreach f in array array[
    'public._econ_load(uuid)', 'public._econ_save(public.economy)', 'public._grant_product(uuid, text, text)',
    'public._add_pass_xp(public.economy, integer)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
  -- ações do jogador: só logado
  foreach f in array array[
    'public.get_economy()', 'public.import_progress(jsonb)', 'public.tree_upgrade(text)', 'public.collect_idle()',
    'public.unlock_hero(text)', 'public.buy_skin(text)', 'public.buy_with_diamonds(text)', 'public.claim_pass(text, integer)',
    'public.claim_login()', 'public.claim_mission(integer)', 'public.start_run(text, boolean)',
    'public.finish_run(uuid, numeric, integer, integer, integer, integer, boolean)', 'public.ad_double_gold(uuid)',
    'public.test_purchase(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
grant execute on function public._grant_product(uuid, text, text) to service_role;
