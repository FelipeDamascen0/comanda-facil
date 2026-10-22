# Endereço gratuito mais curto

Preparação para publicar o aplicativo também no Cloudflare Pages, usando o
mesmo banco D1. O endereço Workers atual deve continuar funcionando para os
QR Codes já impressos.

Publicado em 20/10/2026: https://usecomandafacil.pages.dev
Projeto Pages: `usecomandafacil`. O nome `comanda-facil` não estava disponível sem sufixo.

1. Gerar o frontend com `node node_modules/vite/bin/vite.js build --configLoader native`.
2. Preparar com `node server/prepare-pages.mjs usecomandafacil`.
3. Autorizar `pages:write` na conta Cloudflare, além dos escopos existentes.
4. Criar o projeto Pages com branch de produção `main`.
5. A pasta de preparação está em `.data/pages-stage.txt`. Executar
   `wrangler pages deploy public --project-name=usecomandafacil --branch=main --no-bundle`
   a partir dessa pasta. Seu `wrangler.jsonc` conecta ao D1 existente.
6. Confirmar no endereço definitivo: login, sessão, cardápio por QR Code,
   gestão, imagens e bloqueio de requisições vindas de outra origem.

O diretório `_worker.js` inclui somente os módulos de servidor necessários;
credenciais, bancos locais e arquivos privados não entram no upload.
O código de segurança e a validação de origem permanecem os mesmos.
Novos QR Codes gerados no endereço Pages usarão esse endereço. Sessões de
login são próprias de cada endereço; os dados do restaurante são compartilhados.

Validação da publicação: login e sessão HTTP 200; cookie Secure; origem externa recusada com 403; cardápio, logo e QR antigo HTTP 200. O projeto Pages `comanda-facil` ficou vazio, sem implantação.
