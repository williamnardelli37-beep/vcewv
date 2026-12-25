let produtos = [];
const carrinho = new Map();
const total = () => [...carrinho].reduce((s, [id, q]) => s + q * produtos.find(p => p._id === id).preco, 0);
function mudar(id, d) { const q = (carrinho.get(id) || 0) + d; q > 0 ? carrinho.set(id, Math.min(q, 99)) : carrinho.delete(id); desenhar(); }
function botao(t, f) { const b = el('button', t); b.type = 'button'; b.onclick = f; return b; }
function desenhar() {
  const c = $('#itens'); c.textContent = carrinho.size ? '' : 'Carrinho vazio.';
  let n = 0;
  for (const [id, q] of carrinho) {
    n += q;
    const l = el('div', null, 'linha'), a = el('span');
    a.append(botao('−', () => mudar(id, -1)), ' ' + q + ' ', botao('+', () => mudar(id, 1)));
    l.append(el('span', produtos.find(p => p._id === id).nome), a);
    c.append(l);
  }
  $('#contador').textContent = 'Carrinho (' + n + ')';
  $('#total').textContent = n ? 'Total: ' + reais(total()) : '';
}
async function carregar() {
  try {
    produtos = await api('GET', 'produtos');
    $('#aviso').textContent = produtos.length ? '' : 'Nenhum produto ainda. Cadastre na página do vendedor, neste computador.';
    for (const p of produtos) {
      const card = el('div', null, 'card');
      if (p.imagem) { const i = el('img'); i.src = p.imagem; i.alt = p.nome; card.append(i); }
      card.append(el('h3', p.nome), el('p', p.descricao), el('p', reais(p.preco), 'preco'), botao('Adicionar', () => mudar(p._id, 1)));
      $('#produtos').append(card);
    }
  } catch (e) { $('#aviso').textContent = e.message; }
}
$('#pedido').onsubmit = async e => {
  e.preventDefault();
  if (!carrinho.size) { $('#resposta').textContent = 'Adicione um produto.'; return; }
  const b = e.target.querySelector('button'); b.disabled = true;
  const dados = Object.fromEntries(new FormData(e.target));
  dados.itens = JSON.stringify([...carrinho].map(([id, q]) => ({ id, q })));
  dados.total = total().toFixed(2);
  try {
    const r = await api('POST', 'pedidos', dados);
    $('#resposta').textContent = 'Pedido enviado ao vendedor! Número: ' + r._id.slice(-6).toUpperCase();
    carrinho.clear(); e.target.reset(); desenhar();
  } catch (x) { $('#resposta').textContent = x.message; }
  b.disabled = false;
};
carregar();
