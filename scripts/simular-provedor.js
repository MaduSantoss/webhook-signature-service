// Simula os webhooks do GitHub, do Stripe e da Hotmart
// Uso: node scripts/simular-provedor.js <github|stripe|hotmart> [valido|falso]
require('dotenv').config({ quiet: true });
const crypto = require('crypto');
const { gerarAssinatura, montarConteudoAssinado } = require('../src/assinatura');

const provedor = process.argv[2];
const modo = process.argv[3] || 'valido';

// Num ataque, o hacker não conhece o segredo verdadeiro
function segredo(variavel) {
  return modo === 'falso' ? 'segredo_do_hacker' : process.env[variavel];
}

function montarGithub() {
  const corpo = JSON.stringify({ zen: 'Keep it logically awesome.', hook_id: 123 });
  return {
    corpo,
    headers: {
      'X-GitHub-Event': 'ping',
      'X-GitHub-Delivery': crypto.randomUUID(),
      'X-Hub-Signature-256': 'sha256=' + gerarAssinatura(corpo, segredo('GITHUB_WEBHOOK_SECRET')),
    },
  };
}

function montarStripe() {
  const corpo = JSON.stringify({
    id: `evt_${crypto.randomUUID()}`,
    type: 'payment_intent.succeeded',
    data: { object: { amount: 10000, currency: 'brl' } },
  });
  const t = Math.floor(Date.now() / 1000);
  const v1 = gerarAssinatura(montarConteudoAssinado(t, corpo), segredo('STRIPE_WEBHOOK_SECRET'));
  return {
    corpo,
    headers: { 'Stripe-Signature': `t=${t},v1=${v1}` },
  };
}

function montarHotmart() {
  const corpo = JSON.stringify({
    id: crypto.randomUUID(),
    event: 'PURCHASE_APPROVED',
    data: { product: { name: 'Curso X' }, purchase: { status: 'APPROVED' } },
  });
  return {
    corpo,
    headers: { 'X-HOTMART-HOTTOK': segredo('HOTMART_HOTTOK') },
  };
}

const montadores = { github: montarGithub, stripe: montarStripe, hotmart: montarHotmart };

if (!montadores[provedor]) {
  console.log('Uso: node scripts/simular-provedor.js <github|stripe|hotmart> [valido|falso]');
  process.exit(1);
}

const { corpo, headers } = montadores[provedor]();

fetch(`http://localhost:3000/webhook/${provedor}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: corpo,
})
  .then(async (resposta) => {
    console.log(`[${provedor} ${modo}] Status ${resposta.status}: ${await resposta.text()}`);
  })
  .catch((erro) => console.error('Erro ao enviar:', erro.message));