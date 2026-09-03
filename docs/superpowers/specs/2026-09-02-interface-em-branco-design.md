# Interface em branco do ROBUR

## Objetivo

Remover integralmente a interface, os dados e o comportamento do ROBUR atual para criar uma base visual literalmente branca, pronta para receber um novo produto do zero.

## Abordagem escolhida

Manter o projeto Vite + React operacional e substituir a aplicação atual por uma raiz React vazia. Isso preserva a infraestrutura de desenvolvimento sem carregar decisões visuais ou funcionais da versão anterior.

## Escopo da remoção

- Remover componentes, estados, tipos, dados de treino, periodização, cronômetro e persistência local da aplicação atual.
- Remover fontes externas, tokens de cor, utilitários e todos os estilos da identidade visual anterior.
- Zerar tanto os arquivos ativos em `src/` quanto as cópias antigas equivalentes existentes na raiz do projeto, evitando manter duas implementações divergentes.

## Estrutura preservada

- Repositório Git e histórico.
- Configuração do Vite, TypeScript e React.
- Dependências instaladas e scripts de desenvolvimento.
- `index.html`, mantendo o título `ROBUR` e o ponto de montagem `#root`.
- Arquivos de configuração e integração já existentes.

## Resultado visual

A rota principal exibirá apenas uma superfície branca cobrindo toda a janela. Não haverá texto, logotipo, controles, espaçamentos visíveis, rolagem ou elementos interativos.

## Comportamento e dados

A aplicação não executará lógica de negócio nem fará leitura ou escrita no `localStorage`. Dados antigos já armazenados no navegador não serão usados; sua exclusão física fica fora deste escopo.

## Verificação

- A aplicação deve compilar sem erros de TypeScript.
- O build de produção deve concluir com sucesso.
- A rota principal deve conter somente o ponto de montagem vazio da aplicação.
- A área visível deve ser branca em todo o viewport e não deve gerar rolagem.
