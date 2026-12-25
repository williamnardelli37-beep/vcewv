const $ = s => document.querySelector(s);
const reais = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function el(tag, texto, classe) { const e = document.createElement(tag); if (texto != null) e.textContent = texto; if (classe) e.className = classe; return e; }
async function api(metodo, caminho, corpo, token) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = 'Bearer ' + token;
  let r;
  try { r = await fetch('/api/' + caminho, { method: metodo, headers: h, body: corpo && JSON.stringify(corpo), cache: 'no-store' }); }
  catch (e) { throw new Error('Sem conexão com o servidor. Confira se o Nodo está ligado.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || 'Erro ' + r.status);
  return d;
}
