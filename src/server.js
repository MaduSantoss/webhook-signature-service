require('dotenv').config({ quiet: true });
const { criarApp, chavesFaltando } = require('./app');

const PORTA = process.env.PORT || 3000;

const faltando = chavesFaltando();
if (faltando.length > 0) {
  console.error(`Erro: defina ${faltando.join(', ')} no arquivo .env`);
  process.exit(1);
}

criarApp().listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});
