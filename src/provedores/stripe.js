// Stripe
// Cabeçalho: Stripe-Signature: t=<timestamp>,v1=<HMAC de "timestamp.corpo">
// É o mesmo esquema que você construiu no passo 5!
const {
  gerarAssinatura,
  montarConteudoAssinado,
  compararSeguro,
  timestampRecente,
} = require('../assinatura');

// Transforma "t=123,v1=abc,v0=xyz" em { t: '123', v1: ['abc'] }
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
    if (!timestampRecente(t, 300)) return 'Requisição expirada';

    const esperada = gerarAssinatura(montarConteudoAssinado(t, req.body), segredo);

    // O Stripe pode mandar mais de um v1 (quando você troca a chave)
    const algumaBate = v1.some((assinatura) => compararSeguro(esperada, assinatura));
    if (!algumaBate) return 'Assinatura inválida';

    return null;
  },

  idDoEvento(req, evento) {
    return evento.id;
  },
};