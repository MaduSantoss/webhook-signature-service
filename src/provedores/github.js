// GitHub
// Cabeçalho: X-Hub-Signature-256: sha256=<HMAC do corpo em hexadecimal>
// Não tem timestamp. O id da entrega vem no cabeçalho X-GitHub-Delivery.
const { gerarAssinatura, compararSeguro } = require('../assinatura');

module.exports = {
  nome: 'github',
  variavelSegredo: 'GITHUB_WEBHOOK_SECRET',

  verificar(req, segredo) {
    const esperada = 'sha256=' + gerarAssinatura(req.body, segredo);
    if (!compararSeguro(esperada, req.get('x-hub-signature-256'))) return 'Assinatura inválida';

    return null;
  },

  idDoEvento(req) {
    return req.get('x-github-delivery');
  },
};