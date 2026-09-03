# ROBUR — autenticação, sincronização e memória de treino

## Objetivo

Transformar o ROBUR em uma experiência multiusuário persistente sem aumentar o atrito durante o treino. A pessoa entra uma vez, abre diretamente o treino do dia, vê a referência da sessão anterior e registra cada série mesmo quando a academia está sem conexão. O Supabase mantém o histórico permanente e o armazenamento local funciona como cache offline.

O princípio de produto é começar pela experiência e fazer a tecnologia desaparecer: nenhuma configuração técnica deve competir com a próxima ação do treino.

## Escopo

Esta etapa inclui:

- projeto Supabase dedicado ao ROBUR;
- autenticação com Google e link mágico por e-mail;
- acesso somente para pessoas convidadas pelo administrador;
- perfis com papéis de administrador e usuário;
- persistência remota de ciclo, sessões e séries;
- cache local e sincronização após perda de conexão;
- referência da última execução e sugestão de progressão;
- área administrativa compacta para convites;
- configuração da Vercel, testes e documentação operacional.

Não inclui cobrança, criação livre de fichas, painel de treinador, notificações push nem rede social.

## Experiência principal

### Entrada

- Uma sessão válida abre diretamente o treino do dia.
- Uma pessoa desconectada vê apenas a marca ROBUR, uma frase curta, **Continuar com Google** e **Receber link por e-mail**.
- O convite é uma autorização inicial de uso único. Depois do primeiro acesso, o e-mail permanece autorizado.
- Trocar de aparelho ou sair da conta não exige novo convite: Google ou um novo link mágico autenticam novamente o e-mail já autorizado.
- A sessão é renovada automaticamente pelo cliente do Supabase.

### Durante o treino

Ao expandir um exercício, o ROBUR mostra antes dos campos atuais:

- carga, repetições e data da última execução concluída;
- ação **Usar novamente**, que preenche os valores sem concluir a série;
- uma sugestão curta de progressão, nunca aplicada automaticamente.

A tela mantém GIF, instruções, cronômetro e registro individual por série. O indicador de sincronização usa três estados discretos: **Salvo**, **Salvando** e **Salvo neste aparelho**.

### Perfil e administração

- Um avatar discreto no cabeçalho abre perfil e saída.
- O administrador vê uma área de convites por e-mail, com estado pendente, aceito ou expirado.
- Usuários comuns não recebem controles administrativos.

## Arquitetura

### Cliente

O React continua responsável pela interface e pelas regras imediatas do treino. A persistência passa por um repositório com a mesma interface para duas camadas:

1. cache local, usado imediatamente para leitura e escrita;
2. Supabase, usado para sincronização autenticada e histórico permanente.

Componentes de autenticação e sincronização ficam separados da lógica de periodização e do domínio atual. A aplicação deve continuar utilizável enquanto a conexão remota estiver indisponível.

### Supabase

O modelo híbrido usa tabelas relacionais para entidades consultadas e uma configuração versionada para o ciclo:

- `profiles`: usuário, nome, papel, autorização e datas;
- `invites`: e-mail normalizado, estado, validade, emissor e consumo;
- `training_cycles`: usuário, semana atual, versão e configuração do programa;
- `workout_sessions`: usuário, ciclo, semana, treino, fase, estado e datas;
- `set_logs`: sessão, exercício, número da série, carga, repetições, conclusão e atualização.

Identificadores de exercício continuam estáveis no código. Uma restrição única em sessão, exercício e número da série impede duplicação durante tentativas de sincronização.

## Autorização e segurança

- Row Level Security fica ativa em todas as tabelas de dados do usuário.
- Cada usuário pode ler e alterar apenas linhas ligadas ao próprio `auth.uid()`.
- Convites são criados somente por administrador.
- O primeiro login só cria perfil se existir convite válido para o e-mail autenticado ou se o usuário já tiver perfil autorizado.
- E-mails são comparados de forma normalizada.
- Chaves administrativas nunca entram no bundle, no GitHub ou no armazenamento do navegador.
- O cliente recebe somente URL do projeto e chave publicável/anon por variáveis `VITE_SUPABASE_*` da Vercel.
- Operações privilegiadas usam função protegida no servidor ou função RPC com verificação de papel.

O primeiro administrador será o proprietário do projeto. Sua promoção será feita por migração controlada ou operação administrativa, nunca pela interface pública.

## Fluxo de dados e sincronização

1. A alteração de uma série atualiza o estado React e o cache local imediatamente.
2. Uma fila local identifica a entidade por chave determinística e registra a data de alteração.
3. Quando autenticado e online, o cliente executa `upsert` idempotente no Supabase.
4. Confirmação remota remove o item correspondente da fila.
5. Ao iniciar uma sessão, o cliente busca alterações remotas e mescla por `updated_at`; a alteração mais recente vence.
6. Falhas mantêm a fila e alteram apenas o indicador para **Salvo neste aparelho**.

Conclusão de exercício, treino e semana continua obedecendo às regras atuais. Sincronização não desbloqueia etapas nem marca séries por conta própria.

### Migração local

No primeiro login, registros locais existentes são associados ao usuário somente após confirmação explícita quando houver dados. Se o cache estiver vazio, o ROBUR simplesmente carrega o histórico remoto. A importação recebe uma marca de conclusão para não ser repetida.

## Última execução e progressão

A referência da última execução usa a sessão concluída mais recente do mesmo exercício. Para cada série, mostra carga e repetições anteriores.

A sugestão inicial usa as repetições concluídas e a fase como sinais objetivos. O ROBUR não registra RIR percebido nesta etapa; portanto, apresenta a recomendação como orientação conservadora e lembra que ela só vale se o RIR-alvo tiver sido respeitado.

A sugestão segue as regras do ciclo:

- se todas as séries atingiram o topo da faixa, sugerir o próximo incremento condicionado ao RIR-alvo;
- se ficaram dentro da faixa, sugerir manutenção;
- se não atingiram o mínimo, sugerir manter ou reduzir;
- em Recuperação, não sugerir aumento.

O incremento inicial será de 2,5 kg para exercícios de membros superiores e 5 kg para membros inferiores/compostos. A pessoa sempre pode ignorar ou editar a sugestão.

## Tratamento de erros

- Credenciais ou projeto ausentes mostram uma tela de configuração apenas em desenvolvimento; produção falha de forma segura.
- Login não convidado informa que o acesso depende de convite, sem revelar a lista autorizada.
- Link expirado oferece o envio de um novo link para e-mail já autorizado.
- Falha de rede não interrompe o treino.
- Conflitos, respostas inválidas e falhas de política geram logs técnicos sem expor chaves ou conteúdo sensível.
- O cliente limita tentativas automáticas com recuo progressivo.

## Testes

### Unidade

- validação e normalização de convites;
- cálculo de sugestão de progressão;
- serialização da fila offline;
- mesclagem por atualização mais recente;
- conversão entre estado de domínio e linhas do banco.

### Integração

- login convidado e rejeição de não convidado;
- isolamento entre dois usuários;
- criação idempotente de sessão e séries;
- reconexão sem duplicação;
- recuperação da última execução.

### Interface

- retorno automático de sessão;
- estados de sincronização;
- preenchimento por **Usar novamente** sem conclusão automática;
- administração visível apenas ao administrador;
- fluxo preservado em largura de smartphone e nos modos claro e escuro.

## Publicação e operação

1. Criar o projeto ROBUR na conta Supabase do proprietário.
2. Aplicar migrações, políticas RLS e o administrador inicial.
3. Configurar URLs locais e de produção no Auth.
4. Ativar Google e link mágico.
5. Adicionar variáveis públicas do Supabase ao ambiente local e à Vercel.
6. Executar testes, TypeScript e build.
7. Validar administrador e convidado em produção.
8. Publicar no `main` apenas após as verificações.

O documento operacional final explicará como convidar usuários, revogar acesso, consultar dados, renovar chaves e reconhecer o estado da sincronização.

## Critérios de aceite

- Uma pessoa não convidada não consegue criar perfil nem acessar treinos.
- Um convite é necessário somente no primeiro acesso.
- Dados de usuários diferentes permanecem isolados pelas políticas do banco.
- Séries registradas offline aparecem no Supabase após a reconexão sem duplicatas.
- A última execução aparece no exercício correto e pode ser reutilizada com uma ação.
- Nenhuma sugestão altera ou conclui uma série automaticamente.
- O fluxo atual de quatro treinos, 12 semanas, MuscleMap, gráficos, GIFs e temas continua funcional.
