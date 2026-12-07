const {
  gerarAssinatura,
  montarConteudoAssinado,
  compararSeguro,
  timestampRecente,
  TOLERANCIA_SEGUNDOS,
} = require('../assinatura');

function lerCabecalho(cabecalho) {
  const partes = { t: null, v1: [] };

  for (const item of (cabecalho || '').split(',')) {
    const [chave, valor] = item.split('=');
    if (chave === 't') partes.t = valor;
    if (chave === 'v1') partes.v1.push(valor);
  }

  return partes;
}

module.exports = {
  nome: 'stripe',
  variavelSegredo: 'STRIPE_WEBHOOK_SECRET',

  verificar(req, segredo) {
    const { t, v1 } = lerCabecalho(req.get('stripe-signature'));
    if (!timestampRecente(t, TOLERANCIA_SEGUNDOS)) return 'Requisição expirada';

    const esperada = gerarAssinatura(montarConteudoAssinado(t, req.body), segredo);

    const algumaBate = v1.some((assinatura) => compararSeguro(esperada, assinatura));
    if (!algumaBate) return 'Assinatura inválida';

    return null;
  },

  idDoEvento(req, evento) {
    return evento.id;
  },
};
