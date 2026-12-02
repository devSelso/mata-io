# Configurar o servidor para lançar

Passo a passo do que precisa ser ligado nos painéis (Supabase, Cloudflare, Resend e Sentry).
O código do jogo já está pronto para tudo isto; cada item só funciona depois de configurado.
Os nomes dos menus podem mudar um pouco com o tempo.

## 1. Banco de dados (obrigatório)

No Supabase, **SQL Editor**, rode os arquivos inteiros, nesta ordem:

1. `supabase/schema.sql`
2. `supabase/economia.sql`

Os dois podem ser rodados de novo sempre que mudarem.

Compras: enquanto `app_config.payments_mode` for `test`, o checkout simulado entrega os produtos.
Quando o Mercado Pago estiver ligado, troque para `live` (no SQL Editor):

```sql
update public.app_config set value = 'live' where key = 'payments_mode';
```

## 2. E-mail próprio (obrigatório antes de abrir para o público)

O e-mail padrão do Supabase é só para testes: manda pouquíssimos e-mails por hora e pode
entregar apenas para e-mails da sua equipe. Sem um e-mail próprio, confirmação de conta e
"esqueci minha senha" não chegam para os jogadores.

1. Crie uma conta no [Resend](https://resend.com) (grátis: 3.000 e-mails por mês, 100 por dia).
2. Adicione e verifique o seu domínio (eles mostram os registros DNS para copiar).
3. Crie uma API key.
4. No Supabase: **Authentication > Emails > SMTP Settings**, ligue o SMTP próprio:
   - Host `smtp.resend.com`, porta `465`, usuário `resend`, senha = a API key
   - Remetente: algo como `nao-responda@seudominio.com.br`, nome `Lendas da Mata`
5. Em **Authentication > Rate Limits**, suba o limite de e-mails por hora (ex.: 100).
6. Em **Authentication > Emails > Templates**, traduza os textos de confirmação e de senha.

## 3. Confirmação de e-mail e senhas

Em **Authentication > Sign In / Providers > Email**:

- **Confirm email**: ligado (impede criar conta com o e-mail de outra pessoa). Ligue só depois do item 2.
- **Minimum password length**: `8` (o jogo já pede 8 no cadastro).
- **Leaked password protection** (recurso do plano Pro): recusa senhas que já vazaram na internet.

Em **Authentication > URL Configuration**:

- **Site URL**: o endereço do site publicado (ex.: `https://lendasdamata.com.br`).
- **Redirect URLs**: o mesmo endereço e `http://localhost:5173` para testes.
  Os links de confirmação e de senha nova voltam para esses endereços.

O link de "esqueci minha senha" abre o jogo direto na tela **Criar senha nova**.

## 4. Captcha contra robôs (recomendado)

Barra scripts criando contas em massa. Na maioria das vezes o jogador nem vê; só aparece
uma caixinha quando o Cloudflare desconfia.

1. No [Cloudflare](https://dash.cloudflare.com), **Turnstile > Add widget** (grátis).
   - Hostnames: o domínio do site e `localhost`
   - Modo: **Managed**
2. Copie a **Site Key** para o `.env` (e para as variáveis do site publicado):
   `VITE_TURNSTILE_SITE_KEY=...`
3. Copie a **Secret Key** para o Supabase: **Authentication > Attack Protection**,
   ligue o captcha, escolha **Turnstile** e cole a chave secreta.

Ligue os dois juntos: com o captcha ativo no Supabase e sem a chave no jogo, ninguém consegue entrar.

## 5. Monitoramento de erros (recomendado)

Avisa quando o jogo quebra no aparelho de algum jogador.

1. Crie uma conta no [Sentry](https://sentry.io) (grátis: 5.000 erros por mês) e um projeto **Browser JavaScript**.
2. Copie o **DSN** (Project Settings > Client Keys) para o `.env`: `VITE_SENTRY_DSN=...`
3. Em **Project Settings > Security & Privacy**, ligue **Prevent Storing of IP Addresses** (LGPD).

O jogo manda só o erro e o id aleatório da conta, nunca e-mail ou senha.
Sem o DSN, o código do Sentry nem é baixado pelos jogadores.

## 6. Publicar o site (Vercel)

O código fica no GitHub (`devSelso/mata-io`); a cada `git push` na `main` a Vercel publica sozinha.

1. Em [vercel.com/new](https://vercel.com/new), entre com o GitHub e importe o repositório `mata-io`.
2. Configuração do build (a Vercel costuma detectar sozinha):
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Em **Environment Variables**, adicione as mesmas do `.env`:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e, se já tiver, `VITE_TURNSTILE_SITE_KEY` e `VITE_SENTRY_DSN`.
   Elas entram no jogo na hora do build: se mudar alguma depois, faça **Redeploy**.
4. **Deploy**. O site sai num endereço `https://mata-io.vercel.app` (ou parecido).
5. Volte ao item 3 deste guia e coloque esse endereço em **Site URL** e **Redirect URLs** do Supabase.
   No Turnstile (item 4), adicione o mesmo endereço em Hostnames.
6. Domínio próprio (opcional): **Settings > Domains** no projeto da Vercel.

Os cabeçalhos de segurança (bloqueio de scripts de fora, cache longo dos arquivos do jogo)
estão em `vercel.json` (e em `public/_headers`, caso um dia use o Cloudflare Pages).
Se adicionar um serviço novo (anúncios, analytics), o endereço dele precisa entrar no
`Content-Security-Policy` desses dois arquivos, senão o navegador bloqueia.

## 7. Limpeza antes do lançamento

- Apague as contas de teste (`teste_saci`, `teste_iara`, `teste_curupira`) em **Authentication > Users**.
- Confira que o `.env` não foi para o GitHub (ele está no `.gitignore`).
