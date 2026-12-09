# Lanchonete Benedito — Frontend

Cardápio, pedidos, acompanhamento e painel de operação. Next.js 16 (App Router), React, TypeScript, TanStack Query, Zustand, Socket.IO e PWA. O backend define catálogo, preços, disponibilidade, autenticação e permissões.

## Desenvolvimento

Use a versão do Node em .nvmrc e o npm. No PowerShell, execute npm ci, copie .env.example para .env.local e rode npm run dev. O frontend abre em http://127.0.0.1:3000 e o backend local usa http://127.0.0.1:3333/api/v1.

- NEXT_PUBLIC_SITE_URL define a origem pública do frontend.
- NEXT_PUBLIC_API_URL define a API exclusiva do Benedito. Nunca inclua tokens ou segredos nessas variáveis públicas.
- Use o mesmo hostname no frontend e na API local para facilitar a validação de sessão e cookies. Configure CORS no backend para a origem do frontend.
- O frontend não acessa PostgreSQL diretamente. Execute migrations e o provisionamento inicial no backend Benedito.

As rotas públicas ficam em src/app/(public). Login, pedidos, catálogo, balcão, impressão e relatórios ficam em src/app/admin. src/features concentra as telas e src/services consome a API.

## Validação

npm run lint, npm run typecheck, npm test e npm run build. Após o build, use npm start. npm run icons:generate recria favicon e ícones PWA.

## Identidade

O tema em src/app/styles/benedito-theme.css compartilha amarelo #FFB100, preto #000000, off-white #FEF0EF e vermelho #B80C09 entre cardápio e painel. Ações primárias têm texto preto sobre amarelo. Vermelho tem uso pontual e títulos em fundo preto usam off-white. Os estados de negócio seguem seus próprios rótulos e cores semânticas.

O wordmark e o monograma tipográfico são provisórios. O cardápio começa sem fotos próprias. A interface mostra imagens de produtos somente quando cadastradas na API e usa ícones genéricos para categorias. Os materiais do projeto de origem no histórico e nos arquivos de referência não configuram o catálogo Benedito.

## Publicação

Consulte [PUBLICAR_GITHUB.md](PUBLICAR_GITHUB.md). Use somente o backend, as origens, os recursos de impressão e as notificações provisionados para o Benedito. Configure valores públicos no ambiente de build.
