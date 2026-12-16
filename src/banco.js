const { DatabaseSync } = require('node:sqlite');

function abrirBanco(caminho) {
  const banco = new DatabaseSync(caminho);

  banco.exec(`
    CREATE TABLE IF NOT EXISTS eventos_processados (
      provedor    TEXT NOT NULL,
      id_evento   TEXT NOT NULL,
      recebido_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (provedor, id_evento)
    )
  `);

  const inserir = banco.prepare(
    'INSERT OR IGNORE INTO eventos_processados (provedor, id_evento) VALUES (?, ?)',
  );

  return {
    registrarEvento(provedor, idEvento) {
      const resultado = inserir.run(provedor, idEvento);
      return resultado.changes === 1;
    },

    fechar() {
      banco.close();
    },
  };
}

module.exports = { abrirBanco };