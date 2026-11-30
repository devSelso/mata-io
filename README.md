# Lendas da Mata (protótipo)

Survivor-like de navegador com lendas do folclore brasileiro. Phaser 4 + TypeScript + Vite.

## Rodar

```
npm install
npm run dev
```

Abra http://localhost:5173.

- `?debug`: começa aos 9:30 com o Saci no máximo (testar o chefe)
- `?bg`: continua rodando com a aba escondida (só para testes automatizados)

## Controles

WASD ou setas para mover. O Saci ataca sozinho. A cada nível, escolha um poder (clique ou teclas 1, 2, 3).

## O que já tem

- Saci com 3 armas: Redemoinho, Folhas Afiadas, Assobio
- 7 upgrades na partida, inimigos em ondas (formiga, capivara, cipó)
- Chefe Cuca Corrompida aos 10 minutos
- XP, níveis, ouro salvo no navegador
- Árvore-Mãe: 9 upgrades permanentes comprados com ouro e produção idle (máx 8 h)
- Arte vetorial gerada por código, Saci pulando numa perna só, partículas e números de dano
- Som 100% sintetizado (Web Audio): efeitos e música procedural em ritmo de baião (zabumba, triângulo, sanfona); tecla M liga/desliga tudo
- 4 lendas (Saci, Curupira, Iara, Boitatá) com armas próprias; inimigos com comportamentos (zigue-zague, pulo, tiro, investida) e Lobisomem aos 5 min
- Loja: Sementes de Ouro, Pacote Inicial, troca por ouro, Sem anúncios e aba de Skins (pagamento em modo de teste, ver `src/game/payments.ts`)
- 6 skins com rastro, aura e cores de efeito
- Anúncios em modo de teste (`src/game/ads.ts`): reviver 1x por partida, dobrar ouro, intervalo com limite de 90 s
- Pausa com ESC ou P
- Passe de batalha (Temporada 1): trilha grátis e Passe da Mata (R$ 19,90)
- Economia: 🪙 moedas (jogando) e 💎 diamantes (só com compra); skins simples por moeda e skins com efeitos por diamante
- Diário: 3 missões por dia, prêmio por login seguido (7 dias) e desafio diário de 5 min (mesma lenda, regras e semente para todos; recorde local, ranking global depende do backend)

## Estrutura

- `src/art/art.ts`: toda a arte (Canvas 2D); `src/art/anim.ts`: pulo do Saci
- `src/ui/ui.ts`: fonte, cores, botões e painéis
- `src/audio/sound.ts`: efeitos sonoros e música procedural
- `src/scenes/BootScene.ts`: carrega a fonte e gera a arte
- `src/scenes/MenuScene.ts`: menu
- `src/scenes/GameScene.ts`: partida, armas, inimigos, HUD, telas
- `src/scenes/TreeScene.ts`: tela da Árvore-Mãe
- `src/game/upgrades.ts`: atributos, armas por nível e upgrades da partida
- `src/game/tree.ts`: upgrades permanentes da Árvore-Mãe
- `src/game/save.ts`: save local (ouro, sementes, árvore, lendas, skins, compras)
- `src/game/heroes.ts`, `src/game/skins.ts`, `src/game/store.ts`: dados de lendas, skins e loja
- `src/game/payments.ts`, `src/game/ads.ts`: pontos de troca para Mercado Pago e SDK de anúncios
- `src/scenes/SelectScene.ts`, `src/scenes/StoreScene.ts`: escolha de lenda e loja

## Celular

- Abra o site no celular e use "Adicionar à tela inicial" (Chrome: menu ⋮; iPhone: Compartilhar). O jogo abre em tela cheia, na horizontal.
- Controle: encoste o dedo em qualquer lugar e arraste (joystick). Botão II pausa.
- `?touch` na URL força o modo toque para testar no PC.

## Login e save na nuvem (Supabase)

Sem configuração o jogo funciona como convidado (save só no aparelho). Com o Supabase ligado: conta com e-mail e senha, perfil com apelido, amigos, desafios entre amigos, rankings (diário, semanal, recorde; global ou só amigos) e save na nuvem.

Tabelas: `profiles`, `saves`, `friendships`, `scores`, `friend_challenges` (detalhes em `supabase/schema.sql`).

Para ligar:

1. Crie um projeto grátis em supabase.com.
2. No SQL Editor, rode `supabase/schema.sql`.
3. Em Authentication > Providers, deixe **Email** ativo (e-mail e senha). Se quiser exigir confirmação de e-mail, ative "Confirm email".
4. Em Authentication > URL Configuration, coloque a URL do site (e `http://localhost:5173` para testes) em Site URL e Redirect URLs.
5. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Project Settings > API).

Antes de lançar com compras reais, a validação de pontuação e entrega de itens deve ir para Edge Functions.
