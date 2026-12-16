# webhook-signature-service

![Testes](https://github.com/MaduSantoss/webhook-signature-service/actions/workflows/testes.yml/badge.svg)

Serviço em Node.js que recebe webhooks do **GitHub**, do **Stripe** e da **Hotmart** e valida a autenticidade de cada mensagem antes de processá-la.

## Funcionalidades

- Validação de assinatura **HMAC-SHA256**
- Comparação em tempo constante (proteção contra *timing attack*)
- Proteção contra *replay attack* com timestamp (tolerância de 5 minutos)
- Idempotência com SQLite: eventos repetidos são ignorados, mesmo após reiniciar o servidor
- Suporte ao formato real de cada provedor

## Tecnologias

- Node.js 22.13+
- Express
- SQLite (`node:sqlite`, nativo do Node)
- `node:crypto`
- `node:test`
- dotenv

## Como executar

```bash
git clone https://github.com/MaduSantoss/webhook-signature-service.git
cd webhook-signature-service
npm install
cp .env.example .env   # preencha as chaves
npm start
```

O servidor sobe em `http://localhost:3000`.

### Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `WEBHOOK_SECRET` | Chave da rota de teste |
| `GITHUB_WEBHOOK_SECRET` | Secret do webhook do GitHub |
| `STRIPE_WEBHOOK_SECRET` | Signing secret do Stripe |
| `HOTMART_HOTTOK` | Hottok de verificação da Hotmart |
| `DATABASE_PATH` | Opcional. Caminho do banco (padrão: `webhooks.db`) |

## Endpoints

| Método | Rota | Validação |
|---|---|---|
| GET |  `/health` | Nenhuma (verifica se o servidor está no ar) |
| POST | `/webhook` | `x-signature` + `x-timestamp` (rota de teste) |
| POST | `/webhook/github` | `X-Hub-Signature-256` |
| POST | `/webhook/stripe` | `Stripe-Signature` |
| POST | `/webhook/hotmart` | `X-HOTMART-HOTTOK` |

### Respostas

| Status | Significado |
|---|---|
| `200 Recebido` | Evento autêntico processado |
| `200 Já processado` | Evento duplicado, ignorado |
| `400` | JSON inválido ou evento sem id |
| `401` | Assinatura inválida, token inválido ou requisição expirada |

## Testes

```bash
npm test
```

25 testes automatizados cobrem assinaturas válidas e falsas, mensagens adulteradas, replay attack, eventos duplicados e o formato de cada provedor.

Para testes manuais, com o servidor rodando:

```bash
node scripts/enviar-webhook.js <valido|adulterado|chave-errada|sem-assinatura|replay|timestamp-alterado|duplicado>
node scripts/simular-provedor.js <github|stripe|hotmart> <valido|falso>
node scripts/listar-eventos.js
```

## Estrutura

```
src/
├── server.js        # inicialização
├── app.js           # rotas e fluxo de validação
├── assinatura.js    # funções de segurança
├── banco.js         # banco SQLite para a idempotência
└── provedores/      # validação específica de cada provedor
scripts/             # simulação de webhooks
test/                # testes automatizados
```

## Próximos passos

- Persistir os ids processados em banco de dados
- Deploy em produção
- Processamento assíncrono com fila
