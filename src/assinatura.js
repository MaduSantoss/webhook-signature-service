const crypto = require('crypto');

function gerarAssinatura(corpo, segredo) {
    return crypto.createHmac('sha256', segredo).update(corpo).digest('hex');
}

function assinaturaValida(corpo, assinaturaRecebida, segredo) {
    if (!assinaturaRecebida) return false;

    const esperada = Buffer.from(gerarAssinatura(corpo, segredo), 'utf8');
    const recebida = Buffer.from(assinaturaRecebida, 'utf8');

    if (esperada.length !== recebida.length) return false;

    return crypto.timingSafeEqual(esperada, recebida);
}

module.exports = { gerarAssinatura, assinaturaValida };