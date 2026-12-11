# Imagens do cardápio Castro Pires

## Resultado em 11/12/2026

- PDF oficial: 2 páginas, 45 produtos (7 lanches, 14 pizzas, 9 porções e 15 bebidas).
- PostgreSQL do projeto `benedito-lanchonete`, base `neondb`, branch `production`: 4 categorias e 45 produtos. Antes da publicação, os 45 estavam sem `imagem_url`; depois da seed, 29 têm imagem e 16 permanecem sem imagem.
- 29 fotografias gastronômicas individuais geradas com OpenAI imagegen, convertidas em WebP 1200 × 1200, qualidade 83, 6.835.048 bytes no total.
- 0 fotografias comerciais de bebidas incorporadas. Não foi apresentada licença ou autorização de uso para as embalagens.
- 16 imagens pendentes: Frios e as 15 bebidas.
- 29 WebP válidos; 0 arquivos inválidos; 0 duplicações de caminho ou de associação por categoria e nome.
- As 29 URLs absolutas estão preparadas no [manifesto](catalogo-imagens.json). O [mosaico](mosaico-produtos.webp) inclui os seis grupos e identifica visualmente cada pendência.

## Conferência do catálogo

Nomes, tipos, composições, tamanhos e preços dos 45 registros foram confrontados com o PDF. Os valores do banco coincidiam com os preços do PDF na consulta. O PDF usa “Coca-Cola” duas vezes; o cadastro diferencia “Coca-Cola 350 ml” e “Coca-Cola 1 L”. O manifesto mantém `nome` do PDF e `nomeCadastro` para a associação inequívoca.

A porção “Frios” não tem composição no PDF nem descrição no cadastro. Nenhuma composição foi presumida.

**Divergência comercial preexistente:** o PDF indica pão de hambúrguer incluído e troca por pão francês por R$ 3,50, exceto X-Búrguer. No banco, “Big X-Búrguer Duplo” está ligado apenas ao tipo `FRANCESFREE` com acréscimo de R$ 0,00, sem opção de pão de hambúrguer. As relações de pão foram preservadas, conforme o escopo desta tarefa; precisam de revisão comercial separada.

## Pendências de fotografia

| Grupo | Produtos | Motivo |
| --- | --- | --- |
| Porções | Frios | Composição não informada no PDF nem no cadastro. |
| Água e refrigerantes | Água 510 ml | Marca e apresentação da embalagem não informadas. |
| Água e refrigerantes | H2O saborizada 500 ml | Sabor e embalagem não informados. |
| Água e refrigerantes | Coca-Cola lata 350 ml, Coca-Cola Zero lata 350 ml, Fanta Laranja lata 350 ml, Fanta Uva lata 350 ml, Guaraná Antarctica lata 350 ml, Coca-Cola 1 L | Faltam fotografias de embalagem real com autorização de uso. |
| Energéticos | Red Bull 350 ml, Monster 350 ml | Além da autorização de uso, a apresentação de 350 ml precisa de confirmação. A [Red Bull informa tamanhos comuns de 250, 355 e 473 ml](https://www.redbull.com/br-pt/energydrink/questions/what-sizes-does-red-bull-come-in); a [página brasileira da Monster apresenta 269 ml](https://www.monsterenergy.com/pt-br/energy-drinks/monster-energy/monster-energy-269ml/). Isso não prova inexistência de 350 ml, mas impede usar outra lata como se fosse a indicada no PDF. |
| Cervejas | Skol, Brahma, Crystal, Original e Heineken, todas lata 350 ml | Faltam fotografias das latas reais com autorização de uso. |

O PDF contém imagens decorativas de algumas embalagens, mas não fornece uma fotografia individual verificável e reutilizável para cada SKU. Nenhum rótulo foi gerado por IA ou extraído do PDF para substituir a embalagem comercial.

## Integração publicada

- Frontend: os arquivos estão em `public/images/produtos/{lanches,pizzas,porcoes}/`, incorporados à `main` no commit `642091892191c05403859f37faef3223a3e109e1`. O deploy de produção Vercel `dpl_9b7CK4CYvqPzgobPUqfPvJ8jrk5N` ficou pronto. O componente existente consome `imagem_url`; o placeholder permanece para produtos sem imagem.
- Backend: a seed versionada `006_imagens_cardapio_castro_pires.js` foi incorporada à `main` no commit `d6aaf1e1a85e905a6c4a4501764af3f68fae26b6`. Ela mapeia os 29 produtos por categoria e nome, exige `CATALOG_IMAGE_BASE_URL` como origem HTTPS, bloqueia correspondências ausentes ou duplicadas antes de atualizar, preserva URLs manuais e não altera dados comerciais. O deploy Render `dep-dce8ki0jo6nc73bpdo80` ficou ativo e aplicou a seed.
- A variável `CATALOG_IMAGE_BASE_URL=https://lanchonete-benedito.vercel.app` está configurada no Render. A autenticação Vercel foi limitada aos deployments de preview, mantendo-os protegidos e permitindo acesso público às imagens de produção.
- As 29 URLs públicas responderam HTTP 200, `image/webp` e o tamanho esperado. A API `/api/v1/ready` respondeu 200, e `/api/v1/cardapio` retornou 4 categorias, 45 produtos, 29 URLs de imagem e 16 produtos sem imagem. A consulta de leitura ao PostgreSQL confirmou os mesmos totais: 7/7 lanches, 14/14 pizzas, 8/9 porções e 0/15 bebidas.

## Verificações locais

- Frontend: `npm ci` e `npm run check` passaram; 30 arquivos de teste, 163 testes e build Next.js concluídos.
- Backend: `npm ci` e `npm run check` passaram; 37 arquivos de teste, 268 testes.
- Testes novos verificam WebP real, dimensões, hash, caminhos, URLs, unicidade e fallback do frontend; e associação única, preservação de dados, idempotência, origem HTTPS e erro controlado da seed.
- A suíte de integração com banco isolado não foi executada porque requer opt-in e uma base de teste distinta. O banco de produção recebeu a seed `006` pelo fluxo de deploy do Render; as consultas de verificação foram somente de leitura.
