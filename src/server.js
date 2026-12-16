require('dotenv').config({ quiet: true });
const { criarApp, chavesFaltando } = require('./app');
const { abrirBanco } = require('./banco');

const PORTA = process.env.PORT || 3000;
const CAMINHO_BANCO = process.env.DATABASE_PATH || 'webhooks.db';

const faltando = chavesFaltando();
if (faltando.length > 0) {
  console.error(`Erro: defina ${faltando.join(', ')} no arquivo .env`);
  process.exit(1);
}

const banco = abrirBanco(CAMINHO_BANCO);

criarApp({ banco }).listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});