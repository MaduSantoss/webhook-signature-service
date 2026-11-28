const crypto = require('crypto');

const chaveSecreta = 'inha_chave_super_secreta';

const mensagem = '{"evento ":"compra.aprovada","valor":100}';

const assinatura = crypto
  .createHmac('sha256', chaveSecreta) 
  .update(mensagem)                   
  .digest('hex');                     

console.log('Mensagem:  ', mensagem);
console.log('Assinatura:', assinatura);