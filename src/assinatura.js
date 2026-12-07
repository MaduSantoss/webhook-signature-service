const crypto = require('crypto');

function gerarAssinatura(conteudo, segredo) {
  return crypto.createHmac('sha256', segredo).update(conteudo).digest('hex');
}

function montarConteudoAssinado(timestamp, corpo) {
  return Buffer.concat([Buffer.from(`${timestamp}.`), Buffer.from(corpo)]);
}

function compararSeguro(esperado, recebido) {
  if (typeof esperado !== 'string' || typeof recebido !== 'string') return false;

  const a = Buffer.from(esperado, 'utf8');
  const b = Buffer.from(recebido, 'utf8');
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

function timestampRecente(timestamp, toleranciaSegundos) {
  const enviadoEm = Number(timestamp);
  if (!Number.isInteger(enviadoEm)) return false;

  const agora = Math.floor(Date.now() / 1000);
  return Math.abs(agora - enviadoEm) <= toleranciaSegundos;
}

module.exports = { gerarAssinatura, montarConteudoAssinado, compararSeguro, timestampRecente };