import type * as Phaser from 'phaser';

/**
 * Captcha do Cloudflare Turnstile no login, cadastro e "esqueci minha senha" (barra robôs criando contas).
 * Só liga com VITE_TURNSTILE_SITE_KEY no .env E o captcha ativado no Supabase (Authentication > Attack Protection).
 * Na maioria das vezes é invisível: só aparece uma caixinha se o Cloudflare desconfiar.
 */

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
export const CAPTCHA_ENABLED = !!SITE_KEY;

interface Turnstile {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global { interface Window { turnstile?: Turnstile } }

let loading: Promise<void> | null = null;
function loadScript() {
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error('captcha')); };
    document.head.appendChild(s);
  });
  return loading;
}

export interface Captcha {
  /** Espera o token (até ~10 s). undefined = captcha desligado ou falhou. */
  token(): Promise<string | undefined>;
  /** Cada token vale uma vez: depois de cada tentativa, pede outro. */
  reset(): void;
}

/** Coloca o captcha na cena, centralizado em (x, y). */
export function captcha(scene: Phaser.Scene, x: number, y: number): Captcha {
  if (!SITE_KEY) return { token: async () => undefined, reset: () => undefined };
  const box = document.createElement('div');
  box.style.minHeight = '1px';
  scene.add.dom(x, y, box);
  let current: string | undefined;
  let waiters: ((t: string | undefined) => void)[] = [];
  let id: string | null = null;
  const give = (t: string | undefined) => { current = t; waiters.forEach((w) => w(t)); waiters = []; };

  void loadScript().then(() => {
    if (!box.isConnected || !window.turnstile) return;
    id = window.turnstile.render(box, {
      sitekey: SITE_KEY, appearance: 'interaction-only', theme: 'dark', language: 'pt-br',
      callback: (t: string) => give(t),
      'expired-callback': () => { current = undefined; },
      'error-callback': () => give(undefined),
    });
  }).catch(() => give(undefined));
  scene.events.once('shutdown', () => { if (id && window.turnstile) window.turnstile.remove(id); });

  return {
    token() {
      if (current) return Promise.resolve(current);
      return new Promise((resolve) => {
        waiters.push(resolve);
        setTimeout(() => resolve(current), 10_000);
      });
    },
    reset() {
      current = undefined;
      if (id && window.turnstile) window.turnstile.reset(id);
    },
  };
}
