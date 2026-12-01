# Comanda Fácil

React + Tailwind CSS, API JavaScript, SQLite local e Cloudflare Workers + D1 como destino de produção. A instalação começa sem restaurantes, mesas, produtos ou pedidos. Os dados dos testes existem somente em bancos em memória.

## Executar localmente

Requisitos: Node.js 22.13 ou superior com `node:sqlite` e pnpm.

```powershell
pnpm install --frozen-lockfile
pnpm build
# Somente na primeira instalação, usando senha forte própria:
$env:OWNER_EMAIL = 'seu-email-real'
$env:OWNER_NAME = 'Seu nome'
$env:OWNER_PASSWORD = Read-Host 'Senha inicial (mínimo 16 caracteres)' -MaskInput
pnpm bootstrap
Remove-Item Env:OWNER_PASSWORD
pnpm dev
```

Na instalação entregue, o banco já foi inicializado. Não execute bootstrap novamente nem substitua o banco. O acesso inicial está no arquivo privado entregue separadamente.

- Proprietário: http://127.0.0.1:8787/gestao
- Equipe: http://127.0.0.1:8787/
- Cliente: endereço gerado pelo QR Code de uma mesa cadastrada.

O endereço 127.0.0.1 funciona neste computador, enquanto o servidor estiver ligado. Para testar com celulares, publique primeiro em HTTPS. Os QR Codes usam a origem onde são gerados: imprima os definitivos no endereço público, não no endereço local.

## Venda e implantação

1. Receba a assinatura pelo seu meio de cobrança.
2. Em /gestao, informe dados reais, responsável, senha inicial, valor, referência e vigência.
3. Entregue o acesso por canal privado. O restaurante configura o cardápio e as mesas e cria contas individuais para sua equipe.
4. Em Configurações, envie a logo obrigatória e defina os horários da semana. No cardápio, envie a foto de cada produto. Imprima o QR Code gerado no endereço público. Durante o horário, o cliente informa o nome e a mesa abre automaticamente; não existe mais código de entrada. O caixa continua encerrando as contas entre grupos.
5. Ative o som e, se desejado, as notificações do navegador. Mantenha o painel aberto e a tela ativa.
6. Acompanhe vencimentos e renove após recebimento. Suspensão e expiração bloqueiam as APIs operacionais, inclusive convidados; evite suspender durante atendimento.

Disponível: impressão de comandas e pré-contas (térmica 58/80 mm, pelo navegador), QR Pix estático com o valor da conta e entrada da equipe por PIN em aparelhos autorizados. Não há confirmação automática de Pix (o caixa confere o comprovante), cobrança recorrente automática, emissão fiscal, Web Push com navegador fechado, delivery, estoque ou contas a pagar. Esses recursos não devem ser anunciados como disponíveis.

## Publicação na Cloudflare (última etapa)

Produção publicada na Cloudflare: https://usecomandafacil.pages.dev. O endereço Workers anterior continua disponível para os QR Codes existentes. O Pages e o Worker usam o mesmo D1. Consulte PAGES.md para atualizar o endereço principal. O plano gratuito tem limites; acompanhe requisições e leituras do banco, considerando a atualização do painel a cada três segundos.

Os comandos abaixo são referência para uma instalação nova. Não recrie nem inicialize o banco de produção existente.

```powershell
pnpm exec wrangler login
pnpm exec wrangler whoami
pnpm exec wrangler d1 create comanda-facil
```

Copie o UUID retornado para `database_id` em `wrangler.jsonc`; confirme a conta correta. Então:

```powershell
pnpm exec wrangler d1 migrations apply comanda-facil --remote
# Gere o bootstrap com seu e-mail e senha nos envs indicados acima:
node server/bootstrap.mjs --sql
pnpm exec wrangler d1 execute comanda-facil --remote --file .data/bootstrap-private.sql
pnpm build
pnpm deploy
```

O SQL privado cria apenas o proprietário e contém hash de senha. Não o publique no repositório. Na instalação entregue, já existe um bootstrap privado correspondente ao acesso inicial: não gere outro sem atualizar seu arquivo de acesso. Não repita a inserção em banco já inicializado. Não aplique o banco local inteiro sobre dados de produção.

O endereço workers.dev é retornado pelo deploy. Abra /gestao, entre, confirme a base vazia e confira /api/platform/state. Cadastre o primeiro restaurante real somente com dados fornecidos por seu responsável. Verifique no ambiente público o fluxo completo, os cookies Secure, as permissões e os alertas antes de atender clientes pagantes. O build local e os testes não substituem esse teste de produção.

## Testes

```powershell
pnpm test
pnpm build
```

A última execução completa passou nos 28 testes do relatório Node, incluindo a suíte agrupadora. Validam autorização, isolamento, preços, opções, idempotência, visitas, pagamentos, fórmulas, assinaturas, chamados e consulta da conta encerrada. Nenhum teste semeia a base de operação.

## Chamados e conferência da conta

O cliente acompanha no celular o chamado de atendente e o pedido da conta. Chamados pendentes não se duplicam; a conclusão pela equipe aparece no celular. A aba Conta mostra os itens do próprio participante e o total da mesa, sem expor os itens dos outros participantes.

O caixa confere os pedidos e itens por cliente no mesmo resumo. Ao bloquear a conta, novos pedidos ficam pausados e o resumo continua visível ao cliente. O fechamento exige pedidos entregues ou cancelados e confirmação do recebimento presencial. Após encerrar, o cliente pode consultar seu resumo por até 12 horas com a sessão existente, sem autorização para enviar pedidos ou chamados. Uma nova visita não herda o histórico anterior.

## Operação, continuidade e dados

- Alertas dependem de permissão, som ativado, painel aberto e navegador em execução. Não usar aba suspensa como único posto de recebimento.
- A interface consulta atualizações aproximadamente a cada três segundos; medir limites de leituras e CPU por número de terminais/participantes antes de ampliar a carteira.
- Fazer backup antes de migrações. Para D1: `pnpm exec wrangler d1 export comanda-facil --remote --output backup.sql`. Guardar fora da pasta pública, com acesso restrito. Definir rotina e retenção conforme a operação e validar restauração em banco separado.
- Para backup local, parar o servidor antes de copiar `.data/comanda-facil.sqlite` e manter cópia protegida. Não copiar um banco em escrita sem mecanismo de backup SQLite.
- Testar restauração em ambiente isolado, nunca sobrescrever produção para testar. Registrar data, tamanho, integridade e resultado do teste.
- Não enviar o arquivo ACESSO-PRIVADO.txt aos restaurantes. Cada estabelecimento possui contas próprias. O administrador do restaurante troca sua senha em Configurações.
- Recuperação automática por e-mail e troca de senha do proprietário na interface ainda não estão implementadas. Recuperação exige manutenção autorizada do banco, novo hash via `hashPassword`, invalidação de sessões e entrega privada. Não alterar senhas diretamente para texto puro.
- Definir política de retenção, responsável pelo suporte e processo para solicitações sobre dados pessoais. Os participantes usam nome e pedidos; a plataforma mantém contas de equipe e histórico operacional. Não há certificação de conformidade ou auditoria externa nesta entrega.

## Estrutura

- `src/`: interface React, gestão, operação, cliente e estilos.
- `server/api.mjs`: regras operacionais e SSE.
- `server/platform.mjs`: proprietário, cadastro e assinaturas.
- `server/security.mjs`: senhas e tokens.
- `server/migrations/`: esquema e índices.
- `server/worker.mjs`: entrada Cloudflare e cabeçalhos.
- `server/local.mjs` e `server/db.mjs`: servidor e banco locais.
- `tests/`: testes isolados.

Valores monetários são inteiros em centavos. Vendas contam pedidos válidos por criação; recebimentos contam pagamentos presenciais por fechamento. Ticket é por pedido. Nenhum desses indicadores representa lucro.

O arquivo ZIP de código não inclui credenciais, banco local, node_modules ou arquivos privados. O nome da pasta de trabalho anterior não altera a marca pública Comanda Fácil.


## Atualização: horário automático e upload

Para atualizar uma instalação local existente, execute `node server/upgrade-local.mjs`. O script faz backup SQLite antes de adicionar o esquema de horários e imagens; não apaga restaurantes, mesas ou produtos. Na Cloudflare, aplique também a migração 0004.sql via Wrangler.

Configurações permite até dois períodos por dia, no horário de Brasília. Um horário final menor que o inicial fecha no dia seguinte. Sem períodos configurados, a loja permanece fechada. Exceções manuais duram 12 horas; depois os horários semanais voltam a valer. A loja só recebe pedidos após cadastrar a logo. Fechar a loja não liquida contas nem cancela pedidos já enviados.

O QR Code é permanente por mesa e não exige código de visita. O cliente informa o nome e o sistema cria ou compartilha a visita atual de forma atômica. Após o caixa encerrar a conta, a próxima entrada inicia outra visita. Um QR compartilhado pode ser acessado remotamente durante o horário; não há comprovação de presença física ou geolocalização.

Fotos e logo são enviadas em JPG, PNG ou WebP (até 10 MB na seleção, reduzidas a até 1.200 px e 350 KB). O backend valida formato, assinatura, tamanho e vínculo com o restaurante. Arquivos são persistidos na tabela media, servidos com tipo de imagem e nosniff, sem depender de links externos. Limite de armazenamento: 50 MB por restaurante. Imagens antigas não são apagadas automaticamente; monitorar cota e limpar apenas arquivos sem referência em manutenção autorizada. O armazenamento D1 em base64 consome cerca de 33% a mais que o arquivo binário.

O link trycloudflare.com serve somente para teste e depende do computador ligado e dos processos locais. Ao recriar o túnel, o domínio muda e os QR Codes de teste precisam ser gerados novamente. A interface usa consultas curtas, compatíveis com Quick Tunnels, que não suportam SSE. Referência: https://developers.cloudflare.com/tunnel/get-started/

## Atualização: pronto para vender (migração 0006)

Novidades:

- **Impressão de comandas.** Botão de impressora em cada pedido e impressão automática de pedidos novos (Cozinha → Impressão), em papel de 58 ou 80 mm. Para imprimir sem a janela de confirmação, abra o Chrome/Edge do posto da cozinha com `--kiosk-printing`.
- **Pix na conta.** Em Configurações → Pix na conta, cadastre a chave. O cliente vê o QR com o valor da mesa na aba Conta, e o caixa vê o mesmo QR e pode imprimir a pré-conta com ele. O Pix é estático: o caixa confere o comprovante antes de encerrar.
- **Entrada por PIN.** Em Configurações, autorize os aparelhos fixos (tablet da cozinha, celular do caixa) e gere um PIN de 6 números para cada garçom ou cozinheiro. O PIN só funciona em aparelhos autorizados; administradores continuam entrando com e-mail e senha.
- **Menos consumo da Cloudflare.** O painel consulta `/api/pulse` (uma leitura) a cada 3 segundos e só baixa o estado completo quando algo muda, ou a cada 30 segundos.
- **Fotos no R2 (opcional).** Com o binding `MEDIA` configurado, as fotos novas vão para o R2 e não ocupam mais o D1. As fotos antigas continuam no D1 e são exibidas normalmente.
- **Página de vendas** em `/conheca`. Preencha `WHATSAPP` e `PRICE` no início de `src/Landing.jsx`.

Atualizar a produção (nesta ordem):

```powershell
pnpm exec wrangler d1 export comanda-facil --remote --output backup-antes-0006.sql
pnpm exec wrangler d1 execute comanda-facil --remote --file server/migrations/0006.sql
```

Para as fotos no R2 (opcional, recomendado antes de passar de uns 10 restaurantes):

```powershell
pnpm exec wrangler r2 bucket create comanda-facil-media
```

Depois, adicione em `wrangler.jsonc`: `"r2_buckets": [{"binding": "MEDIA", "bucket_name": "comanda-facil-media"}]`. Os scripts `prepare-pages.mjs` e `deploy-direct.mjs` levam esse binding junto. Por fim, faça o build e publique o Worker e o Pages como antes. Instalação local: `node server/upgrade-local.mjs`.

Recomendação: passe para o plano Workers Paid (US$ 5/mês) antes de atender vários restaurantes. O plano gratuito limita a 100 mil requisições por dia.
