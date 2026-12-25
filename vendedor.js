let token = '', conhecidos = null, audio = null;
const ESTADOS = ['Nova', 'Em preparo', 'Entregue', 'Cancelada'];
function bip() { if (!audio) return; const o = audio.createOscillator(); o.frequency.value = 880; o.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.3); }
const erro = e => { $('#aviso').textContent = e.message; };
function apagar(colecao, id) {
  const b = el('button', 'Apagar', 's');
  b.onclick = () => { if (confirm('Apagar?')) api('DELETE', colecao + '/' + id, null, token).then(carregar, erro); };
  return b;
}
async function carregar() {
  const produtos = await api('GET', 'produtos', null, token);
  $('#lista').textContent = produtos.length ? '' : 'Nenhum produto.';
  for (const p of produtos) { const l = el('div', null, 'card linha'); l.append(el('span', p.nome + ' — ' + reais(p.preco)), apagar('produtos', p._id)); $('#lista').append(l); }
  const pedidos = await api('GET', 'pedidos', null, token);
  $('#pedidos').textContent = pedidos.length ? '' : 'Nenhum pedido.';
  if (conhecidos && pedidos.some(o => !conhecidos.has(o._id))) { bip(); document.title = '(Venda nova) Vendedor'; }
  conhecidos = new Set(pedidos.map(o => o._id));
  let vendido = 0, novas = 0;
  for (const o of pedidos.slice().reverse()) {
    let certo = 0, linhas = [];
    try {
      for (const i of JSON.parse(o.itens)) {
        const p = produtos.find(x => x._id === i.id), q = Math.max(0, Math.floor(i.q));
        if (p) certo += p.preco * q;
        linhas.push(q + 'x ' + (p ? p.nome : 'produto removido'));
      }
    } catch (e) { linhas = ['itens inválidos']; }
    const c = el('div', null, 'card');
    c.append(el('b', '#' + o._id.slice(-6).toUpperCase() + ' · ' + o.nome + ' · ' + o.telefone), el('p', o.endereco), el('p', linhas.join(', ')),
      el('p', 'Total pelos preços atuais: ' + reais(certo) + (Math.abs(certo - o.total) > 0.009 ? ' (o pedido informou ' + reais(o.total) + ', confira)' : '')));
    const estado = ESTADOS.includes(o.estado) ? o.estado : 'Nova';
    if (estado === 'Nova') novas++;
    if (estado === 'Entregue') vendido += certo;
    const sel = el('select');
    for (const e of ESTADOS) sel.append(el('option', e));
    sel.value = estado;
    sel.onchange = () => api('PUT', 'pedidos/' + o._id, { ...o, estado: sel.value }, token).then(carregar, erro);
    c.append(sel, ' ', apagar('pedidos', o._id));
    $('#pedidos').append(c);
  }
  $('#resumo').textContent = novas + ' venda(s) nova(s) · entregue: ' + reais(vendido);
}
$('#entrar').onsubmit = async e => {
  e.preventDefault(); $('#aviso').textContent = '';
  try { token = (await api('POST', '_login', { chave: $('#codigo').value.trim() })).token; $('#codigo').value = ''; $('#entrar').hidden = true; $('#area').hidden = false; await carregar(); }
  catch (x) { erro(x); }
};
$('#novo').onsubmit = async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target)); d.preco = Number(d.preco);
  try { await api('POST', 'produtos', d, token); e.target.reset(); await carregar(); } catch (x) { erro(x); }
};
$('#som').onclick = () => { audio = new AudioContext(); bip(); $('#som').textContent = 'Som ativado'; };
setInterval(() => { if (token && !document.activeElement?.matches('select')) carregar().catch(erro); }, 5000);
