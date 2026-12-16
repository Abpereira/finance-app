# Patrimônio | Gestão Financeira

Aplicação de gestão financeira familiar feita com Next.js, React e TypeScript.

## Supabase

O aplicativo oferece cadastro e login por e-mail/senha e salva os dados no Supabase. O estado financeiro atual é salvo como um documento JSONB por família em `household_finance_data`, protegido por RLS; as tabelas normalizadas da primeira migration são a base para uma futura migração dos formulários para operações relacionais. Os dados antigos do `localStorage` não são importados nem apagados.

## Preparar o banco Supabase

1. A migration inicial [`supabase/migrations/20261216000000_initial_finance_schema.sql`](./supabase/migrations/20261216000000_initial_finance_schema.sql) cria perfis, famílias, tabelas financeiras e políticas RLS.
2. Execute também [`supabase/migrations/20261216010000_household_finance_data.sql`](./supabase/migrations/20261216010000_household_finance_data.sql) no SQL Editor. Essa tabela é usada pelo aplicativo atual para salvar e carregar o documento financeiro da família.
3. Confirme no **Table Editor** a existência de `household_finance_data` e que RLS está habilitado.
4. Em **Authentication → Providers**, habilite Email. Em **URL Configuration**, autorize a URL local `http://localhost:3000/**` e o domínio publicado do aplicativo.

As migrations devem ser executadas uma única vez. Não apague tabelas existentes para reaplicá-las.

## Chaves e variáveis de ambiente

Para a aplicação cliente, use somente:

```env
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua_chave_publishable
```

Configure essas variáveis em **Vercel → Settings → Environment Variables** e em `.env.local` para desenvolvimento. Não compartilhe nem coloque `SUPABASE_SECRET_KEY` no navegador, no GitHub ou em variáveis `NEXT_PUBLIC_*`; essa chave privilegiada não é necessária para as operações protegidas por RLS.

Para desenvolvimento local, copie `.env.example` para `.env.local` e preencha os mesmos valores públicos configurados na Vercel. Depois de alterar variáveis no Vercel, gere um novo deploy.

## Desenvolvimento local

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

Crie uma conta pela tela do aplicativo ou entre com uma conta existente. O trigger da migration inicial cria a família e as categorias para cada novo usuário do Supabase Auth.

## Verificações

```bash
npm run lint
npm run build
```
