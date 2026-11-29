require('dotenv').config({ quiet: true });
const express = require('express');
const { assinaturaValida } = require('./assinatura');

const app = express();
const PORTA = 3000;
const SEGREDO = process.env.WEBHOOK_SECRET;

if (!SEGREDO) {
    console.error('Erro: defina WEBHOOK_SECRET no arquivo .env');
    process.exit(1);
}

app.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    if (!Buffer.isBuffer(req.body)) {
        return res.status(400).send('Corpo inválido');
    }

    const assinatura = req.get('x-signature');

    if (!assinaturaValida(req.body, assinatura, SEGREDO)) {
        console.log('❌ Assinatura inválida. Webhook rejeitado.');
        return res.status(401).send('Assinatura inválida');
    }

    let evento;
    try {
        evento = JSON.parse(req.body.toString('utf8'));
    } catch {
        return res.status(400).send('JSON inválido');
    }

    console.log('✅ Webhook autêntico:', evento);
    res.status(200).send('Recebido');
});

app.listen(PORTA, () => {
    console.log(`Servidor rodando em http://localhost:${PORTA}`);
});