// Hotmart
// Cabeçalho: X-HOTMART-HOTTOK: <token fixo da sua conta>
// Atenção: a Hotmart NÃO usa HMAC. Ela envia o próprio token secreto.
const { compararSeguro } = require('../assinatura');

module.exports = {
  nome: 'hotmart',
  variavelSegredo: 'HOTMART_HOTTOK',

  verificar(req, segredo) {
    if (!compararSeguro(segredo, req.get('x-hotmart-hottok'))) return 'Hottok inválido';

    return null;
  },

  idDoEvento(req, evento) {
    return evento.id;
  },
};