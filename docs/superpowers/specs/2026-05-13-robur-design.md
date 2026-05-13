# ROBUR — Spec de Design

**Data:** 2026-05-13  
**Projeto:** App Treino ROBUR  
**Stack:** React + TypeScript + Vite + Tailwind CSS  
**Deploy:** Vercel (estático)

---

## 1. Visão Geral

App de acompanhamento de treino para uso mobile-first. Dois usuários (Marco + colega) usam o app de forma independente no próprio celular, seguindo o mesmo protocolo de 12 semanas. O estado de semana e treinos concluídos é salvo no `localStorage` do dispositivo de cada um.

---

## 2. Nome e Identidade

- **Nome:** ROBUR (latim → força bruta / carvalho)
- **Slogan visual:** Periodização Linear · 12 Semanas
- **Tipografia display:** Bebas Neue
- **Tipografia corpo:** Inter

---

## 3. Design System

### Paleta
| Token | Hex | Uso |
|-------|-----|-----|
| `--black` | `#080809` | Background raiz |
| `--s900` | `#0D0D0F` | Surface principal |
| `--s800` | `#111114` | Header, sidebar |
| `--s700` | `#18181C` | Cards internos |
| `--s600` | `#1E1E24` | Bordas, divisores |
| `--s500` | `#26262E` | Bordas hover |
| `--red` | `#DC2626` | Brand / ação primária |
| `--red-dim` | `#991B1B` | Bordas accent |
| `--red-glow` | `rgba(220,38,38,.15)` | Sombra/glow |
| `--white` | `#FFFFFF` | Texto primário |
| `--g300` | `#D1D5DB` | Texto secundário |
| `--g400` | `#9CA3AF` | Texto terciário |
| `--g600` | `#4B5563` | Labels, placeholders |

### Tipografia
- **Display (logo, números grandes):** Bebas Neue
- **Todo o resto:** Inter (300/400/500/600/700)
- **Labels uppercase:** 9–10px, weight 700, letter-spacing 0.18–0.22em

---

## 4. Layout Mobile-First

### Estrutura de tela (top → bottom)
1. **Status bar** — simulada no mockup, nativa no dispositivo
2. **App Header** — logo ROBUR + semana atual + fase (sticky)
3. **Week Strip** — scroll horizontal com pills S01–S12 (sticky abaixo do header)
4. **Workout Tabs** — A / B / C / D com scroll horizontal
5. **Prescription Bar** — descanso, progressão, fase da semana
6. **Timer Card** — countdown clicável (botão ▶)
7. **Exercise List** — exercícios com checkbox por série
8. **Note Strip** — observações da semana
9. **Sticky Bottom** — botão "Concluir Treino X"

---

## 5. Periodização — 12 Semanas

| Semana | Fase | Descanso |
|--------|------|----------|
| 1 | Domínio | 1:00 |
| 2 | Base | 1:00 |
| 3 | Base | 1:15 |
| 4 | Força | 1:30 |
| 5 | Força | 1:45 |
| 6 | Recuperação | 1:00 |
| 7 | Base | 1:15 |
| 8 | Base | 1:30 |
| 9 | Força | 1:45 |
| 10 | Base | 1:30 |
| 11 | Base | 1:45 |
| 12 | Força | 2:00 |

> Reps são fixas por exercício (ver seção 6). Progressão semanal: +1kg ou +1rep (1%–2,5%/semana).

---

## 6. Treinos

### Treino A — Upper (Peito, Costas, Ombro, Bíceps, Tríceps)
| # | Exercício | Séries | Reps | Nota |
|---|-----------|--------|------|------|
| 1 | Supino Reto | 3 | 6 | Rest-pause na última (blocos de 2) |
| 2 | Remada Curvada | 3 | 8 | — |
| 3 | Desenvolvimento c/ Halteres | 2 | 8 | — |
| 4 | Barra Fixa | 2 | Falha | — |
| 5 | Crucifixo + Tríceps Corda | 2 | 10 | Contração total |
| 6 | Rosca Direta Barra W | 3 | 10 | — |
| 7 | Rosca Scott na Máquina | 2 | 6 | — |

### Treino B — Lower (Quadríceps, Posterior, Panturrilha)
| # | Exercício | Séries | Reps | Nota |
|---|-----------|--------|------|------|
| 1 | Agachamento Livre | 4 | 6–8 | — |
| 2 | RDL | 2 | 6–8 | — |
| 3 | Búlgaro | 2 | 6–8 | — |
| 4 | Cadeira Extensora | 2 | 8–10 | — |
| 5 | Cadeira Flexora | 3 | 8 | — |
| 6 | Panturrilha em Pé | 2 | 10 | — |

### Treino C — Upper+ (Peito, Costas, Ombro, Bíceps, Tríceps)
| # | Exercício | Séries | Reps | Nota |
|---|-----------|--------|------|------|
| 1 | Supino Inclinado c/ Barra | 3 | 6–8 | — |
| 2 | Remada Serrote | 3 | 10 | Estímulo balestrin |
| 3 | Elevação Lateral Sentado | 2 | 8–10 | Drop-set mecânico |
| 4 | Puxada na Máquina | 3 | 6–10 | — |
| 5 | Rosca Martelo Bilateral | 2 | 8–10 | Drop mecânico → uni |
| 6 | Tríceps c/ Corda | 2 | 6 | — |

### Treino D — Lower+ (Posterior, Quadríceps, Panturrilha)
| # | Exercício | Séries | Reps | Nota |
|---|-----------|--------|------|------|
| 1 | Levantamento Terra Tradicional | 2 | 4–6 | — |
| 2 | Agachamento no Smith | 3 | 6–8 | — |
| 3 | Abdutora + Adutora | 2 | 6–10 | — |
| 4 | Cadeira Flexora | 3 | 6–10 | — |
| 5 | Stiff | 3 | 10 | — |
| 6 | Panturrilha Sentado | 3 | 10 | — |

---

## 7. Funcionalidades

### 7.1 Seletor de Semana
- Strip horizontal com scroll, pills S01–S12
- Cada pill exibe: número + fase (Domínio / Base / Força / Recup.)
- Semana selecionada: highlight vermelho
- Semanas com todos os treinos concluídos: opacidade reduzida + ✓ implícito
- Estado salvo em `localStorage`

### 7.2 Seletor de Treino (Tabs A/B/C/D)
- Scroll horizontal
- Tab ativa: fundo vermelho
- Tab concluída na semana atual: badge ✓ no canto

### 7.3 Prescription Bar
- Exibe para a semana selecionada: fase, descanso e progressão (+1kg ou +1rep)
- Reps não aparecem aqui — são por exercício na tabela abaixo
- Valores derivados do array `PERIODIZATION`

### 7.4 Timer de Descanso
- Card clicável com botão ▶
- Ao tocar ▶: inicia countdown regressivo baseado no tempo de descanso da semana atual
- Exibe MM:SS em tempo real
- Ao zerar: vibração (se disponível) + indicador visual
- Botão vira ■ (parar) durante a contagem
- Pode ser reiniciado tocando novamente

### 7.5 Exercise List
- Um checkbox por exercício (não por série — simplificado)
- Botão "Concluir Treino" fica ativo sempre — checar exercícios é opcional

### 7.6 Concluir Treino
- Botão sticky no rodapé
- Ao tocar: salva `{ week, workout, completedAt }` no `localStorage`
- Tab do treino ganha badge ✓
- Não é possível "desconcluir" — apenas registra

### 7.7 Persistência (localStorage)
```
robur_state = {
  currentWeek: number,           // semana selecionada
  completed: {                   // treinos concluídos
    "3-A": "2026-05-13T...",
    "3-B": "2026-05-14T...",
  }
}
```

---

## 8. Observações Globais

- 20min cardio diário (exibido no note strip)
- Progressão: +1kg ou +1rep por semana
- Descanso começa em 1min, sobe até 2min conforme fase
- App é responsivo mas otimizado para mobile (390px+)
- Deploy estático no Vercel — sem backend, sem autenticação

---

## 9. Stack Técnica

- **Framework:** React 18 + TypeScript
- **Build:** Vite
- **Estilos:** Tailwind CSS v4 (config via CSS `@theme`)
- **Animações:** Motion (Framer Motion)
- **Fontes:** Google Fonts (Bebas Neue + Inter)
- **Persistência:** localStorage
- **Deploy:** Vercel (static)
