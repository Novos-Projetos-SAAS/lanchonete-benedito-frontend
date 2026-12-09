# Instruções do frontend Benedito

- Stack: Next.js App Router, React e TypeScript. Rotas ficam em src/app, telas em src/features, serviços em src/services e contratos em src/types.
- Use npm ci e npm run dev para desenvolver. Configure .env.local a partir de .env.example. Rode npm run lint, npm run typecheck, npm test e npm run build antes de publicar.
- Preserve os contratos e as permissões da API. O frontend não acessa o banco diretamente. Preços, sessão, estado de pagamento e autorização vêm do backend Benedito.
- Nunca inclua segredos em NEXT_PUBLIC_*. Use as origens, o catálogo e as integrações do próprio Benedito. Dados comerciais disponíveis na API podem ser exibidos conforme o contrato.
- Use os tokens de src/app/styles/base.css e os tokens administrativos de src/app/styles/admin.css e preserve cores e rótulos dos estados de negócio. Verifique área pública e painel, com teclado e em viewport móvel. Ícones tipográficos provisórios são gerados com npm run icons:generate.
- Publique os commits revisados e validados apenas em origin. Mantenha upstream como referência somente leitura. Siga o fluxo de branch protegida quando aplicável.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
