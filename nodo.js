/* nodo.js 3.0.0 - biblioteca do site para o servidor Nodo. Servida pelo proprio Nodo em /nodo.js */
(function () {
  "use strict";
  var cur = document.currentScript;
  var base = location.origin;
  try { if (cur && cur.src) base = new URL(cur.src).origin; } catch (e) {}
  var RE_NOME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;   // colecao: nao comeca com _ (esses nomes sao internos do Nodo)
  var RE_ID = /^[A-Za-z0-9_-]{1,64}$/;
  var RE_CAMPO = /^[A-Za-z0-9_.-]{1,64}$/;

  // Todo erro do Nodo e um NodoErro: .message (texto para mostrar), .status (HTTP, 0 = sem resposta),
  // .codigo (texto estavel para o seu codigo testar), .rede (true = nao chegou ao servidor).
  function NodoErro(msg, info) {
    var e = new Error(msg);
    info = info || {};
    e.name = "NodoErro";
    e.status = info.status || 0;
    e.codigo = info.codigo || "erro";
    e.rede = !!info.rede;
    e.tentarDeNovo = !!info.tentarDeNovo;
    return e;
  }
  function rejeita(msg, codigo) { return Promise.reject(NodoErro(msg, { codigo: codigo })); }
  function avisaChave() {
    var h = location.hostname;
    if (N.chave && !/^(localhost|127\.|\[?::1\]?$)/.test(h))
      console.warn("[Nodo] ATENCAO: a chave de administrador esta no codigo desta pagina. Qualquer visitante pode copia-la. Use Nodo.login() apenas em ferramentas suas.");
  }

  // Nunca manda chave nem token por http:// puro fora da sua rede (so https, localhost, redes privadas e .local).
  function canalSeguro(s) {
    try {
      var u = new URL(s);
      if (u.protocol === "https:") return true;
      return /^(localhost|\[?::1\]?|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[^.]+\.local)$/.test(u.hostname);
    } catch (e) { return false; }
  }

  var N = window.Nodo = {
    versao: "3.0.0",
    servidor: base,
    chave: null,       // chave de administrador (so em ferramentas SUAS; prefira Nodo.login)
    token: null,       // token de sessao obtido com Nodo.login (vale por algumas horas, so para o seu IP)
    timeout: 15000,    // ms ate desistir de uma requisicao
    tentativas: 2,     // novas tentativas, so em leituras (GET), para falhas de rede e 502/503/504
    Erro: NodoErro,
    configurar: function (o) {
      o = o || {};
      if (o.servidor != null) {
        var u;
        try { u = new URL(String(o.servidor)); } catch (e) { throw NodoErro("endereco do servidor invalido: " + o.servidor, { codigo: "servidor_invalido" }); }
        if (u.protocol !== "http:" && u.protocol !== "https:") throw NodoErro("o servidor precisa ser http:// ou https://", { codigo: "servidor_invalido" });
        N.servidor = u.origin;
      }
      if (o.chave !== undefined) N.chave = o.chave ? String(o.chave) : null;
      if (o.token !== undefined) N.token = o.token ? String(o.token) : null;
      if (o.timeout != null) N.timeout = Math.max(1000, Number(o.timeout) || 15000);
      if (o.tentativas != null) N.tentativas = Math.min(5, Math.max(0, Number(o.tentativas) || 0));
      avisaChave();
      return N;
    },
    esc: function (t) {
      return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
      });
    },
    _f: function (m, p, b) {
      var maxTent = m === "GET" ? N.tentativas : 0, n = 0;
      function uma() {
        var h = { Accept: "application/json" };
        var corpo;
        if (b !== undefined) {
          try { corpo = JSON.stringify(b); } catch (e) { return rejeita("os dados nao puderam virar JSON (referencia circular?)", "dados_invalidos"); }
          if (corpo === undefined) return rejeita("dados invalidos", "dados_invalidos");
          h["Content-Type"] = "application/json";
        }
        if ((N.token || N.chave) && !canalSeguro(N.servidor)) return rejeita("o Nodo nao envia a chave por http:// fora da sua rede. Use https://", "exige_https");
        if (N.token) h.Authorization = "Bearer " + N.token;
        else if (N.chave) h["X-Nodo-Key"] = N.chave;
        var ctl = typeof AbortController !== "undefined" ? new AbortController() : null, tm = null;
        if (ctl) tm = setTimeout(function () { ctl.abort(); }, N.timeout);
        return fetch(N.servidor + p, { method: m, headers: h, body: corpo, mode: "cors", credentials: "omit", cache: "no-store", signal: ctl ? ctl.signal : undefined }).then(function (r) {
          return r.text().then(function (t) {
            clearTimeout(tm);
            var ct = (r.headers.get("content-type") || "").toLowerCase(), ehJson = ct.indexOf("json") >= 0, d = null;
            if (t) {
              try { d = JSON.parse(t); } catch (e) {
                // pagina de erro de proxy/CDN, HTML, texto... nunca devolvemos isso como se fosse dado
                throw NodoErro(r.ok ? "o servidor respondeu algo que nao e JSON valido" : "erro do servidor (HTTP " + r.status + ")", { status: r.status, codigo: r.ok ? "resposta_invalida" : "http_" + r.status, tentarDeNovo: r.status === 502 || r.status === 503 || r.status === 504 });
              }
              if (r.ok && !ehJson) throw NodoErro("o servidor respondeu com um tipo de conteudo inesperado", { status: r.status, codigo: "resposta_invalida" });
            }
            if (!r.ok) throw NodoErro((d && d.erro) || "erro HTTP " + r.status, { status: r.status, codigo: (d && d.codigo) || "http_" + r.status, tentarDeNovo: r.status === 502 || r.status === 503 || r.status === 504 });
            return d;
          });
        }, function (e) {
          clearTimeout(tm);
          var abortou = e && e.name === "AbortError";
          throw NodoErro(abortou ? "o servidor demorou demais para responder" : "nao foi possivel falar com o servidor Nodo em " + N.servidor + ". Ele esta ligado? O endereco, o HTTPS e a lista 'origens' do nodo.conf estao corretos?", { codigo: abortou ? "tempo_esgotado" : "rede", rede: true, tentarDeNovo: true });
        });
      }
      function ciclo() {
        return uma().catch(function (e) {
          if (e && e.tentarDeNovo && n < maxTent) { n++; return new Promise(function (ok) { setTimeout(ok, 300 * n * n); }).then(ciclo); }
          throw e;
        });
      }
      return ciclo();
    },
    // Entra como administrador sem deixar a chave guardada: troca a chave por um token de sessao (so em memoria desta pagina).
    login: function (chave) {
      if (!chave) return rejeita("informe a chave", "chave_ausente");
      if (!canalSeguro(N.servidor)) return rejeita("o Nodo nao envia a chave por http:// fora da sua rede. Use https://", "exige_https");
      var antes = N.chave, antesT = N.token;
      N.chave = null; N.token = null;
      return N._f("POST", "/api/_login", { chave: String(chave) }).then(function (d) {
        if (!d || typeof d.token !== "string") throw NodoErro("resposta de login invalida", { codigo: "resposta_invalida" });
        N.token = d.token;
        return d;
      }, function (e) { N.chave = antes; N.token = antesT; throw e; });
    },
    logout: function () {
      var t = N.token;
      N.token = null; N.chave = null;
      return t ? N._f("POST", "/api/_logout", {}).catch(function () { return null; }) : Promise.resolve(null);
    },
    saude: function () { return N._f("GET", "/api/_saude"); },
    colecao: function (nome) {
      if (typeof nome !== "string" || !RE_NOME.test(nome)) throw NodoErro("nome de colecao invalido: use letras, numeros, _ e - (ate 64), sem comecar com _", { codigo: "colecao_invalida" });
      var u = "/api/" + nome;
      function comId(id, fn) {
        if (typeof id !== "string" || !RE_ID.test(id)) return rejeita("id invalido: use o _id devolvido pelo Nodo", "id_invalido");
        return fn(u + "/" + id);
      }
      function objeto(d) {
        if (d === null || typeof d !== "object" || Array.isArray(d)) return rejeita("envie um objeto, por exemplo { nome: \"Maria\" }", "dados_invalidos");
        return null;
      }
      return {
        listar: function (f) {
          var q = new URLSearchParams();
          if (f != null) {
            if (typeof f !== "object") return rejeita("os filtros precisam ser um objeto", "filtro_invalido");
            var ks = Object.keys(f);
            for (var i = 0; i < ks.length; i++) {
              var k = ks[i], v = f[k];
              if (!RE_CAMPO.test(k)) return rejeita("nome de filtro invalido: " + k, "filtro_invalido");
              if (v == null) continue;
              if (typeof v === "object") return rejeita("o filtro '" + k + "' precisa ser texto, numero ou booleano", "filtro_invalido");
              if (k === "limite" || k === "pular") {
                var num = Number(v);
                if (!isFinite(num) || num < 0 || Math.floor(num) !== num) return rejeita("'" + k + "' precisa ser um numero inteiro, zero ou maior", "filtro_invalido");
                v = num;
              }
              q.append(k, String(v));
            }
          }
          var qs = q.toString();
          return N._f("GET", u + (qs ? "?" + qs : "")).then(function (d) {
            if (!Array.isArray(d)) throw NodoErro("o servidor nao devolveu uma lista", { codigo: "resposta_invalida" });
            return d;
          });
        },
        obter: function (id) { return comId(id, function (p) { return N._f("GET", p); }); },
        criar: function (d) { return objeto(d) || N._f("POST", u, d); },
        atualizar: function (id, d) { return objeto(d) || comId(id, function (p) { return N._f("PUT", p, d); }); },
        remover: function (id) { return comId(id, function (p) { return N._f("DELETE", p); }); }
      };
    }
  };
})();
