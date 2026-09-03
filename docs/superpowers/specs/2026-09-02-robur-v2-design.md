# ROBUR v2 — design do produto

## Status e precedência

Esta especificação substitui `2026-09-02-interface-em-branco-design.md`. O objetivo deixou de ser apenas zerar a tela e passou a ser reconstruir integralmente o ROBUR como um rastreador mobile de treinamento avançado.

## Objetivo

Criar um site mobile-first de acompanhamento de treino com quatro sessões semanais, periodização de 12 semanas, registro individual de séries, cronômetro, execução ilustrada por GIF, progressão controlada e leitura visual da carga muscular.

A experiência deve seguir o princípio de simplicidade orientada à tarefa: ao abrir o produto, a pessoa identifica imediatamente o treino atual e a próxima ação. Detalhes aparecem progressivamente, somente no contexto em que são necessários.

## Público e plataforma

- Primeira versão para praticante avançado.
- Uso prioritário em smartphone; o frame de referência será 390 × 844 px.
- Desktop precisa permanecer funcional, sem receber uma composição exclusiva nesta etapa.
- Primeira versão sem conta e sem sincronização remota.
- A arquitetura de persistência deve permitir uma futura integração multiusuário por API.

## Direção visual

Nome: **Precisão branca**.

- Fundo branco quente e superfícies brancas.
- Texto grafite de alto contraste.
- Vermelho ROBUR como único destaque de ação, progresso e intensidade.
- Tipografia sans-serif moderna, com hierarquia forte e leitura confortável.
- Espaçamento generoso, cards com bordas discretas e cantos arredondados.
- Ícones vetoriais consistentes; não usar emojis como controles.
- Alvos de toque com no mínimo 44 × 44 px, foco visível e contraste WCAG AA.
- Microinterações entre 150 e 300 ms, respeitando `prefers-reduced-motion`.

### Temas selecionáveis

- O usuário pode alternar entre **Claro** e **Escuro** a qualquer momento.
- Claro usa a direção “Precisão branca” aprovada no Figma.
- Escuro usa a “Vertente 2”: fundo quase preto, superfícies grafite, bordas discretas e vermelho ROBUR como destaque.
- A preferência é persistida separadamente dos registros de treino e reaplicada antes da primeira pintura da página.
- Os dois temas preservam contraste WCAG AA, foco visível e o mesmo significado semântico das cores.
- A navegação inferior mantém os ícones vetoriais anteriores de Hoje, Semanas e Evolução; apenas suas cores respondem ao tema e ao estado ativo.

## Arquitetura de navegação

A navegação inferior contém três destinos persistentes:

1. **Hoje** — semana atual, fase, progresso e quatro treinos.
2. **Semanas** — periodização completa, estados bloqueado/atual/concluído e consulta ao histórico.
3. **Evolução** — mapa muscular, evolução de cargas e histórico por exercício.

### Hoje

- Exibe data, semana atual, fase, meta de repetições, RIR e progresso semanal.
- Destaca o treino previsto para o dia.
- Permite entrar em qualquer um dos quatro treinos desbloqueados.
- Mantém o conteúdo principal em uma única coluna.

### Detalhe do treino

- Cabeçalho com código, nome, fase, repetições, RIR, número de séries e progresso.
- Cronômetro de descanso sempre acessível.
- Lista compacta de exercícios.
- Cada exercício expande para mostrar GIF, instruções de execução e registros das séries.
- A carga e as repetições são registradas por série individual.
- O histórico da última sessão aparece como referência, sem preencher a sessão atual automaticamente.

### Semanas

- Mostra as 12 semanas em um único ciclo longo.
- Semanas futuras permanecem bloqueadas.
- Semanas anteriores podem ser consultadas sem alteração silenciosa dos registros.
- A próxima semana é liberada somente após a conclusão de A, B, C e D na semana atual.

### Evolução

- Modo **Mapa muscular** com vistas frontal e posterior.
- Modo **Evolução de carga** com seletor de exercício e gráfico de linha por sessão.
- O gráfico mostra maior carga da sessão, repetições correspondentes, fase, data e variação percentual.
- O histórico completo de séries fica disponível abaixo do gráfico.

## Treinos e agenda

### A — Posteriores — segunda-feira

1. Barra fixa
2. Puxada frontal — pegada pronada
3. Puxada na máquina — pegada supinada
4. Pulldown
5. Cadeira flexora
6. Stiff
7. Flexão nórdica

Cadeira flexora e stiff formam um bi-set, mas mantêm registros individuais.

### B — Peito e sinergistas — terça-feira

1. Supino inclinado com barra
2. Supino reto na máquina com anilhas
3. Crucifixo na máquina
4. Tríceps na polia com corda
5. Elevação lateral
6. Posterior de ombro

### C — Membros inferiores — quinta-feira

1. Cadeira flexora
2. Levantamento terra
3. Cadeira extensora
4. Agachamento frontal livre

### D — Costas e sinergistas — sexta-feira

1. Remada curvada no step com barra
2. Encolhimento de ombro com barra
3. Remada baixa
4. Rosca Scott na máquina
5. Rosca direta com barra W na polia

## Periodização

O programa usa um ciclo longo de 12 semanas:

| Semanas | Fase | Séries por exercício | Meta de repetições | Esforço | Descanso |
|---|---|---:|---:|---:|---:|
| 1–4 | Domínio | 2 | 6–10 | 1–2 RIR | 90 s isoladores; 120 s compostos |
| 5–10 | Força | 1 | 4–6 | 1 RIR | 120 s isoladores; 180 s compostos |
| 11–12 | Recuperação | 1 | 10–12 | 3–4 RIR | 120 s |

Séries de aquecimento e aproximação não entram no volume efetivo nem precisam ser registradas nesta primeira versão.

### Volume semanal

| Treino | Movimentos | Domínio | Força | Recuperação |
|---|---:|---:|---:|---:|
| A | 7 | 14 | 7 | 7 |
| B | 6 | 12 | 6 | 6 |
| C | 4 | 8 | 4 | 4 |
| D | 5 | 10 | 5 | 5 |
| Total | 22 | 44 | 22 | 22 |

### Regra de progressão

- O ROBUR sugere progressão quando todas as séries de um exercício atingem o topo da faixa mantendo o RIR da fase.
- A sugestão usa o próximo incremento disponível, priorizando aumentos menores para membros superiores.
- A sugestão nunca altera a carga automaticamente.
- Se o mínimo da faixa não for atingido, o produto orienta manter ou reduzir a carga na próxima sessão.
- A fase de Recuperação reduz carga, mantém 3–4 RIR e não gera sugestão de aumento.

## Cronômetro

- O tempo padrão é definido pela fase e pelo tipo do exercício.
- Ao concluir uma série, o cronômetro pode ser iniciado com uma ação direta.
- Pausar, reiniciar e adicionar tempo permanecem acessíveis.
- O cronômetro deve calcular o tempo restante por timestamp, evitando perda de precisão quando a aba fica em segundo plano.
- Vibração e som, se usados, dependem de permissão do dispositivo e terão alternativa visual.

## Regras de conclusão

- Uma série é válida com carga entre 0 e 999,5 kg e repetições entre 1 e 100; os campos aceitam decimais apenas para carga.
- Exercícios com peso corporal aceitam carga zero e apresentam o rótulo “Peso corporal”.
- Um exercício é concluído somente quando todas as séries previstas estão preenchidas e marcadas.
- O botão **Concluir treino** permanece desabilitado até todos os exercícios estarem concluídos.
- Uma semana é concluída somente quando os quatro treinos estão concluídos.
- A interface explica por que uma ação está bloqueada; cor não é o único indicador.

## GIFs e instruções

- Cada exercício terá um GIF demonstrativo sempre disponível.
- Os GIFs serão selecionados na web a partir de fontes com licença de reutilização compatível.
- Cada arquivo será baixado e versionado no projeto; não haverá hotlink como dependência de execução.
- A origem e a licença de cada arquivo serão registradas em um manifesto de ativos.
- O GIF terá texto alternativo e não será a única explicação do movimento.
- Cada exercício terá instruções curtas: preparação, execução, respiração e erros comuns.

## Mapa muscular

- A implementação usará um mapa SVG frontal e posterior com regiões endereçáveis.
- A referência visual é a imagem anatômica fornecida pelo usuário.
- A base funcional preferida é o projeto `Jsplice/MuscleMap`, licenciado sob MIT.
- Cada série concluída adiciona 1 ponto ao músculo principal e 0,5 ponto aos sinergistas.
- Os pontos da semana são normalizados em uma escala de 0 a 100 para o heatmap.
- Tocar em um músculo mostra exercícios, séries diretas e séries indiretas que contribuíram.
- Abaixo do mapa haverá uma lista numérica, garantindo leitura acessível sem depender apenas de cor.

## Modelo de dados

Entidades principais:

- `ProgramWeek`: número, fase, metas, estado e datas.
- `Workout`: código, dia, nome, exercícios e estado.
- `Exercise`: nome, tipo, músculos, GIF, instruções e prescrição.
- `SetLog`: carga, repetições, conclusão e timestamp.
- `WorkoutLog`: séries registradas, início, conclusão e duração.
- `ExerciseHistory`: sessões derivadas para o gráfico de carga.

A aplicação consumirá uma interface de repositório. A primeira implementação usa `localStorage`; uma implementação futura poderá usar API sem modificar os componentes de apresentação.

## Estados de erro e recuperação

- Dados locais inválidos são isolados e não derrubam a aplicação.
- Escritas no navegador retornam estado de sucesso ou erro para feedback visível.
- O usuário recebe confirmação antes de limpar registros concluídos.
- Recursos visuais mantêm dimensões reservadas para evitar deslocamento de layout.
- A tela preserva os campos enquanto o usuário navega dentro do treino.

## Figma

Será criado um arquivo chamado **ROBUR — Treino**.

O arquivo conterá:

- Foundations: cores, tipografia, espaçamento, raios e elevação.
- Componentes: botão, navegação inferior, card de semana, card de treino, card de exercício, campos de série, cronômetro, badge, progresso e seletor.
- Telas mobile: Hoje, Treino, Exercício expandido, Semanas, Evolução/Mapa e Evolução/Carga.
- Estados essenciais: padrão, concluído, bloqueado, ativo, erro e carregamento.

## Validação

- Testes de domínio para periodização, volume, desbloqueio e cálculos musculares.
- Testes de componentes para preenchimento e habilitação de ações.
- Build e verificação de tipos sem erros.
- Verificação visual em 390 × 844 px e checagens adicionais em 375 px e 430 px.
- Auditoria de teclado, foco, contraste, rótulos e redução de movimento.
- Verificação manual de todos os GIFs locais e de suas atribuições.
- Comparação entre Figma e aplicação renderizada.

## Referências técnicas

- ACSM, modelos de progressão em treinamento resistido: https://pubmed.ncbi.nlm.nih.gov/11828249/
- Carga e adaptações de força/hipertrofia: https://pubmed.ncbi.nlm.nih.gov/33874848/
- Volume e frequência: https://pubmed.ncbi.nlm.nih.gov/41343037/
- Periodização e força: https://pubmed.ncbi.nlm.nih.gov/35044672/
- MuscleMap: https://github.com/Jsplice/MuscleMap
