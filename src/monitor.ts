import * as Sentry from '@sentry/browser';

/**
 * Monitoramento de erros (Sentry): quando o jogo quebra no aparelho de alguém, o erro chega no painel.
 * Carregado só quando existe VITE_SENTRY_DSN (ver main.ts), num arquivo separado.
 * Privacidade: não manda e-mail nem textos digitados; só o id da conta (número aleatório).
 * No painel do Sentry, ligue "Prevent Storing of IP Addresses" (Security & Privacy do projeto).
 */
export function startMonitor(dsn: string) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    release: import.meta.env.VITE_RELEASE as string | undefined,
    tracesSampleRate: 0, // só erros (mais barato)
    beforeSend(event) {
      // tira e-mails que apareçam em mensagens de erro
      const scrub = (s?: string) => s?.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]');
      if (event.message) event.message = scrub(event.message);
      event.exception?.values?.forEach((v) => { v.value = scrub(v.value); });
      if (event.user) event.user = { id: event.user.id };
      return event;
    },
  });
}

/** Liga o erro à conta (só o id), para ver se o problema é de uma pessoa ou de todo mundo. */
export function setMonitorUser(id: string | null) {
  Sentry.setUser(id ? { id } : null);
}
