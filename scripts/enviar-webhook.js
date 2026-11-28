const mensagem = JSON.stringify({ evento: 'compra.aprovada', valor: 100 });

fetch('http://localhost:3000/webhook', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: mensagem,
})
  .then((resposta) => resposta.text())
  .then((texto) => console.log('Resposta do servidor:', texto))
  .catch((erro) => console.error('Erro ao enviar:', erro.message));