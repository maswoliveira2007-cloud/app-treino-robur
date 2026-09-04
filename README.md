# ROBUR

Aplicativo mobile-first para um ciclo avançado de treino com baixo volume e alta intensidade. Inclui quatro treinos semanais, periodização de 12 semanas, registro por série, cronômetro, mapa muscular, evolução de carga e tema claro/escuro.

## Recursos de conta

- acesso privado por convite;
- login por link mágico e Google OAuth quando configurado;
- administrador, atleta e visitante somente leitura;
- dados isolados por usuário com Row Level Security;
- cache offline e sincronização idempotente;
- última execução, **Usar novamente** e sugestão conservadora de carga.

## Desenvolvimento

Requer Node.js. Copie `.env.example` para `.env.local` e preencha as duas variáveis públicas do projeto Supabase.

```bash
npm install
npm run dev
```

Verificações:

```bash
npm test
npm run lint
npm run build
```

As migrações e a Edge Function ficam em `supabase/`. Consulte [docs/supabase-operations.md](docs/supabase-operations.md) para convites, recuperação offline, rotação de chaves e publicação.
