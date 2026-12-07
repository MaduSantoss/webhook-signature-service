const { test } = require('node:test');
const assert = require('node:assert');
const {
  gerarAssinatura,
  compararSeguro,
  timestampRecente,
} = require('../src/assinatura');

test('gera a mesma assinatura do exemplo oficial do GitHub', () => {
  const assinatura = gerarAssinatura('Hello, World!', "It's a Secret to Everybody");
  assert.strictEqual(
    assinatura,
    '757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17',
  );
});

test('mudar um caractere da mensagem muda a assinatura', () => {
  const a = gerarAssinatura('{"valor":100}', 'chave');
  const b = gerarAssinatura('{"valor":101}', 'chave');
  assert.notStrictEqual(a, b);
});

test('compararSeguro aceita textos iguais e recusa diferentes', () => {
  assert.strictEqual(compararSeguro('abc', 'abc'), true);
  assert.strictEqual(compararSeguro('abc', 'abd'), false);
  assert.strictEqual(compararSeguro('abc', 'abcd'), false);
  assert.strictEqual(compararSeguro('abc', undefined), false);
});

test('timestampRecente aceita agora e recusa horários antigos ou inválidos', () => {
  const agora = Math.floor(Date.now() / 1000);
  assert.strictEqual(timestampRecente(String(agora), 300), true);
  assert.strictEqual(timestampRecente(String(agora - 600), 300), false);
  assert.strictEqual(timestampRecente('abc', 300), false);
  assert.strictEqual(timestampRecente(undefined, 300), false);
});
