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
- `src/game/save.ts`: save local (ouro, árvore, produção idle)
