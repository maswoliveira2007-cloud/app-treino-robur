# ROBUR sem login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Abrir o ROBUR diretamente e manter treino, progresso e orientação Jobs isolados no armazenamento local de cada navegador.

**Architecture:** A raiz React deixará de montar o provedor de autenticação, e `App` voltará a ser o único controlador do estado do treino. A persistência usará a chave local sem usuário, com uma migração conservadora que só copia um cache autenticado quando existe exatamente um candidato. O Jobs consultará um seletor puro sobre o histórico local, sem Supabase.

**Tech Stack:** React 19, TypeScript 5.8, Vite 6, Node test runner via `tsx` e `localStorage` do navegador.

## Global Constraints

- Não exibir nem exigir login.
- Não realizar leitura, gravação ou sincronização de treino pelo Supabase.
- Nunca combinar históricos locais pertencentes a usuários diferentes.
- Preservar Hoje, Semanas, Evolução, GIFs, temas claro/escuro e sugestões Jobs.
- Não apagar dados existentes no Supabase nem chaves locais antigas.
- Preservar alterações locais preexistentes e não relacionadas fora dos commits.

---

### Task 1: Migração local conservadora

**Files:**
- Modify: `src/storage.test.ts`
- Modify: `src/storage.ts`

**Interfaces:**
- Consumes: `STORAGE_KEY`, `LEGACY_STORAGE_KEY`, `storageKeyForUser(userId)` e `parseStoredState(raw)` existentes.
- Produces: `loadTrainingState()` selecionando apenas o estado do aparelho e `saveTrainingState(state)` gravando na chave local principal.

- [ ] **Step 1: Escrever testes que falham para os três caminhos de migração**

Adicionar um armazenamento falso enumerável e testes equivalentes a:

```ts
test('migra o único cache autenticado sem apagar a origem', () => {
  const state = { ...createInitialState(NOW, ids('cycle-a')), currentWeek: 4 };
  const storage = installStorage([[storageKeyForUser('user-a'), JSON.stringify(state)]]);
  assert.equal(loadTrainingState().currentWeek, 4);
  assert.ok(storage.has(STORAGE_KEY));
  assert.ok(storage.has(storageKeyForUser('user-a')));
});

test('não combina nem escolhe entre múltiplos caches autenticados', () => {
  const storage = installStorage([
    [storageKeyForUser('user-a'), JSON.stringify({ ...createInitialState(NOW, ids('a')), currentWeek: 4 })],
    [storageKeyForUser('user-b'), JSON.stringify({ ...createInitialState(NOW, ids('b')), currentWeek: 2 })],
  ]);
  assert.equal(loadTrainingState().currentWeek, 1);
  assert.equal(storage.has(STORAGE_KEY), false);
});

test('prefere o estado local principal a caches autenticados', () => {
  installStorage([
    [STORAGE_KEY, JSON.stringify({ ...createInitialState(NOW, ids('device')), currentWeek: 6 })],
    [storageKeyForUser('user-a'), JSON.stringify({ ...createInitialState(NOW, ids('user')), currentWeek: 3 })],
  ]);
  assert.equal(loadTrainingState().currentWeek, 6);
});
```

- [ ] **Step 2: Executar os testes e confirmar RED**

Run: `npm test -- src/storage.test.ts`

Expected: FAIL nos casos de migração única e proteção contra múltiplos caches, porque a versão atual só procura cache autenticado quando recebe `userId`.

- [ ] **Step 3: Implementar a seleção e cópia segura**

Em `src/storage.ts`, enumerar apenas chaves cujo prefixo seja `${STORAGE_KEY}:`. Sem estado principal ou legado, copiar para `STORAGE_KEY` somente quando a enumeração resultar em exatamente uma chave:

```ts
function scopedTrainingKeys(storage: Storage): string[] {
  const prefix = `${STORAGE_KEY}:`;
  return Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter((key): key is string => Boolean(key?.startsWith(prefix)));
}

export function loadTrainingState(userId?: string): RoburState {
  if (typeof localStorage === 'undefined') return createInitialState();
  if (userId) return loadScopedTrainingState(userId);
  const localRaw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
  if (localRaw) return parseStoredState(localRaw);
  const candidates = scopedTrainingKeys(localStorage);
  if (candidates.length !== 1) return createInitialState();
  const migrated = parseStoredState(localStorage.getItem(candidates[0]));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
  return migrated;
}
```

Manter o caminho com `userId` apenas para compatibilidade dos módulos antigos que deixarão de ser importados pela aplicação.

- [ ] **Step 4: Executar o teste focal e confirmar GREEN**

Run: `npm test -- src/storage.test.ts`

Expected: todos os testes de `storage.test.ts` passam.

- [ ] **Step 5: Commitar a migração local**

```bash
git add src/storage.ts src/storage.test.ts
git commit -m "feat: migrate training safely to device storage"
```

---

### Task 2: Histórico Jobs inteiramente local

**Files:**
- Create: `src/local-history.test.ts`
- Create: `src/local-history.ts`
- Modify: `src/components/LastPerformance.tsx`

**Interfaces:**
- Consumes: `RoburState`, `WORKOUTS` e `workoutKey(week, workoutId)`.
- Produces: `getLocalLastPerformance(state, exerciseId, beforeWeek): LocalLastPerformance | null`, com `sets: Array<{ load: number; reps: number; setNumber: number }>`.

- [ ] **Step 1: Escrever testes que falham para a última execução local**

Criar `src/local-history.test.ts` com estados contendo o mesmo exercício nas semanas 1 e 2:

```ts
test('retorna as séries válidas da semana concluída mais recente', () => {
  const result = getLocalLastPerformance(stateWithWeeksOneAndTwo, 'barra-fixa', 3);
  assert.equal(result?.week, 2);
  assert.deepEqual(result?.sets, [
    { load: 50, reps: 10, setNumber: 1 },
    { load: 50, reps: 9, setNumber: 2 },
  ]);
});

test('ignora treino não concluído e semana atual', () => {
  assert.equal(getLocalLastPerformance(incompleteState, 'barra-fixa', 2), null);
});
```

- [ ] **Step 2: Executar os testes e confirmar RED**

Run: `npm test -- src/local-history.test.ts`

Expected: FAIL porque `src/local-history.ts` e `getLocalLastPerformance` ainda não existem.

- [ ] **Step 3: Implementar o seletor local mínimo**

Criar tipos locais e percorrer semanas anteriores da mais recente para a mais antiga:

```ts
export function getLocalLastPerformance(state: RoburState, exerciseId: string, beforeWeek: number): LocalLastPerformance | null {
  for (let week = beforeWeek - 1; week >= 1; week -= 1) {
    for (const workout of WORKOUTS) {
      if (!workout.exercises.some(exercise => exercise.id === exerciseId)) continue;
      const session = state.workouts[workoutKey(week, workout.id)];
      if (!session?.completedAt) continue;
      const sets = (session.exercises[exerciseId]?.sets ?? []).flatMap((set, index) =>
        set.completed && set.load !== null && set.reps !== null
          ? [{ load: set.load, reps: set.reps, setNumber: index + 1 }]
          : [],
      );
      if (sets.length) return { sessionId: session.id, completedAt: session.completedAt, week, sets };
    }
  }
  return null;
}
```

Em `LastPerformance`, remover `supabase`, `createTrainingRepository`, estado assíncrono e `userId`; receber `training: RoburState` e calcular `previous` com `useMemo`.

- [ ] **Step 4: Executar os testes focalizados e confirmar GREEN**

Run: `npm test -- src/local-history.test.ts src/progression.test.ts`

Expected: testes do histórico e das sugestões de carga passam.

- [ ] **Step 5: Commitar Jobs local**

```bash
git add src/local-history.ts src/local-history.test.ts src/components/LastPerformance.tsx
git commit -m "feat: calculate Jobs suggestions from local history"
```

---

### Task 3: Remover o bloqueio de autenticação e a sincronização da interface

**Files:**
- Modify: `src/main.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `loadTrainingState()`, `saveTrainingState(state)` e `getLocalLastPerformance` através de `LastPerformance`.
- Produces: aplicação editável que abre diretamente, sem `AuthProvider`, `useAuth`, `ProfileMenu`, `AdminPanel` ou `useTrainingSync` no caminho de execução.

- [ ] **Step 1: Criar uma verificação estática que falha antes da remoção**

Run:

```bash
! rg -n "AuthProvider|useAuth|ProfileMenu|AdminPanel|useTrainingSync|syncLabel" src/main.tsx src/App.tsx
```

Expected: FAIL porque os imports e usos de autenticação/sincronização ainda estão presentes.

- [ ] **Step 2: Remover o gate e restaurar estado local editável**

Em `src/main.tsx`, montar `<App />` diretamente. Em `src/App.tsx`:

```ts
const [training, setTraining] = useState<RoburState>(loadTrainingState);
useEffect(() => { saveTrainingState(training); }, [training]);
```

Substituir cada `trainingSync.enqueueStateChange(updater)` por `setTraining(updater)`. Remover `profile`, `userId`, `readOnly`, status de sincronização, menu de perfil e painel administrativo. Passar `training={training}` ao `LastPerformance`. Manter todas as validações de séries, conclusão de treinos e desbloqueio de semanas.

- [ ] **Step 3: Confirmar ausência do fluxo antigo**

Run:

```bash
! rg -n "AuthProvider|useAuth|ProfileMenu|AdminPanel|useTrainingSync|syncLabel" src/main.tsx src/App.tsx
```

Expected: exit 0 e nenhuma ocorrência.

- [ ] **Step 4: Executar testes, tipos e build**

Run: `npm test && npm run lint && npm run build`

Expected: todos os testes passam, TypeScript retorna exit 0 e Vite produz `dist/` sem erro.

- [ ] **Step 5: Commitar o acesso direto**

```bash
git add src/main.tsx src/App.tsx
git commit -m "feat: restore direct local training access"
```

---

### Task 4: Auditoria final e integração segura

**Files:**
- Verify: `src/main.tsx`
- Verify: `src/App.tsx`
- Verify: `src/storage.ts`
- Verify: `src/local-history.ts`
- Verify: `docs/superpowers/specs/2026-09-15-robur-sem-login-design.md`

**Interfaces:**
- Consumes: todos os resultados das Tasks 1–3.
- Produces: branch verificável e pronta para ser integrada em `main` sem alterações não relacionadas.

- [ ] **Step 1: Conferir o diff contra a especificação**

Run: `git diff 745d892...HEAD -- src/main.tsx src/App.tsx src/storage.ts src/storage.test.ts src/local-history.ts src/local-history.test.ts src/components/LastPerformance.tsx`

Expected: apenas persistência local, histórico Jobs local e remoção do gate de autenticação no caminho de execução.

- [ ] **Step 2: Executar a verificação completa novamente**

Run: `npm test && npm run lint && npm run build`

Expected: zero falhas e build de produção concluído.

- [ ] **Step 3: Verificar o bundle contra referências ao endpoint Supabase**

Run: `! rg -n "supabase\.co|Entrar|Enviar link de acesso" dist`

Expected: exit 0 e nenhuma ocorrência no bundle publicado.

- [ ] **Step 4: Conferir histórico e árvore de trabalho**

Run: `git log --oneline 745d892..HEAD && git status --short`

Expected: commits exclusivos desta funcionalidade e árvore limpa no worktree isolado.

- [ ] **Step 5: Integrar os commits na branch principal e publicar**

Aplicar os commits da branch isolada em `main`, preservando `.gitignore`, `App.tsx`, `index.css` e `.superpowers/` preexistentes. Depois executar a verificação final em `main` e enviar `main` ao remoto configurado, permitindo o deploy automático da Vercel.
