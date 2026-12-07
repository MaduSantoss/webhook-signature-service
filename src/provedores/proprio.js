const {
  gerarAssinatura,
  montarConteudoAssinado,
  compararSeguro,
  timestampRecente,
} = require('../assinatura');

module.exports = {
  nome: 'proprio',
  variavelSegredo: 'WEBHOOK_SECRET',

  verificar(req, segredo) {
    const timestamp = req.get('x-timestamp');
    if (!timestampRecente(timestamp, 300)) return 'Requisição expirada';

    const esperada = gerarAssinatura(montarConteudoAssinado(timestamp, req.body), segredo);
    if (!compararSeguro(esperada, req.get('x-signature'))) return 'Assinatura inválida';

    return null;
  },

  idDoEvento(req, evento) {
    return evento.id;
  },
};