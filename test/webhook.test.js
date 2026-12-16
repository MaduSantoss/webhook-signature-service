const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');

process.env.WEBHOOK_SECRET = 'segredo_proprio_teste';
process.env.GITHUB_WEBHOOK_SECRET = 'segredo_github_teste';
process.env.STRIPE_WEBHOOK_SECRET = 'segredo_stripe_teste';
process.env.HOTMART_HOTTOK = 'hottok_teste';

const { criarApp } = require('../src/app');
const { abrirBanco } = require('../src/banco');
const { gerarAssinatura, montarConteudoAssinado } = require('../src/assinatura');

console.log = () => {};

let servidor;
let url;

beforeEach(async () => {
  servidor = criarApp({ banco: abrirBanco(':memory:') }).listen(0);;
  await new Promise((resolve) => servidor.once('listening', resolve));
  url = `http://localhost:${servidor.address().port}`;
});

afterEach(() => {
  servidor.close();
});

function agora() {
  return Math.floor(Date.now() / 1000);
}

function novoEvento() {
  return JSON.stringify({ id: `evt_${crypto.randomUUID()}`, evento: 'compra.aprovada', valor: 100 });
}

async function enviar(rota, corpo, headers = {}) {
  const resposta = await fetch(url + rota, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: corpo,
  });
  return { status: resposta.status, texto: await resposta.text() };
}

function cabecalhosProprio(corpo, { timestamp = agora(), segredo = process.env.WEBHOOK_SECRET } = {}) {
  return {
    'x-timestamp': String(timestamp),
    'x-signature': gerarAssinatura(montarConteudoAssinado(timestamp, corpo), segredo),
  };
}

test('proprio: aceita mensagem válida', async () => {
  const corpo = novoEvento();
  const r = await enviar('/webhook', corpo, cabecalhosProprio(corpo));
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.texto, 'Recebido');
});

test('proprio: rejeita mensagem adulterada', async () => {
  const corpo = novoEvento();
  const headers = cabecalhosProprio(corpo);
  const adulterado = corpo.replace('"valor":100', '"valor":1000000');
  const r = await enviar('/webhook', adulterado, headers);
  assert.strictEqual(r.status, 401);
});

test('proprio: rejeita assinatura feita com a chave errada', async () => {
  const corpo = novoEvento();
  const r = await enviar('/webhook', corpo, cabecalhosProprio(corpo, { segredo: 'chave_do_hacker' }));
  assert.strictEqual(r.status, 401);
});

test('proprio: rejeita mensagem sem assinatura', async () => {
  const r = await enviar('/webhook', novoEvento(), { 'x-timestamp': String(agora()) });
  assert.strictEqual(r.status, 401);
});

test('proprio: rejeita replay (mensagem de 10 minutos atrás)', async () => {
  const corpo = novoEvento();
  const r = await enviar('/webhook', corpo, cabecalhosProprio(corpo, { timestamp: agora() - 600 }));
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.texto, 'Requisição expirada');
});

test('proprio: rejeita replay com o horário trocado', async () => {
  const corpo = novoEvento();
  const antigos = cabecalhosProprio(corpo, { timestamp: agora() - 600 });
  const r = await enviar('/webhook', corpo, { ...antigos, 'x-timestamp': String(agora()) });
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.texto, 'Assinatura inválida');
});

test('proprio: processa um evento duplicado só uma vez', async () => {
  const corpo = novoEvento();
  const primeira = await enviar('/webhook', corpo, cabecalhosProprio(corpo));
  const segunda = await enviar('/webhook', corpo, cabecalhosProprio(corpo));
  assert.strictEqual(primeira.texto, 'Recebido');
  assert.strictEqual(segunda.status, 200);
  assert.strictEqual(segunda.texto, 'Já processado');
});

test('proprio: rejeita JSON inválido mesmo com assinatura válida', async () => {
  const corpo = 'isto não é json';
  const r = await enviar('/webhook', corpo, cabecalhosProprio(corpo));
  assert.strictEqual(r.status, 400);
});

test('proprio: rejeita evento sem id', async () => {
  const corpo = JSON.stringify({ evento: 'compra.aprovada' });
  const r = await enviar('/webhook', corpo, cabecalhosProprio(corpo));
  assert.strictEqual(r.status, 400);
});

function cabecalhosGithub(corpo, segredo = process.env.GITHUB_WEBHOOK_SECRET, entrega = crypto.randomUUID()) {
  return {
    'X-GitHub-Delivery': entrega,
    'X-Hub-Signature-256': 'sha256=' + gerarAssinatura(corpo, segredo),
  };
}

test('github: aceita webhook válido', async () => {
  const corpo = JSON.stringify({ zen: 'Keep it logically awesome.' });
  const r = await enviar('/webhook/github', corpo, cabecalhosGithub(corpo));
  assert.strictEqual(r.status, 200);
});

test('github: rejeita assinatura falsa', async () => {
  const corpo = JSON.stringify({ zen: 'Keep it logically awesome.' });
  const r = await enviar('/webhook/github', corpo, cabecalhosGithub(corpo, 'segredo_do_hacker'));
  assert.strictEqual(r.status, 401);
});

test('github: reentrega com o mesmo X-GitHub-Delivery é ignorada', async () => {
  const corpo = JSON.stringify({ zen: 'Keep it logically awesome.' });
  const headers = cabecalhosGithub(corpo);
  await enviar('/webhook/github', corpo, headers);
  const r = await enviar('/webhook/github', corpo, headers);
  assert.strictEqual(r.texto, 'Já processado');
});

function cabecalhoStripe(corpo, { t = agora(), segredo = process.env.STRIPE_WEBHOOK_SECRET } = {}) {
  const v1 = gerarAssinatura(montarConteudoAssinado(t, corpo), segredo);
  return { 'Stripe-Signature': `t=${t},v1=${v1}` };
}

test('stripe: aceita webhook válido', async () => {
  const corpo = novoEvento();
  const r = await enviar('/webhook/stripe', corpo, cabecalhoStripe(corpo));
  assert.strictEqual(r.status, 200);
});

test('stripe: rejeita assinatura falsa', async () => {
  const corpo = novoEvento();
  const r = await enviar('/webhook/stripe', corpo, cabecalhoStripe(corpo, { segredo: 'segredo_do_hacker' }));
  assert.strictEqual(r.status, 401);
});

test('stripe: rejeita webhook expirado', async () => {
  const corpo = novoEvento();
  const r = await enviar('/webhook/stripe', corpo, cabecalhoStripe(corpo, { t: agora() - 600 }));
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.texto, 'Requisição expirada');
});

test('hotmart: aceita hottok correto', async () => {
  const r = await enviar('/webhook/hotmart', novoEvento(), { 'X-HOTMART-HOTTOK': process.env.HOTMART_HOTTOK });
  assert.strictEqual(r.status, 200);
});

test('hotmart: rejeita hottok errado', async () => {
  const r = await enviar('/webhook/hotmart', novoEvento(), { 'X-HOTMART-HOTTOK': 'hottok_falso' });
  assert.strictEqual(r.status, 401);
  assert.strictEqual(r.texto, 'Hottok inválido');
});

test('health: responde que o servidor está no ar', async () => {
  const resposta = await fetch(url + '/health');
  assert.strictEqual(resposta.status, 200);
  assert.deepStrictEqual(await resposta.json(), { status: 'ok' });
});
