# Homologação local
Use a branch feat/comandas e Node.js 22. Execute npm ci e npm run homologacao. Acesse http://localhost:3000/admin. O comando força NEXT_PUBLIC_API_URL=http://localhost:3333/api/v1 e NEXT_PUBLIC_SITE_URL=http://localhost:3000, sem alterar arquivos de configuração existentes. Inicie antes a API com o comando homologacao do backend. Use sempre localhost no navegador para preservar cookies e CORS. Nenhum deploy de produção é necessário.

Os processos continuam vinculados ao loopback IPv4 (127.0.0.1), sem exposição na rede local. Os endereços HTTP do navegador e da API usam localhost.
