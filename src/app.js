const express = require('express');

const provedores = {
  proprio: require('./provedores/proprio'),
  github: require('./provedores/github'),
  stripe: require('./provedores/stripe'),
  hotmart: require('./provedores/hotmart'),
};

function chavesFaltando() {
  return Object.values(provedores)
    .map((provedor) => provedor.variavelSegredo)
    .filter((variavel) => !process.env[variavel]);
}

function criarApp() {
  const app = express();
  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  const eventosProcessados = new Set();

  function criarRota(provedor) {
    return (req, res) => {
      const segredo = process.env[provedor.variavelSegredo];

      if (!Buffer.isBuffer(req.body)) {
        return res.status(400).send('Corpo inválido');
      }

      const erro = provedor.verificar(req, segredo);
      if (erro) {
        console.log(`❌ [${provedor.nome}] ${erro}. Webhook rejeitado.`);
        return res.status(401).send(erro);
      }

      let evento;
      try {
        evento = JSON.parse(req.body.toString('utf8'));
      } catch {
        return res.status(400).send('JSON inválido');
      }

      const id = provedor.idDoEvento(req, evento || {});
      if (!id) {
        return res.status(400).send('Evento sem id');
      }

      const chave = `${provedor.nome}:${id}`;
      if (eventosProcessados.has(chave)) {
        console.log(`⚠️  [${provedor.nome}] Evento duplicado ignorado: ${id}`);
        // 200 (e não erro), para o provedor parar de reenviar
        return res.status(200).send('Já processado');
      }

      eventosProcessados.add(chave);
      console.log(`✅ [${provedor.nome}] Webhook autêntico processado: ${id}`);
      res.status(200).send('Recebido');
    };
  }

  // Corpo bruto: a assinatura é calculada sobre os bytes exatos recebidos
  const corpoBruto = express.raw({ type: '*/*' });

  app.post('/webhook', corpoBruto, criarRota(provedores.proprio));
  app.post('/webhook/github', corpoBruto, criarRota(provedores.github));
  app.post('/webhook/stripe', corpoBruto, criarRota(provedores.stripe));
  app.post('/webhook/hotmart', corpoBruto, criarRota(provedores.hotmart));

  return app;
}

module.exports = { criarApp, chavesFaltando };
