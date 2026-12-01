import type * as Phaser from 'phaser';
import { cloudState, onCloudState, online, type CloudState } from '../game/economy';
import { COLORS, label, Z } from './ui';

// função (e não constante): ui.ts e este arquivo se importam, COLORS só existe depois de carregar
const text = (): Record<CloudState, [string, string]> => ({
  ok: ['☁️ Progresso salvo', COLORS.sub],
  saving: ['☁️ Salvando...', COLORS.sub],
  offline: ['⚠️ Sem conexão: progresso guardado, envia quando voltar', '#ff9ab0'],
});

/** Aviso fixo no canto inferior direito (só com conta): salvo, salvando ou sem conexão. */
export function cloudBadge(scene: Phaser.Scene) {
  if (!online()) return;
  const t = label(scene, 0, 0, '', 15, COLORS.sub, '500').setOrigin(1, 0.5).setScrollFactor(0).setDepth(Z.hud + 2);
  const place = () => t.setPosition(scene.scale.width - 22, scene.scale.height - 26);
  const paint = (s: CloudState) => { if (t.active) t.setText(text()[s][0]).setColor(text()[s][1]).setAlpha(s === 'ok' ? 0.7 : 1); };
  place();
  paint(cloudState());
  const off = onCloudState(paint);
  scene.events.once('shutdown', () => off());
}
