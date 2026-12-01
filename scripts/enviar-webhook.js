require('dotenv').config({ quiet: true });
const { gerarAssinatura, montarConteudoAssinado } = require('../src/assinatura');

const modo = process.argv[2] || 'valido';
const SEGREDO = process.env.WEBHOOK_SECRET;

const agora = Math.floor(Date.now() / 1000);
const dezMinutosAtras = agora - 600;

let mensagem = JSON.stringify({ evento: 'compra.aprovada', valor: 100 });
let timestamp = agora;

if (modo === 'replay') {
  timestamp = dezMinutosAtras;
}

let assinatura = gerarAssinatura(montarConteudoAssinado(timestamp, mensagem), SEGREDO);

if (modo === 'adulterado') {
  mensagem = mensagem.replace('100', '1000000');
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

fetch('http://localhost:3000/webhook', { method: 'POST', headers, body: mensagem })
  .then(async (resposta) => {
    console.log(`[${modo}] Status ${resposta.status}: ${await resposta.text()}`);
  })
  .catch((erro) => console.error('Erro ao enviar:', erro.message));