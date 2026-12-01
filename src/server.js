require('dotenv').config({ quiet: true });
const express = require('express');
const {
  montarConteudoAssinado,
  assinaturaValida,
  timestampRecente,
} = require('./assinatura');

const app = express();
const PORTA = 3000;
const SEGREDO = process.env.WEBHOOK_SECRET;
const TOLERANCIA_SEGUNDOS = 300;

const eventosProcessados = new Set();

if (!SEGREDO) {
  console.error('Erro: defina WEBHOOK_SECRET no arquivo .env');
  process.exit(1);
}

app.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).send('Corpo inválido');
  }

  const assinatura = req.get('x-signature');
  const timestamp = req.get('x-timestamp');

  if (!timestampRecente(timestamp, TOLERANCIA_SEGUNDOS)) {
    console.log('❌ Timestamp ausente ou expirado. Webhook rejeitado.');
    return res.status(401).send('Requisição expirada');
  }

  const conteudo = montarConteudoAssinado(timestamp, req.body);
  if (!assinaturaValida(conteudo, assinatura, SEGREDO)) {
    console.log('❌ Assinatura inválida. Webhook rejeitado.');
    return res.status(401).send('Assinatura inválida');
  }

  let evento;
  try {
    evento = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).send('JSON inválido');
  }

  if (!evento || !evento.id) {
    return res.status(400).send('Evento sem id');
  }

  if (eventosProcessados.has(evento.id)) {
    console.log('⚠️  Evento duplicado ignorado:', evento.id);
    return res.status(200).send('Já processado');
  }

  eventosProcessados.add(evento.id);
  console.log('✅ Webhook autêntico processado:', evento);
  res.status(200).send('Recebido');
});

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});