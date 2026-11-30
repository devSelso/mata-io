import * as Phaser from 'phaser';
import { sound } from '../audio/sound';
import { button, COLORS, label, panel } from '../ui/ui';
import { getSave, hasPurchase, markAd } from './save';

/**
 * Anúncios.
 * - Recompensado (opcional): reviver uma vez por partida e dobrar o ouro no fim.
 * - Intervalo: ao sair da tela de fim/pausa, no máximo 1 a cada 90 s. Some com "Sem anúncios".
 * Nunca no meio da ação, nunca em cima do jogo enquanto se joga.
 *
 * HOJE: modo de teste (tela simulada, nada é exibido de verdade).
 * PRODUÇÃO: trocar `play()` pelo SDK do portal:
 *   CrazyGames: window.CrazyGames.SDK.ad.requestAd('midgame' | 'rewarded', callbacks)
 *   Poki:       PokiSDK.commercialBreak() / PokiSDK.rewardedBreak()
 *   Site próprio: Google H5 Games Ads (adBreak({ type: 'next' | 'reward' }))
 */

export const ADS_MODE: 'test' | 'crazygames' | 'poki' | 'adsense' = 'test';
const INTERSTITIAL_GAP_MS = 90_000;

export function adsRemoved() {
  return hasPurchase('noads');
}

/** Anúncio recompensado: devolve true se assistiu até o fim. */
export function showRewarded(scene: Phaser.Scene): Promise<boolean> {
  return play(scene, 'rewarded');
}

/** Intervalo entre partidas, respeitando o limite de frequência e a compra "Sem anúncios". */
export async function maybeInterstitial(scene: Phaser.Scene): Promise<void> {
  if (adsRemoved()) return;
  if (Date.now() - getSave().lastAd < INTERSTITIAL_GAP_MS) return;
  await play(scene, 'interstitial');
}

function play(scene: Phaser.Scene, kind: 'rewarded' | 'interstitial'): Promise<boolean> {
  return new Promise((resolve) => {
    const { width: W, height: H } = scene.scale;
    const D = 50000;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const fix = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d = 1) => {
      objs.push(o);
      return o.setScrollFactor(0).setDepth(D + d);
    };
    sound.duck(true);

    fix(scene.add.rectangle(0, 0, W, H, 0x000000, 0.92).setOrigin(0), 0).setInteractive();
    fix(panel(scene, W / 2, H / 2, 640, 360, { radius: 24, color: 0x111820, stroke: 0x5a6a7a }));
    fix(label(scene, W / 2, H / 2 - 120, '📺', 64).setOrigin(0.5), 2);
    fix(label(scene, W / 2, H / 2 - 40, kind === 'rewarded' ? 'Anúncio com recompensa' : 'Anúncio', 30, '#ffffff', '700').setOrigin(0.5), 2);
    fix(label(scene, W / 2, H / 2 + 2, 'MODO DE TESTE: aqui entra o anúncio do portal.', 16, '#ffb36b', '600').setOrigin(0.5), 2);
    const count = fix(label(scene, W / 2, H / 2 + 50, '', 22, COLORS.sub, '600').setOrigin(0.5), 2);

    const secs = kind === 'rewarded' ? 5 : 3;
    let left = secs;
    const finish = (ok: boolean) => {
      timer.remove();
      objs.forEach((o) => o.destroy());
      sound.duck(false);
      if (ok || kind === 'interstitial') markAd();
      resolve(ok);
    };
    const tick = () => {
      count.setText(left > 0 ? `${left}s` : kind === 'rewarded' ? '✓ Recompensa liberada' : '');
    };
    const done = button(scene, W / 2, H / 2 + 120, 240, 52, kind === 'rewarded' ? 'Pegar recompensa' : 'Pular ▶', () => finish(true), {
      fixed: true, depth: D + 3, size: 20,
    });
    done.setEnabled(false);
    objs.push(...done.objects);
    if (kind === 'rewarded') {
      const quit = button(scene, W / 2 + 280, H / 2 - 150, 44, 44, '✕', () => finish(false), { fixed: true, depth: D + 3, color: COLORS.gray, size: 18 });
      objs.push(...quit.objects);
    }
    tick();
    const timer = scene.time.addEvent({
      delay: 1000, repeat: secs - 1, callback: () => {
        left--;
        tick();
        if (left <= 0) done.setEnabled(true);
      },
    });
  });
}
