-- Lendas da Mata: tabelas e regras de segurança (rodar no SQL Editor do Supabase)

-- Save de cada jogador (o jogo inteiro em JSON)
create table if not exists public.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
create policy "ler o próprio save" on public.saves for select using (auth.uid() = user_id);
create policy "criar o próprio save" on public.saves for insert with check (auth.uid() = user_id);
create policy "atualizar o próprio save" on public.saves for update using (auth.uid() = user_id);

-- Ranking do desafio diário (um recorde por jogador por dia)
create table if not exists public.challenge_scores (
  day date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) <= 20),
  hero text not null,
  score integer not null check (score >= 0 and score < 100000),
  created_at timestamptz not null default now(),
  primary key (day, user_id)
);
alter table public.challenge_scores enable row level security;
create policy "todos veem o ranking" on public.challenge_scores for select using (true);
create policy "enviar a própria pontuação" on public.challenge_scores for insert with check (auth.uid() = user_id);
create policy "melhorar a própria pontuação" on public.challenge_scores for update using (auth.uid() = user_id);
create index if not exists challenge_scores_top on public.challenge_scores (day, score desc);

-- ATENÇÃO: hoje o navegador envia a pontuação e o save. Antes de lançar com prêmios ou compras reais,
-- mova a validação para Edge Functions (o cliente pode ser alterado por quem souber mexer).
