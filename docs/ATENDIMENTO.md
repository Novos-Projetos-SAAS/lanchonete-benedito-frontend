# Atendimento — frontend

Branch feat/comandas, módulo administrativo separado dos fluxos de entrega e retirada. API prevista: migrations 012/013, seeds 006/007 e endpoints administrativos de comandas do backend feat/comandas.

- /admin/mesas: cadastro, edição, filtros e abertura a partir de mesa livre.
- /admin/comandas: listagem filtrada, abertura individual e acesso ao consumo.
- /admin/comandas/[id]: lançamentos de produtos, seleção de pães e adicionais, histórico, transferências e cancelamentos.
- Permissões verificadas na navegação, nos limites de página e nas ações. O servidor continua responsável pela autorização.
- Reutiliza API autenticada/CSRF, catálogo, componentes, regras de seleção e tokens de estilo existentes. A estimativa é informativa; o valor autorizado é o do backend.
- Consultas paginadas e atualização a cada 15 segundos; sockets de comandas ficam para etapa própria.
- As retentativas de abertura e lançamento mantêm chave UUID e payload enquanto a tela estiver montada; recuperação após recarga/fechamento do navegador ainda não está implementada. Em caso de envio incerto, repetir na mesma tela e conferir antes de iniciar outra tentativa.
- Não há checkout, fechamento financeiro, produção ou impressão local nesta etapa. O módulo não deve ser disponibilizado em produção antes da homologação.

## Validação pendente

Executar npm ci, npm run lint, npm run typecheck, npm test e npm run build. Validar também API real em ambiente de teste, permisos por operador, teclado, viewport móvel, erros de versão, retentativas e regressão dos pedidos convencionais. A publicação em branch isolada não representa aprovação de execução.
