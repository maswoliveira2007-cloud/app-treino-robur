# ROBUR sem login — especificação de design

## Objetivo

Restaurar o acesso direto ao ROBUR, sem autenticação visível ou obrigatória, mantendo todo o progresso isolado no navegador de cada aparelho. A interface, os treinos, o ciclo de semanas, os GIFs, os temas e a orientação de progressão de carga devem continuar funcionando.

## Decisão de produto

O aplicativo voltará a operar em modo local por dispositivo. O Supabase deixará de participar do fluxo de abertura, leitura e gravação do treino. Nenhum histórico será compartilhado automaticamente entre celulares ou navegadores.

Isso evita que Marco e Victor precisem entrar novamente e impede a mistura de dados: cada instalação do navegador terá uma única base local independente.

## Experiência do usuário

- A URL abre diretamente na tela “Hoje”.
- Não há tela, botão, menu ou sessão de login.
- Não há indicador de sincronização nem painel administrativo na interface principal.
- Todo usuário pode registrar séries, concluir exercícios, concluir treinos e avançar semanas.
- O modo claro/escuro e a navegação Hoje, Semanas e Evolução permanecem iguais.
- O recurso Jobs mostra a última execução e sugere a próxima carga usando apenas o histórico local daquele aparelho.

## Persistência e isolamento

O estado ativo será salvo na chave local sem usuário `robur:v3:training`. O salvamento ocorre após cada alteração relevante, sem chamadas de rede.

Na primeira abertura desta versão:

1. Se já existir a chave local sem usuário, ela será usada sem alterações.
2. Se não existir e houver exatamente uma chave antiga por usuário (`robur:v3:training:<id>`), esse histórico será copiado para a chave local do aparelho.
3. Se houver duas ou mais chaves antigas por usuário, nenhuma será combinada ou escolhida automaticamente. O aplicativo começará com um estado local vazio, preservando as chaves antigas para evitar perda e mistura de dados.
4. A migração nunca apaga os históricos antigos automaticamente.

Cada navegador possui seu próprio armazenamento. Portanto, celulares diferentes não compartilham progresso, mesmo acessando a mesma URL.

## Progressão Jobs

Para cada exercício, o aplicativo localizará a execução concluída mais recente em uma semana anterior dentro do estado local. A sugestão continuará usando as regras atuais:

- exercício composto: incremento sugerido de 5 kg quando todas as séries atingirem o teto de repetições;
- exercício isolado: incremento sugerido de 2,5 kg na mesma condição;
- caso contrário, manter ou revisar a carga conforme a regra de progressão existente;
- na recuperação, respeitar a orientação específica da fase.

O botão “Usar novamente” preencherá as séries do treino atual sem marcá-las como concluídas.

## Limites deliberados

- Não haverá sincronização entre aparelhos.
- Limpar os dados do site, usar navegação privada ou trocar de navegador pode remover ou separar o histórico.
- O banco e as tabelas existentes no Supabase serão mantidos, mas ficarão fora do fluxo do aplicativo. Não haverá exclusão de dados remotos nesta mudança.

## Verificação

Serão adicionados testes para a seleção segura do estado local, incluindo nenhuma chave, uma chave antiga e múltiplas chaves antigas. A busca da última execução e a sugestão Jobs serão testadas com histórico local. Também serão executados testes existentes, verificação de tipos e build de produção.

## Publicação

Após a verificação local, somente os arquivos pertencentes a esta mudança serão enviados ao Git. Alterações locais preexistentes e não relacionadas serão preservadas fora do commit.
