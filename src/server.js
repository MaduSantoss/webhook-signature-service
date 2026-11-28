const express = require('express');

const app = express();
const PORTA = 3000;

app.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    const corpoBruto = req.body.toString('utf8');

    console.log('--- Webhook recebido! ---');
    console.log('Corpo:', corpoBruto);

    res.status(200).send('Recebido');
});

app.listen(PORTA, () => {
    console.log(`Servidor rodando em http://localhost:${PORTA}`);
});