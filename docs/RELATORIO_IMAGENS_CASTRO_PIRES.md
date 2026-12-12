# Imagens do cardápio Castro Pires

## Resultado em 12/12/2026

- PDF oficial: 2 páginas, 45 produtos (7 lanches, 14 pizzas, 9 porções e 15 bebidas).
- O cardápio público retorna 4 categorias e 45 produtos: 39 com `imagem_url` e 6 sem imagem.
- 29 fotografias gastronômicas e 10 imagens de bebidas criadas a partir das referências fornecidas pelo usuário. Todas foram convertidas em WebP 1200 × 1200, qualidade 83; os 39 arquivos somam 8.503.142 bytes.
- As bebidas seguem a identidade visual do catálogo: fundo escuro, luz dourada, detalhes vermelhos e embalagem centralizada. As referências com volume divergente ou marca d'água foram mantidas pendentes por orientação do usuário.
- 39 WebP válidos; 0 arquivos inválidos; 0 duplicações de caminho ou de associação por categoria e nome.
- O [manifesto](catalogo-imagens.json) contém as URLs e os motivos das 6 pendências. O [mosaico](mosaico-produtos.webp) apresenta os seis grupos.

## Conferência do catálogo

Nomes, tipos, composições, tamanhos e preços dos 45 registros foram confrontados com o PDF. Os valores do banco coincidiam com os preços do PDF na consulta. O PDF usa “Coca-Cola” duas vezes; o cadastro diferencia “Coca-Cola 350 ml” e “Coca-Cola 1 L”. O manifesto mantém `nome` do PDF e `nomeCadastro` para a associação inequívoca.

A porção “Frios” não tem composição no PDF nem descrição no cadastro. Nenhuma composição foi presumida.

**Divergência comercial preexistente:** o PDF indica pão de hambúrguer incluído e troca por pão francês por R$ 3,50, exceto X-Búrguer. No banco, “Big X-Búrguer Duplo” está ligado apenas ao tipo `FRANCESFREE` com acréscimo de R$ 0,00, sem opção de pão de hambúrguer. As relações de pão foram preservadas, conforme o escopo desta tarefa; precisam de revisão comercial separada.

## Pendências de fotografia

| Grupo | Produtos | Motivo |
| --- | --- | --- |
| Porções | Frios | Composição não informada no PDF nem no cadastro. |
| Água e refrigerantes | Água 510 ml | Marca e apresentação da embalagem não informadas. |
| Água e refrigerantes | H2O saborizada 500 ml | A foto enviada mostra H2O limão de 1,5 L; o usuário pediu manter pendente. |
| Água e refrigerantes | Coca-Cola 1 L | A foto enviada contém marca d'água; o usuário pediu manter pendente. |
| Energéticos | Red Bull 350 ml | A foto enviada mostra 250 ml e contém marca d'água; o usuário pediu manter pendente. |
| Energéticos | Monster 350 ml | A foto enviada contém marca d'água e não confirma o volume; o usuário pediu manter pendente. |

O PDF contém imagens decorativas de algumas embalagens, mas não fornece uma fotografia individual verificável para cada SKU. As dez imagens novas foram criadas somente a partir das referências fornecidas pelo usuário que correspondiam ao cadastro.

## Integração publicada

- Frontend: os 29 arquivos gastronômicos entraram na `main` no commit `642091892191c05403859f37faef3223a3e109e1`; as dez bebidas entraram no commit `7c59eac43c6147eeac541897818bdad444710e69`. O deploy Vercel `dpl_D3G1d9kZ8AGmDfYysUbNcGX4Xi46` ficou pronto. O componente existente consome `imagem_url`; o placeholder permanece para produtos sem imagem.
- Backend: as seeds versionadas `006_imagens_cardapio_castro_pires.js` e `007_imagens_bebidas_castro_pires.js` estão na `main`. A seed `007`, commit `33be2490f428291c05d2277f0147a76ed35c26d9`, mapeia as dez bebidas por categoria e nome, valida todas antes de atualizar e preserva URLs manuais e dados comerciais. O deploy Render `dep-dce8ug0jo6nc73bppqag` ficou ativo; os logs registram a seed `007` como `APLICADO`.
- A variável `CATALOG_IMAGE_BASE_URL=https://lanchonete-benedito.vercel.app` está configurada no Render. A autenticação Vercel foi limitada aos deployments de preview, mantendo-os protegidos e permitindo acesso público às imagens de produção.
- As dez URLs novas responderam HTTP 200, `image/webp` e o tamanho esperado. A API `/api/v1/ready` respondeu 200, e `/api/v1/cardapio` retornou 4 categorias, 45 produtos, 39 URLs de imagem, incluindo as dez bebidas, e 6 produtos sem imagem. A consulta direta ao Neon após a seed `007` não pôde ser concluída por limite de uso da ferramenta; a confirmação veio dos logs do Render e do contrato público da API.

## Verificações locais

- Frontend: `npm ci` e `npm run check` passaram; 30 arquivos de teste, 163 testes e build Next.js concluídos.
- Backend: `npm run check` passou; 38 arquivos de teste, 273 testes.
- Testes novos verificam WebP real, dimensões, hash, caminhos, URLs, unicidade e fallback do frontend; e associação única, preservação de dados, idempotência, origem HTTPS e erro controlado da seed.
- A suíte de integração com banco isolado não foi executada porque requer opt-in e uma base de teste distinta. O banco de produção recebeu as seeds `006` e `007` pelo fluxo de deploy do Render; as consultas de verificação foram somente de leitura.
