require('dotenv').config({ quiet: true });
const crypto = require('node:crypto');
const { gerarAssinatura, montarConteudoAssinado } = require('../src/assinatura');

const modo = process.argv[2] || 'valido';
const SEGREDO = process.env.WEBHOOK_SECRET;

async function enviar(evento) {
  const agora = Math.floor(Date.now() / 1000);
  const dezMinutosAtras = agora - 600;

  let mensagem = JSON.stringify(evento);
  let timestamp = agora;

  if (modo === 'replay') {
    timestamp = dezMinutosAtras;
  }

  let assinatura = gerarAssinatura(montarConteudoAssinado(timestamp, mensagem), SEGREDO);

  if (modo === 'adulterado') {
    mensagem = mensagem.replace('"valor":100', '"valor":1000000');
  }

  if (modo === 'chave-errada') {
    assinatura = gerarAssinatura(montarConteudoAssinado(timestamp, mensagem), 'chave_do_hacker');
  }

  if (modo === 'timestamp-alterado') {
    assinatura = gerarAssinatura(montarConteudoAssinado(dezMinutosAtras, mensagem), SEGREDO);
  }

  const headers = {
    'Content-Type': 'application/json',
    'x-timestamp': String(timestamp),
  };

  if (modo !== 'sem-assinatura') {
    headers['x-signature'] = assinatura;
  }

  const resposta = await fetch('http://localhost:3000/webhook', {
    method: 'POST',
    headers,
    body: mensagem,
  });
  console.log(`[${modo}] Status ${resposta.status}: ${await resposta.text()}`);
}

async function main() {
  const evento = {
    id: `evt_${crypto.randomUUID()}`,
    evento: 'compra.aprovada',
    valor: 100,
  };

  await enviar(evento);

  if (modo === 'duplicado') {
    console.log('Reenviando o mesmo evento...');
    await enviar(evento);
  }
}

main().catch((erro) => console.error('Erro ao enviar:', erro.message));
