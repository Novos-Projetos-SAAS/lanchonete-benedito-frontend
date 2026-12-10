# Publicação do frontend Castro Pires

O destino é [lanchonete-benedito-frontend](https://github.com/Novos-Projetos-SAAS/lanchonete-benedito-frontend), na branch main.

1. Verifique git status, git remote -v e git fetch origin. Confirme que upstream é somente leitura.
2. Valide com npm run lint, npm run typecheck, npm test e npm run build.
3. Revise os arquivos e os commits pendentes. Confira o histórico, os workflows e a ausência de dados privados.
4. Publique via push fast-forward para origin main. Se a branch for protegida, siga o fluxo de pull request do repositório.
5. Confirme o SHA remoto com git ls-remote origin refs/heads/main.

O deploy é separado. Prepare URL da API, URL do frontend, permissões e integrações próprias do Castro Pires antes de publicar em produção.
