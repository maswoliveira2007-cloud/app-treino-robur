# ROBUR v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar o ROBUR mobile-first aprovado no Figma, com quatro treinos, ciclo de 12 semanas, registro individual por série, temas claro/escuro, cronômetro, evolução e regras de desbloqueio.

**Architecture:** Dados e regras puras ficam em `src/domain.ts`; persistência versionada em `src/storage.ts`; componentes React em `src/App.tsx`; o tema é aplicado por `data-theme` e tokens CSS em `src/index.css`. A primeira versão usa `localStorage`, mantendo um contrato simples para futura troca por API.

**Tech Stack:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS 4, Lucide React, Node test runner via `tsx --test`.

## Global Constraints

- Mobile-first em 390 × 844 px, funcional de 375 px a desktop.
- Domínio: semanas 1–4, 2 séries, 6–10 repetições, 1–2 RIR.
- Força: semanas 5–10, 1 série, 4–6 repetições, 1 RIR.
- Recuperação: semanas 11–12, 1 série, 10–12 repetições, 3–4 RIR, 120 s.
- Carga e repetições são registradas por série individual.
- Exercício, treino e semana só concluem quando todas as dependências anteriores estiverem concluídas.
- GIF ou demonstração animada deve ocupar espaço estável e ter alternativa textual.
- Claro = Precisão branca; escuro = Vertente 2; preferência persistida.
- Preservar os ícones vetoriais anteriores de Hoje, Semanas e Evolução.

## Task 1: Regras de domínio e dados do programa

**Files:** `src/domain.test.ts`, `src/domain.ts`, `package.json`

- [ ] Escrever testes falhando para periodização, número de séries, desbloqueio de semana, conclusão de exercício e pontuação muscular.
- [ ] Executar `npm test` e confirmar falha pela ausência das regras.
- [ ] Implementar os quatro treinos e funções puras mínimas.
- [ ] Executar `npm test` e confirmar todos os testes verdes.

## Task 2: Persistência versionada e tema

**Files:** `src/storage.test.ts`, `src/storage.ts`, `src/theme.ts`

- [ ] Escrever testes falhando para estado inicial, dados inválidos e migração segura.
- [ ] Executar os testes e confirmar a falha esperada.
- [ ] Implementar o repositório local versionado e a preferência de tema independente.
- [ ] Executar os testes e confirmar estado verde.

## Task 3: Interface e fluxo principal

**Files:** `src/App.tsx`, `src/index.css`

- [ ] Implementar a navegação Hoje/Semanas/Evolução com os ícones anteriores.
- [ ] Implementar seletor Claro/Escuro, cards, cronômetro e estados bloqueados.
- [ ] Implementar exercício expandido com instruções, área de GIF e inputs por série.
- [ ] Implementar conclusão progressiva de exercício, treino e semana.

## Task 4: Evolução e anatomia

**Files:** `src/App.tsx`, `src/index.css`, `src/assets/muscle-map.tsx`

- [ ] Implementar mapa frontal/posterior segmentado com legenda numérica.
- [ ] Implementar seletor de exercício e gráfico SVG de evolução de carga.
- [ ] Garantir alternativa textual e navegação por teclado.

## Task 5: Verificação

**Files:** arquivos anteriores

- [ ] Executar `npm test`, `npm run lint` e `npm run build`.
- [ ] Inspecionar a aplicação no navegador em tema claro e escuro.
- [ ] Verificar larguras 375, 390 e 430 px, foco, labels e ausência de scroll horizontal.
- [ ] Comparar visualmente com a prancha aprovada no Figma.
