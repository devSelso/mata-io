# Lendas da Mata (protótipo)

Survivor-like de navegador com lendas do folclore brasileiro. Phaser 4 + TypeScript + Vite.

## Rodar

```
npm install
npm run dev
```

Abra http://localhost:5173. Use `?debug` na URL para começar aos 9:30 com o Saci no máximo (testar o chefe).

## Controles

WASD ou setas para mover. O Saci ataca sozinho. A cada nível, escolha um poder (clique ou teclas 1, 2, 3).

## O que já tem

- Saci com 3 armas: Redemoinho, Folhas Afiadas, Assobio
- 7 upgrades, inimigos em ondas (formiga, capivara, cipó)
- Chefe Cuca Corrompida aos 10 minutos
- XP, níveis, ouro salvo no navegador

## Estrutura

- `src/scenes/BootScene.ts`: sprites provisórios gerados por código
- `src/scenes/MenuScene.ts`: menu
- `src/scenes/GameScene.ts`: partida, armas, inimigos, HUD, telas
- `src/game/upgrades.ts`: atributos, armas por nível e upgrades
- `src/game/save.ts`: save local do ouro
