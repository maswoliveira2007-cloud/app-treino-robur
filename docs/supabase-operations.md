# Operação do ROBUR com Supabase

## Acessos e convites

O primeiro usuário do projeto torna-se administrador. Depois disso, o hook `hook_restrict_signup` recusa qualquer cadastro sem convite ativo.

Para convidar alguém:

1. Entre no ROBUR como administrador.
2. Abra o avatar no topo e escolha **Gerenciar convites**.
3. Informe o e-mail e selecione **Treinar** ou **Só visualizar**.
4. Envie. O convite expira em sete dias e aparece como pendente, aceito ou expirado.

Use **Reenviar** para renovar um convite pendente ou expirado. O Supabase gratuito limita o número de e-mails por hora; se a cota for atingida, tente novamente depois. Um convite só muda para aceito quando a pessoa realmente entra no aplicativo.

## Revogar e restaurar acesso

Para revogar acesso, abra Supabase → Authentication → Users e exclua o usuário. A cascata remove perfil, ciclo, sessões e séries desse usuário. Excluir é irreversível; exporte os dados antes quando necessário.

Para restaurar, crie um novo convite pelo ROBUR. O usuário receberá uma identidade nova e não recuperará automaticamente dados excluídos.

## Consultar sessões sem alterá-las

No Supabase, use Table Editor → `workout_sessions` e filtre por `user_id`. Consulte as séries relacionadas em `set_logs` pelo `session_id`. Não edite registros diretamente; toda gravação normal deve passar pelo aplicativo e pelas funções condicionais de sincronização.

## Estados de sincronização

- **Salvando**: há operações em envio.
- **Salvo**: o servidor confirmou todas as operações.
- **Salvo neste aparelho**: o treino foi preservado localmente e será reenviado quando a conexão voltar.

O cache fica em `localStorage`, na chave `robur:v3:training`. Para recuperar alterações ainda não sincronizadas, não limpe dados do navegador. Reconecte a internet, entre com o mesmo usuário e mantenha a página aberta até o perfil mostrar **Salvo**. Antes de qualquer limpeza manual, copie o valor completo dessa chave como backup.

## Chaves e implantação

O navegador usa somente `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. A chave `SUPABASE_SERVICE_ROLE_KEY` nunca deve ser colocada na Vercel ou no código do frontend.

Para trocar a chave pública, gere a substituta no Supabase, atualize as variáveis de Development, Preview e Production na Vercel, faça um novo deploy e só então revogue a antiga.

Para republicar a função de convites:

```bash
npx supabase login
npx supabase functions deploy invite-user --project-ref aujsstjrdlnwkdsezplo --no-verify-jwt
```

A função valida o JWT internamente, além de confirmar o papel de administrador. O parâmetro `--no-verify-jwt` evita a validação automática incompatível com as chaves atuais do projeto; ele não torna a rota pública.

## Login Google

O botão do Google só aparece com `VITE_GOOGLE_AUTH_ENABLED=true`. Antes de ativá-lo, crie um cliente Web OAuth no Google Cloud, registre `https://aujsstjrdlnwkdsezplo.supabase.co/auth/v1/callback`, salve Client ID e Client Secret apenas no Supabase e confirme os domínios local e de produção.
