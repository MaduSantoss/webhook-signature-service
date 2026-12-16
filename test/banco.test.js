const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { abrirBanco } = require('../src/banco');

test('registra um evento novo e recusa o mesmo evento de novo', () => {
  const banco = abrirBanco(':memory:');
  assert.strictEqual(banco.registrarEvento('stripe', 'evt_1'), true);
  assert.strictEqual(banco.registrarEvento('stripe', 'evt_1'), false);
  banco.fechar();
});

test('o mesmo id em provedores diferentes conta como eventos diferentes', () => {
  const banco = abrirBanco(':memory:');
  assert.strictEqual(banco.registrarEvento('stripe', 'abc'), true);
  assert.strictEqual(banco.registrarEvento('hotmart', 'abc'), true);
  banco.fechar();
});

test('lembra dos eventos depois de fechar e abrir o banco (reinício do servidor)', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'webhook-'));
  const arquivo = path.join(pasta, 'teste.db');

  const antes = abrirBanco(arquivo);
  antes.registrarEvento('github', 'entrega-1');
  antes.fechar();

  const depois = abrirBanco(arquivo);
  assert.strictEqual(depois.registrarEvento('github', 'entrega-1'), false);
  depois.fechar();

  fs.rmSync(pasta, { recursive: true, force: true });
});