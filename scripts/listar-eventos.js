require('dotenv').config({ quiet: true });
const { DatabaseSync } = require('node:sqlite');

const banco = new DatabaseSync(process.env.DATABASE_PATH || 'webhooks.db');
const eventos = banco.prepare('SELECT * FROM eventos_processados ORDER BY recebido_em').all();

console.table(eventos);