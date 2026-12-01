import * as Phaser from 'phaser';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { TreeScene } from './scenes/TreeScene';
import { SelectScene } from './scenes/SelectScene';
import { StoreScene } from './scenes/StoreScene';
import { DailyScene } from './scenes/DailyScene';
import { PassScene } from './scenes/PassScene';
import { LoginScene } from './scenes/LoginScene';
import { ProfileScene } from './scenes/ProfileScene';
import { FriendsScene } from './scenes/FriendsScene';
import { RankingScene } from './scenes/RankingScene';
import { sound } from './audio/sound';
import { IS_TOUCH } from './ui/ui';

if (import.meta.env.DEV) (window as unknown as { __sound: typeof sound }).__sound = sound; // inspeção em testes

// o navegador só toca som depois da primeira interação
for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
  window.addEventListener(ev, () => sound.unlock(), { capture: true });
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#0b1a14',
  antialias: true,
  audio: { noAudio: true }, // usamos nosso próprio sintetizador (src/audio/sound.ts)
  // ?bg = só para testes automatizados: continua rodando com a aba escondida
  ...(new URLSearchParams(location.search).has('bg') ? { disableVisibilityChange: true, fps: { forceSetTimeOut: true, target: 60 } } : {}),
  scale: {
    // EXPAND: ocupa a janela inteira (sem faixas pretas); 1280×720 é a área mínima garantida
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  scene: [BootScene, MenuScene, SelectScene, GameScene, TreeScene, StoreScene, DailyScene, PassScene, LoginScene, ProfileScene, FriendsScene, RankingScene],
  dom: { createContainer: true },
});
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game; // inspeção em testes

// App instalável (ícone na tela do celular) e funcionamento offline
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined));
}

// Celular: tela cheia + trava na horizontal (Android/Chrome deixa; no iPhone a pessoa gira o aparelho)
type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };
const canLock = !!document.documentElement.requestFullscreen && typeof (screen.orientation as LockableOrientation | undefined)?.lock === 'function';
async function goLandscape() {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as LockableOrientation).lock?.('landscape');
  } catch { /* navegador não deixou: fica o aviso de girar */ }
}
const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
if (IS_TOUCH) {
  // botão na tela "gire o celular": um toque e o jogo já vira
  const rotate = document.getElementById('rotate');
  if (canLock) rotate?.classList.add('can-lock');
  else { const hint = document.getElementById('rotate-hint'); if (hint) hint.textContent = 'Gire o celular para jogar'; }
  document.getElementById('go-landscape')?.addEventListener('click', () => void goLandscape());
  // no primeiro toque no jogo também entra em tela cheia na horizontal
  if (!standalone) window.addEventListener('touchend', () => { if (!document.fullscreenElement) void goLandscape(); }, { once: true });
}
// testes: os mesmos módulos que o jogo usa (só em desenvolvimento)
if (import.meta.env.DEV) {
  void Promise.all([import('./game/auth'), import('./game/save')]).then(([auth, save]) => {
    Object.assign(window, { __auth: auth, __save: save });
  });
}

// Monitoramento de erros: só com VITE_SENTRY_DSN no .env (arquivo separado, não pesa para quem não usa)
const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;
if (SENTRY_DSN) {
  void import('./monitor').then(({ startMonitor }) => startMonitor(SENTRY_DSN)).catch(() => undefined);
}
