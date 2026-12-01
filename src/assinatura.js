const crypto = require('crypto');

function gerarAssinatura(conteudo, segredo) {
    return crypto.createHmac('sha256', segredo).update(conteudo).digest('hex');
}

function montarConteudoAssinado(timestamp, corpo) {
    return Buffer.concat([Buffer.from(`${timestamp}.`), Buffer.from(corpo)]);
}

function assinaturaValida(conteudo, assinaturaRecebida, segredo) {
    if (!assinaturaRecebida) return false;

    const esperada = Buffer.from(gerarAssinatura(conteudo, segredo), 'utf8');
    const recebida = Buffer.from(assinaturaRecebida, 'utf8');

    if (esperada.length !== recebida.length) return false;

    return crypto.timingSafeEqual(esperada, recebida);
}

function timestampRecente(timestamp, toleranciaSegundos) {
    const enviadoEm = Number(timestamp);
    if (!Number.isInteger(enviadoEm)) return false;

    const agora = Math.floor(Date.now() / 1000);
    return Math.abs(agora - enviadoEm) <= toleranciaSegundos;
}

module.exports = { gerarAssinatura, montarConteudoAssinado, assinaturaValida, timestampRecente };