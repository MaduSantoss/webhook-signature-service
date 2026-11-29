require('dotenv').config({ quiet: true });
const { gerarAssinatura } = require('../src/assinatura');

const modo = process.argv[2] || 'valido';
const SEGREDO = process.env.WEBHOOK_SECRET;

let mensagem = JSON.stringify({ evento: 'compra.aprovada', valor: 100 });
let assinatura = gerarAssinatura(mensagem, SEGREDO);

if (modo === 'adulterado') {
    mensagem = mensagem.replace('100', '1000000');
}

if (modo === 'chave-errada') {
    assinatura = gerarAssinatura(mensagem, 'chave_do_hacker');
}

const headers = { 'Content-Type': 'application/json' };

if (modo !== 'sem-assinatura') {
    headers['x-signature'] = assinatura;
}

fetch('http://localhost:3000/webhook', { method: 'POST', headers, body: mensagem })
    .then(async (resposta) => {
    console.log(`[${modo}] Status ${resposta.status}: ${await resposta.text()}`);
    })
    .catch((erro) => console.error('Erro ao enviar:', erro.message));