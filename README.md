# 🔐 webhook-signature-service

Serviço em Node.js que recebe webhooks do **GitHub**, do **Stripe** e da **Hotmart** e **verifica se cada mensagem é autêntica antes de processá-la**.

Usa assinatura **HMAC-SHA256**, comparação em tempo constante, proteção contra **replay attack** e **idempotência**, as mesmas técnicas usadas em produção por fintechs e SaaS.

---

## 📌 O problema

Webhooks são avisos automáticos que um sistema envia para outro quando algo acontece: um pagamento aprovado, uma venda, um push no repositório.

Para receber esses avisos, o seu sistema precisa de um endereço público, como `https://meusite.com/webhook`. O problema é que **qualquer pessoa na internet pode mandar uma mensagem falsa** para esse endereço, dizendo, por exemplo, "pagamento aprovado". Sem validação, o sistema acredita e libera o produto de graça.

Este serviço resolve isso: **só mensagens comprovadamente enviadas pelo provedor são processadas.**

---

## ⚙️ Como funciona

Toda mensagem passa por uma sequência de verificações. Se falhar em qualquer etapa, ela é barrada ali mesmo:

```mermaid
flowchart TD
    A["Webhook chega<br/>(corpo bruto preservado)"] --> B{"1. Autenticidade<br/>assinatura, horário ou token"}
    B -- falhou --> X["401 · rejeitado"]
    B -- ok --> C{"2. JSON válido?"}
    C -- não --> Y["400 · JSON inválido"]
    C -- sim --> D{"3. Id já processado?"}
    D -- sim --> Z["200 · ignorado (duplicado)"]
    D -- não --> E["4. Processa e anota o id · 200"]
```

### Como a assinatura HMAC funciona

1. O provedor e o seu servidor combinam uma **chave secreta**, que nunca viaja junto com a mensagem.
2. Antes de enviar, o provedor calcula `HMAC-SHA256(chave, mensagem)` e manda o resultado num cabeçalho.
3. O servidor recalcula o HMAC com a sua cópia da chave e compara.
4. Se for igual, a mensagem é autêntica e não foi alterada. Se for diferente, é rejeitada.

Mudar **um único caractere** da mensagem ou da chave muda a assinatura inteira, por isso é impossível falsificar sem conhecer a chave.

---

## 🛡️ Proteções implementadas

| Proteção | Contra o quê | Como |
|---|---|---|
| **Assinatura HMAC-SHA256** | Mensagens falsas ou adulteradas | Recalcula a assinatura com a chave secreta e compara |
| **Comparação em tempo constante** | *Timing attack*, que descobre a assinatura medindo o tempo de resposta | `crypto.timingSafeEqual` em vez de `===` |
| **Corpo bruto preservado** | Falsos negativos causados por reformatação do JSON | `express.raw()`: valida os bytes exatos e só depois lê o JSON |
| **Timestamp com tolerância de 5 min** | *Replay attack*, o reenvio de uma mensagem verdadeira antiga | O horário entra na assinatura (`HMAC(chave, "horário.corpo")`) |
| **Idempotência** | Processar o mesmo evento duas vezes (ex.: cobrar em dobro) | Guarda os ids processados e responde `200` para repetidos |
| **Validação de configuração** | Subir o servidor sem as chaves | O servidor não inicia se faltar alguma variável no `.env` |

---

## 🔌 Provedores suportados

Cada provedor assina de um jeito diferente:

| | GitHub | Stripe | Hotmart |
|---|---|---|---|
| **Rota** | `POST /webhook/github` | `POST /webhook/stripe` | `POST /webhook/hotmart` |
| **Cabeçalho** | `X-Hub-Signature-256` | `Stripe-Signature` | `X-HOTMART-HOTTOK` |
| **Formato** | `sha256=<hex>` | `t=<timestamp>,v1=<hex>` | token fixo |
| **Usa HMAC?** | ✅ do corpo | ✅ de `timestamp.corpo` | ❌ |
| **Protege contra replay?** | ❌ | ✅ (5 min) | ❌ |
| **Id do evento** | cabeçalho `X-GitHub-Delivery` | campo `id` do JSON | campo `id` do JSON |

> 💡 A Hotmart não usa HMAC: ela envia o próprio token secreto em cada requisição. É mais simples, porém mais fraco, porque quem interceptar uma mensagem descobre o token e não há detecção de adulteração.

Há também uma rota de teste, `POST /webhook`, com formato próprio (`x-signature` + `x-timestamp`), usada para simular ataques.

Cada provedor é um módulo independente com o mesmo contrato (`verificar()` e `idDoEvento()`), e o servidor aplica o mesmo fluxo a todos (*padrão Strategy*). Adicionar um provedor novo é criar um arquivo em `src/provedores/` e registrar a rota.

---

## 📁 Estrutura

```
src/
├── server.js             # rotas e fluxo de verificação
├── assinatura.js         # funções de segurança compartilhadas
└── provedores/
    ├── proprio.js        # formato de teste (x-signature + x-timestamp)
    ├── github.js
    ├── stripe.js
    └── hotmart.js
scripts/
├── enviar-webhook.js     # simula ataques na rota de teste
└── simular-provedor.js   # simula webhooks do GitHub, Stripe e Hotmart
estudos/
└── hmac-basico.js        # experimentos iniciais com HMAC
.env.example              # modelo das variáveis de ambiente
```

---

## 🚀 Como rodar

**Pré-requisitos:** Node.js 18 ou superior e Git.

```bash
# 1. Clone o repositório
git clone https://github.com/MaduSantoss/webhook-signature-service.git
cd webhook-signature-service

# 2. Instale as dependências
npm install

# 3. Crie o arquivo de configuração e preencha as chaves
cp .env.example .env

# 4. Inicie o servidor
node src/server.js
```

Variáveis do `.env`:

| Variável | Para quê |
|---|---|
| `WEBHOOK_SECRET` | Chave da rota de teste `/webhook` |
| `GITHUB_WEBHOOK_SECRET` | Secret configurado no webhook do GitHub |
| `STRIPE_WEBHOOK_SECRET` | Signing secret do painel do Stripe (`whsec_...`) |
| `HOTMART_HOTTOK` | Hottok de verificação do painel da Hotmart |

Para gerar uma chave forte:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 🧪 Como testar

Com o servidor rodando, abra outro terminal.

### Ataques na rota de teste

```bash
node scripts/enviar-webhook.js valido              # 200 Recebido
node scripts/enviar-webhook.js adulterado          # 401 Assinatura inválida
node scripts/enviar-webhook.js chave-errada        # 401 Assinatura inválida
node scripts/enviar-webhook.js sem-assinatura      # 401 Assinatura inválida
node scripts/enviar-webhook.js replay              # 401 Requisição expirada
node scripts/enviar-webhook.js timestamp-alterado  # 401 Assinatura inválida
node scripts/enviar-webhook.js duplicado           # 200 Recebido → 200 Já processado
```

| Teste | Simula | Bloqueado por |
|---|---|---|
| `adulterado` | Valor alterado no caminho | Assinatura HMAC |
| `chave-errada` | Atacante assina sem a chave certa | Assinatura HMAC |
| `sem-assinatura` | Requisição sem assinatura | Assinatura HMAC |
| `replay` | Mensagem legítima reenviada 10 min depois | Timestamp |
| `timestamp-alterado` | Reenvio com o horário trocado | Assinatura (o horário faz parte dela) |
| `duplicado` | Provedor reenvia o mesmo evento | Idempotência |

### Formato real dos provedores

```bash
node scripts/simular-provedor.js github valido    # 200 Recebido
node scripts/simular-provedor.js github falso     # 401 Assinatura inválida
node scripts/simular-provedor.js stripe valido    # 200 Recebido
node scripts/simular-provedor.js stripe falso     # 401 Assinatura inválida
node scripts/simular-provedor.js hotmart valido   # 200 Recebido
node scripts/simular-provedor.js hotmart falso    # 401 Hottok inválido
```

### Com o GitHub de verdade

Testado com webhooks reais do GitHub usando o [ngrok](https://ngrok.com) para expor o servidor local:

1. Rode `ngrok http 3000` e copie o endereço `https://...`.
2. No repositório, vá em **Settings → Webhooks → Add webhook**:
   - **Payload URL:** `<endereço do ngrok>/webhook/github`
   - **Content type:** `application/json`
   - **Secret:** o mesmo valor de `GITHUB_WEBHOOK_SECRET`
3. O GitHub envia um `ping` na hora, e o servidor mostra `✅ [github] Webhook autêntico processado`.
4. Em **Recent Deliveries → Redeliver**, o GitHub reenvia o evento com o mesmo id, e o servidor mostra `⚠️ Evento duplicado ignorado`.

---

## ⚠️ Limitações e próximos passos

- **Ids processados ficam em memória.** Ao reiniciar o servidor, a lista é apagada. Em produção, ela ficaria num banco de dados (PostgreSQL com restrição `UNIQUE` ou Redis com expiração).
- **O processamento acontece dentro da requisição.** Em produção, o ideal é responder `200` na hora e processar o evento numa fila (BullMQ, SQS), porque os provedores têm limite de tempo de resposta.
- **Testes automatizados.** Os cenários dos scripts podem virar uma suíte rodando com `npm test`.
- **Rotação de chaves.** Aceitar a chave antiga e a nova ao mesmo tempo durante a troca.

---

## 📚 O que aprendi

- Como o HMAC garante **autenticidade** e **integridade** de uma mensagem.
- Por que comparar segredos com `===` é inseguro (*timing attack*).
- Por que validar o **corpo bruto**, e não o JSON já interpretado.
- Como timestamps assinados impedem **replay attacks**.
- Por que **idempotência** é essencial em sistemas de pagamento.
- Que cada provedor implementa segurança de forma diferente, e como isolar essas diferenças num design extensível.
- Boas práticas com segredos: `.env`, `.gitignore` e `.env.example`.

---

## 🛠️ Tecnologias

Node.js · Express · módulo nativo `crypto` · dotenv · ngrok

## 📄 Licença

MIT. Veja o arquivo [LICENSE](LICENSE).