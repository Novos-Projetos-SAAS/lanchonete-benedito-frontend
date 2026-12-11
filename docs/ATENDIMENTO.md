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

## Etapa de cozinha e impressão

- /admin/cozinha: fila de consumo local, ordenada por lançamento, com mesa atual, produtos, pães, adicionais e observações. Filtro por etapa e paginação.
- Leitura exige comandas.listar; avanço exige comandas.producao. Avanço sequencial: aguardando preparo, em preparo, pronto para servir, servido.
- Socket /admin recebe sinal atendimento_atualizado sem informações pessoais; consultas são invalidadas e refeitas usando as permissões normais. Atualização periódica de 15 segundos permanece como contingência.
- Cancelamento não permite pedidos servidos; requer confirmação de ciência da cozinha se houve preparo ou impressão. Impressões ativas bloqueiam cancelamento até resolução.
- Impressão automática usa configuração existente do backend; reimpressão manual de consumo local e extrato financeiro ainda não disponíveis. Fechamento/pagamento seguem pendentes.
- Não há homologação visual, do dispositivo físico ou de integração; validar antes de produção.

## Etapa financeira

Na comanda, seção Conta e recebimentos: consultar extrato, solicitar conta, reabrir antes de receber (justificativa), registrar fechamento integral com múltiplas formas e troco em dinheiro. Divisão em até 20 partes distribui centavos restantes. Ação exige comandas.fechar; extrato exige comandas.listar. O operador confirma recebimento externo, não há transação de cartão/Pix iniciada pelo sistema. Retentativa conserva chave e dados enquanto o diálogo permanece aberto; a API bloqueia outra tentativa após o fechamento permanentemente. Em resultado incerto, conferir extrato antes de cobrar novamente. Comprovante e extrato não fiscais permitem impressão pelo navegador; integração térmica automática fica pendente. Sem pagamentos parciais persistidos, estorno, caixa ou integração InfinitePay para comandas nesta fase. Testes escritos e build/integração a homologar.

## Caixa

/admin/caixa permite abrir um turno com saldo inicial, registrar sangria e suprimento, conferir numerário físico, justificar diferença, fechar, consultar turnos e movimentos paginados, consultar relatório por período e baixar CSV. Valores agrupados por data de registro, origem, método, tipo e vínculo ao turno. Totais não incluem suprimento como receita; recebimentos online são brutos, não são liquidação bancária e não entram na gaveta. Permissões caixa.listar, caixa.abrir, caixa.movimentar e caixa.fechar. Um único turno aberto para a loja. Operações convencionais continuam disponíveis sem turno aberto; recebimentos não vinculados aparecem separadamente. Não retroage recebimentos anteriores à migration. Atualização por polling de 15 segundos. Em falha incerta, confira o histórico antes de movimentar dinheiro novamente. Relatórios legados não devem ser somados ao relatório de caixa. PDF, resumo enviado automaticamente, estorno de comandas e conciliação bancária permanecem pendentes.

## Homologação

Workflow de CI em feat/comandas e PRs relevantes para main executa npm ci, lint, typecheck, testes unitários e build, sem conectar a API de produção. Build aprovado não substitui a homologação em navegador com API de teste, nem prova o fluxo de impressão física. Cenários de aceite: operador sem permissão; abrir mesa/conta individual; produtos com pães/adicionais; falha de rede durante lançamento e fechamento; concorrência de dois atendentes; transições de cozinha; transferir mesa; pedido cancelado; conta congelada; recebimentos mistos e troco; liberar mesa; sangria/suprimento; conferir caixa; relatório por período; regressão de delivery, retirada e InfinitePay. As retentativas ainda não sobrevivem a recarga ou fechamento da tela. Não habilitar produção até a aprovação da homologação.
