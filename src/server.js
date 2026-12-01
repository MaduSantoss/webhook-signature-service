require('dotenv').config({ quiet: true });
const express = require('express');

const provedores = [
  require('./provedores/proprio'),
  require('./provedores/github'),
  require('./provedores/stripe'),
  require('./provedores/hotmart'),
];

const app = express();
const PORTA = 3000;

// Guarda os eventos já processados, no formato "provedor:id"
const eventosProcessados = new Set();

// Se faltar alguma chave no .env, o servidor nem liga
for (const provedor of provedores) {
  if (!process.env[provedor.variavelSegredo]) {
    console.error(`Erro: defina ${provedor.variavelSegredo} no arquivo .env`);
    process.exit(1);
  }
}

// Cria a rota de um provedor. A lógica é a mesma para todos:
// validar -> ler o JSON -> checar duplicado -> processar
function criarRota(provedor) {
  const segredo = process.env[provedor.variavelSegredo];

  return (req, res) => {
    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).send('Corpo inválido');
    }

    // 1. Validação específica de cada provedor
    const erro = provedor.verificar(req, segredo);
    if (erro) {
      console.log(`❌ [${provedor.nome}] ${erro}. Webhook rejeitado.`);
      return res.status(401).send(erro);
    }

    // 2. Só depois de validar, lê o JSON
    let evento;
    try {
      evento = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.status(400).send('JSON inválido');
    }

    // 3. Idempotência
    const id = provedor.idDoEvento(req, evento);
    if (!id) {
      return res.status(400).send('Evento sem id');
    }

    const chave = `${provedor.nome}:${id}`;
    if (eventosProcessados.has(chave)) {
      console.log(`⚠️  [${provedor.nome}] Evento duplicado ignorado: ${id}`);
      return res.status(200).send('Já processado');
    }

    eventosProcessados.add(chave);
    console.log(`✅ [${provedor.nome}] Webhook autêntico processado: ${id}`);
    res.status(200).send('Recebido');
  };
}

// Aceita qualquer tipo de conteúdo e guarda o corpo bruto
const corpoBruto = express.raw({ type: '*/*' });

app.post('/webhook', corpoBruto, criarRota(provedores[0]));
app.post('/webhook/github', corpoBruto, criarRota(provedores[1]));
app.post('/webhook/stripe', corpoBruto, criarRota(provedores[2]));
app.post('/webhook/hotmart', corpoBruto, criarRota(provedores[3]));

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});