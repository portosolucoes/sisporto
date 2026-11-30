// Filtra contratos e contatos pelo cliente escolhido (tela "Novo chamado")
(function () {
  var cli = document.getElementById('cliente_id');
  if (!cli) return;
  function filtrar() {
    ['contrato_id', 'solicitante_id'].forEach(function (id) {
      var sel = document.getElementById(id);
      if (!sel) return;
      Array.prototype.forEach.call(sel.options, function (o) {
        if (!o.dataset.cliente) return;
        var mostra = o.dataset.cliente === cli.value;
        o.hidden = !mostra; o.disabled = !mostra;
        if (!mostra && o.selected) sel.value = '';
      });
    });
  }
  cli.addEventListener('change', filtrar); filtrar();
})();
// Marcar/desmarcar todos (aprovação de horas)
(function () {
  var t = document.getElementById('marcar-todos');
  if (!t) return;
  t.addEventListener('change', function () {
    document.querySelectorAll('input[name=ids]').forEach(function (c) { c.checked = t.checked; });
  });
})();

// Menu recolhível (celular)
(function () {
  var btn = document.querySelector('.menu-btn'), sombra = document.querySelector('.sombra');
  if (!btn) return;
  function abrir(sim) {
    document.body.classList.toggle('menu-aberto', sim);
    btn.setAttribute('aria-expanded', sim ? 'true' : 'false');
    if (sombra) sombra.hidden = !sim;
  }
  btn.addEventListener('click', function () { abrir(!document.body.classList.contains('menu-aberto')); });
  if (sombra) sombra.addEventListener('click', function () { abrir(false); });
  document.querySelectorAll('.side nav a').forEach(function (a) { a.addEventListener('click', function () { abrir(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') abrir(false); });
})();

// Anexos: só compactados até 20 MB – valida antes de enviar
(function () {
  var exts = ['.zip', '.rar', '.7z', '.gz', '.tgz', '.bz2', '.xz'];
  document.querySelectorAll('input[type=file][data-limite]').forEach(function (inp) {
    var erro = inp.parentNode.querySelector('.anexo-erro');
    inp.addEventListener('change', function () {
      var f = inp.files[0], msg = '';
      if (f) {
        var nome = f.name.toLowerCase();
        if (f.size > Number(inp.dataset.limite)) {
          msg = 'O arquivo tem ' + (f.size / 1048576).toFixed(1) + ' MB e o limite é 20 MB. Ele não será enviado: ' +
                'coloque-o no Google Drive (ou similar) e cole o link na mensagem.';
        } else if (!exts.some(function (e) { return nome.endsWith(e); })) {
          msg = 'Só são aceitos arquivos compactados (.zip, .rar, .7z). Compacte o arquivo e escolha de novo.';
        }
      }
      if (erro) { erro.textContent = msg; erro.hidden = !msg; }
      if (msg) inp.value = '';
    });
  });
})();

// Domínio de e-mail do cliente: preenche a partir do e-mail e limpa o que for digitado
(function () {
  var email = document.getElementById('email_financeiro'), dom = document.getElementById('dominio_email');
  if (!email || !dom) return;
  var publicos = ['gmail.com','googlemail.com','hotmail.com','hotmail.com.br','outlook.com','outlook.com.br','live.com',
    'msn.com','yahoo.com','yahoo.com.br','icloud.com','me.com','uol.com.br','bol.com.br','terra.com.br','ig.com.br',
    'globo.com','globomail.com','zipmail.com.br','proton.me','protonmail.com','aol.com'];
  var automatico = !dom.value;
  function limpar(v) {
    v = (v || '').trim().toLowerCase();
    if (v.indexOf('@') >= 0) v = v.split('@').pop();
    v = v.replace(/^[a-z]+:\/\//, '').split('/')[0].replace(/^www\./, '').replace(/[^a-z0-9.-]/g, '');
    return v;
  }
  email.addEventListener('input', function () {
    if (!automatico) return;
    var d = limpar(email.value.indexOf('@') >= 0 ? email.value : '');
    dom.value = publicos.indexOf(d) >= 0 ? '' : d;
  });
  dom.addEventListener('input', function () { automatico = !dom.value; });
  dom.addEventListener('blur', function () { dom.value = limpar(dom.value); });
})();

// Cronômetro do chamado: conta na tela, desconta em tempo real os outros cronômetros do mesmo saldo,
// avisa quando falta pouco e, no fim do saldo, pausa e pede para encerrar o apontamento
(function () {
  var el = document.querySelector('.cronometro');
  if (!el) return;
  var seg, rodando, limite, outros, inicio, enviado = false, avisado10 = false;
  var alerta = document.querySelector('.cron-alerta'), disp = document.querySelector('.cron-disp');
  function carregar(d) {
    seg = Number(d.segundos || 0); rodando = d.rodando === true || d.rodando === '1';
    limite = d.limite === '' || d.limite === null || d.limite === undefined ? null : Number(d.limite);
    outros = Number(d.outros_rodando !== undefined ? d.outros_rodando : (d.outros || 0)); inicio = Date.now();
  }
  carregar(el.dataset);
  function fmt(s) { s = Math.max(0, s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return [h, m, x].map(function (n) { return String(n).padStart(2, '0'); }).join(':'); }
  function avisar(txt) { if (!alerta) return; alerta.hidden = false; alerta.textContent = txt; }
  function tick() {
    var dec = Math.floor((Date.now() - inicio) / 1000);
    var atual = rodando ? seg + dec : seg;
    var lim = limite === null ? null : limite - dec * outros;   // os outros também estão consumindo
    if (lim !== null) {
      var falta = lim - atual;
      if (disp) disp.textContent = fmt(Math.max(falta, 0)).slice(0, 5).replace(':', 'h');
      if (rodando && falta <= 600 && falta > 0 && !avisado10) {
        avisado10 = true;
        avisar('Faltam menos de 10 minutos de saldo de horas. Prepare-se para encerrar a atuação.');
      }
      if (falta <= 0) {
        atual = Math.max(lim, 0); el.classList.add('esgotado');
        avisar('O saldo de horas acabou: pare a atuação e finalize o apontamento.');
        var f = document.getElementById('form-pausar');
        if (rodando && f && !enviado) { enviado = true; f.submit(); }
      }
    }
    el.textContent = fmt(atual);
  }
  tick();
  setInterval(tick, 1000);
  // sincroniza com o servidor (outros recursos/chamados podem ter iniciado ou parado)
  if (el.dataset.estado && window.fetch) setInterval(function () {
    fetch(el.dataset.estado, {credentials: 'same-origin'}).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && !enviado) carregar(d); }).catch(function () {});
  }, 30000);
  if (location.hash === '#cronometro' && document.getElementById('form-finalizar') && el.classList.contains('esgotado')) {
    document.querySelector('#form-finalizar textarea').focus();
  }
})();

// cadastro do recurso: perfil admin marca (e trava) todas as rotinas; trocar de perfil aplica o padrão do novo perfil
(function () {
  var sel = document.getElementById('perfil-recurso');
  if (!sel) return;
  var original = sel.value;
  var caixas = document.querySelectorAll('.rotinas input[type=checkbox]');
  var guardado = {};
  caixas.forEach(function (c) { guardado[c.value] = c.checked; });
  sel.addEventListener('change', function () {
    var p = sel.value;
    document.getElementById('nota-admin').hidden = p !== 'admin';
    caixas.forEach(function (c) {
      if (p === 'admin') { c.checked = true; c.disabled = true; return; }
      if (c.dataset.soAdmin === '1') { c.checked = false; c.disabled = true; return; }
      c.disabled = false;
      c.checked = p === original ? guardado[c.value] : (c.dataset.perfis || '').split(' ').indexOf(p) >= 0;
    });
  });
})();

// consultas SQL: Ctrl+Enter executa; filtro do dicionário de dados
(function () {
  var sql = document.getElementById('sql');
  if (sql) sql.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); sql.form.querySelector('[value=executar]').click(); }
  });
  var f = document.getElementById('filtro-tabelas');
  if (f) f.addEventListener('input', function () {
    var q = f.value.toLowerCase();
    document.querySelectorAll('.tabela-dic').forEach(function (d) {
      d.hidden = q && d.dataset.busca.toLowerCase().indexOf(q) < 0;
    });
  });
})();

// menu: lembra quais pastas ficaram abertas
(function () {
  var chave = 'sisporto.pastas';
  var abertas = {};
  try { abertas = JSON.parse(localStorage.getItem(chave) || '{}'); } catch (e) { abertas = {}; }
  document.querySelectorAll('details.pasta').forEach(function (d) {
    var n = d.dataset.pasta;
    if (abertas[n] && !d.open) d.open = true;
    d.addEventListener('toggle', function () {
      abertas[n] = d.open;
      try { localStorage.setItem(chave, JSON.stringify(abertas)); } catch (e) { /* sem armazenamento */ }
    });
  });
})();

// contrato: sugestões (valor mensal = valor hora × franquia; horas liberadas = franquia), itens e vigência
(function () {
  var f = document.getElementById('form-contrato');
  if (!f) return;
  function num(v) { v = (v || '').replace(/R\$|\s/g, ''); if (v.indexOf(',') >= 0) v = v.replace(/\./g, '').replace(',', '.'); var n = parseFloat(v); return isNaN(n) ? null : n; }
  function br(n) { return n.toFixed(2).replace('.', ','); }
  var tipo = f.elements.tipo, franq = f.elements.franquia_horas, vh = f.elements.valor_hora,
      vm = f.elements.valor_mensal, hp = f.elements.horas_pacote;
  // só sobrescreve o que o sistema sugeriu (ou campo vazio)
  [vm, hp].forEach(function (el) { el.dataset.auto = el.value ? '0' : '1'; el.addEventListener('input', function () { el.dataset.auto = '0'; }); });
  function sugerir() {
    var fr = num(franq.value), h = num(vh.value), t = tipo.value;
    if (t === 'mensal_fixo' && fr !== null && h !== null && (vm.dataset.auto === '1' || !vm.value)) { vm.value = br(fr * h); vm.dataset.auto = '1'; }
    if (['mensal_fixo', 'projeto', 'proposta_avulsa'].indexOf(t) >= 0 && fr !== null && (hp.dataset.auto === '1' || !hp.value)) { hp.value = String(fr).replace('.', ','); hp.dataset.auto = '1'; }
  }
  [franq, vh, tipo].forEach(function (el) { el.addEventListener('input', sugerir); el.addEventListener('change', sugerir); });
  // vigência (meses) <-> validade: início + vigência = validade; validade preenchida recalcula a vigência
  var di = document.getElementById('data_inicio'), df = document.getElementById('data_fim'), vm2 = document.getElementById('vigencia_meses');
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function ler(v) { var p = (v || '').split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null; }
  function somaMeses(d, n) { var r = new Date(d.getFullYear(), d.getMonth() + n, 1), ult = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate(); r.setDate(Math.min(d.getDate(), ult)); return r; }
  if (di.dataset.novo === '1' && !di.value) di.value = iso(new Date());  // sugestão: hoje
  function validar() {
    df.min = di.value || '';
    df.setCustomValidity(df.value && di.value && df.value < di.value ? 'A validade não pode ser anterior ao início.' : '');
    var n = parseInt(vm2.value, 10);
    vm2.setCustomValidity(vm2.value && (isNaN(n) || n < 1 || n > 120) ? 'Vigência: de 1 a 120 meses.' : '');
  }
  function porVigencia() {
    var i = ler(di.value), n = parseInt(vm2.value, 10);
    if (i && n >= 1 && n <= 120) { var f = somaMeses(i, n); f.setDate(f.getDate() - 1); df.value = iso(f); }
    validar();
  }
  function porValidade() {
    var i = ler(di.value), f = ler(df.value);
    if (i && f && f >= i) {
      var g = new Date(f); g.setDate(g.getDate() + 1);
      var n = (g.getFullYear() - i.getFullYear()) * 12 + (g.getMonth() - i.getMonth()) + (g.getDate() > i.getDate() ? 1 : 0);  // fração de mês conta como mês
      vm2.value = Math.max(1, Math.min(120, n));
    }
    validar();
  }
  vm2.addEventListener('input', porVigencia);
  df.addEventListener('change', porValidade);
  di.addEventListener('change', function () { if (vm2.value) porVigencia(); else validar(); });
  validar();
  // mês do reajuste
  [['mes_reajuste', 12, 'Mês do reajuste: de 1 a 12.']].forEach(function (x) {
    var el = f.elements[x[0]]; if (!el) return;
    el.addEventListener('input', function () { var v = parseInt(el.value, 10); el.setCustomValidity(el.value && (isNaN(v) || v < 1 || v > x[1]) ? x[2] : ''); });
  });
  // itens
  var corpo = document.getElementById('itens'), soma = document.getElementById('soma-itens');
  function somar() {
    var t = 0, todos = true, algum = false;
    corpo.querySelectorAll('tr.item').forEach(function (tr) {
      if (!tr.querySelector('select').value) return;
      algum = true; var h = num(tr.querySelector('[name=item_horas]').value);
      if (h === null) todos = false; else t += h;
    });
    soma.textContent = algum && t ? 'Soma das horas dos itens: ' + String(t).replace('.', ',') + 'h' : '';
    if (algum && todos && t && (hp.dataset.auto === '1' || !hp.value)) { hp.value = String(t).replace('.', ','); hp.dataset.auto = '1'; }
  }
  corpo.addEventListener('input', somar); corpo.addEventListener('change', somar);
  corpo.addEventListener('click', function (e) {
    if (!e.target.classList.contains('remover-item')) return;
    var linhas = corpo.querySelectorAll('tr.item');
    var tr = e.target.closest('tr');
    if (linhas.length > 1) tr.remove(); else tr.querySelectorAll('input,select').forEach(function (i) { i.value = ''; });
    somar();
  });
  // vencimentos financeiros (parcelas)
  var cv = document.getElementById('vencimentos'), sv = document.getElementById('soma-venc');
  function renumerar() {
    var t = 0, k = 0;
    cv.querySelectorAll('tr.venc').forEach(function (tr) {
      var d = tr.querySelector('[name=venc_data]'), v = num(tr.querySelector('[name=venc_valor]').value);
      tr.querySelector('.num-parcela').textContent = d.value ? ++k : '';
      if (v !== null) t += v;
      d.setCustomValidity(!d.value && (tr.querySelector('[name=venc_valor]').value || tr.querySelector('[name=venc_desc]').value) ? 'Informe a data de vencimento.' : '');
    });
    sv.textContent = k ? k + ' parcela(s) · total R$ ' + br(t) : '';
  }
  function linhaVenc(d, v) {
    var tr = cv.querySelector('tr.venc'), vazia = !tr.querySelector('[name=venc_data]').value && !tr.querySelector('[name=venc_valor]').value && cv.querySelectorAll('tr.venc').length === 1;
    var novo = vazia ? tr : tr.cloneNode(true);
    novo.querySelectorAll('input').forEach(function (i) { i.value = ''; });
    novo.querySelector('[name=venc_data]').value = d || ''; novo.querySelector('[name=venc_valor]').value = v || '';
    if (!vazia) cv.appendChild(novo);
    return novo;
  }
  cv.addEventListener('input', renumerar); cv.addEventListener('change', renumerar);
  cv.addEventListener('click', function (e) {
    if (!e.target.classList.contains('remover-venc')) return;
    var tr = e.target.closest('tr');
    if (cv.querySelectorAll('tr.venc').length > 1) tr.remove(); else tr.querySelectorAll('input').forEach(function (i) { i.value = ''; });
    renumerar();
  });
  document.getElementById('add-venc').addEventListener('click', function () { linhaVenc('', '').querySelector('[name=venc_data]').focus(); renumerar(); });
  document.getElementById('ger-parcelas').addEventListener('click', function () {
    var q = parseInt(document.getElementById('ger-qtd').value, 10), p = ler(document.getElementById('ger-data').value || di.value);
    if (!(q >= 1 && q <= 120) || !p) { alertaVenc('Informe o número de parcelas e o 1º vencimento.'); return; }
    var val = num(document.getElementById('ger-valor').value);
    if (val === null) { var vt = num(f.elements.valor_total.value), vmes = num(f.elements.valor_mensal.value); val = vt !== null ? vt / q : vmes; }
    var temDados = Array.prototype.some.call(cv.querySelectorAll('[name=venc_data]'), function (i) { return i.value; });
    if (temDados && !window.confirm('Substituir as parcelas já informadas?')) return;
    cv.querySelectorAll('tr.venc').forEach(function (tr, i) { if (i) tr.remove(); else tr.querySelectorAll('input').forEach(function (x) { x.value = ''; }); });
    for (var i = 0; i < q; i++) linhaVenc(iso(somaMeses(p, i)), val !== null && val !== undefined ? br(val) : '');
    renumerar();
  });
  function alertaVenc(t) { sv.textContent = t; sv.style.color = 'var(--bad)'; setTimeout(function () { sv.style.color = ''; renumerar(); }, 3500); }
  renumerar();
  document.getElementById('add-item').addEventListener('click', function () {
    var novo = corpo.querySelector('tr.item').cloneNode(true);
    novo.querySelectorAll('input,select').forEach(function (i) { i.value = ''; });
    corpo.appendChild(novo); novo.querySelector('select').focus();
  });
  somar();
})();

// chamado: a caixa Detalhes acompanha o que é escolhido na caixa Atualizar (antes mesmo de salvar)
(function () {
  var f = document.getElementById('form-atualizar');
  if (!f) return;
  ['status', 'prioridade', 'responsavel_id', 'contrato_id'].forEach(function (nome) {
    var sel = f.elements[nome], dd = document.querySelector('[data-espelho="' + nome + '"]');
    if (!sel || !dd) return;
    var original = sel.value;
    sel.addEventListener('change', function () {
      var op = sel.options[sel.selectedIndex];
      dd.textContent = op && op.value ? op.text : '—';
      if (sel.value !== original) {
        var s = document.createElement('span'); s.className = 'selo warn'; s.textContent = 'não salvo';
        dd.appendChild(document.createTextNode(' ')); dd.appendChild(s);
      }
    });
  });
})();

// respostas prontas no chamado e sugestões da base de conhecimento ao abrir chamado no portal
(function () {
  var sel = document.getElementById('resposta-pronta'), txt = document.getElementById('texto-resposta');
  if (sel && txt) sel.addEventListener('change', function () {
    var op = sel.options[sel.selectedIndex];
    if (!op.value) return;
    txt.value = (txt.value ? txt.value.replace(/\s+$/, '') + '\n\n' : '') + op.dataset.texto;
    txt.focus(); sel.value = '';
  });
  var t = document.getElementById('titulo-chamado'), box = document.getElementById('sugestoes-kb');
  if (!t || !box || !window.fetch) return;
  var espera;
  t.addEventListener('input', function () {
    clearTimeout(espera);
    espera = setTimeout(function () {
      if (t.value.trim().length < 4) { box.hidden = true; return; }
      fetch(t.dataset.sugestoes + '?q=' + encodeURIComponent(t.value), {credentials: 'same-origin'})
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (itens) {
          var ul = box.querySelector('ul'); ul.innerHTML = '';
          itens.forEach(function (i) {
            var li = document.createElement('li'), a = document.createElement('a');
            a.href = i.url; a.target = '_blank'; a.textContent = i.titulo; li.appendChild(a); ul.appendChild(li);
          });
          box.hidden = !itens.length;
        }).catch(function () {});
    }, 350);
  });
})();

// duração (horas): ao sair do campo mostra no formato h:mm (2 = 2:00, 1,5 = 1:30, 130 = 1:30, 45m = 0:45)
(function () {
  function minutos(t) {
    t = (t || '').trim().toLowerCase().replace(/\s/g, ''); var m;
    if (!t) return null;
    if ((m = t.match(/^(\d+):(\d{1,2})$/)) || (m = t.match(/^(\d+)h(\d{1,2})?m?$/))) return +m[1] * 60 + +(m[2] || 0);
    if ((m = t.match(/^(\d+(?:[.,]\d+)?)h$/))) return Math.round(parseFloat(m[1].replace(',', '.')) * 60);
    if ((m = t.match(/^(\d+)(?:m|min)$/))) return +m[1];
    if ((m = t.match(/^(\d+[.,]\d+)$/))) return Math.round(parseFloat(m[1].replace(',', '.')) * 60);
    if (/^\d{1,4}$/.test(t)) { var n = +t; if (t.length <= 2 && n <= 24) return n * 60; var mi = n % 100; return mi < 60 ? Math.floor(n / 100) * 60 + mi : null; }
    return null;
  }
  document.querySelectorAll('input[name=duracao]').forEach(function (el) {
    el.addEventListener('blur', function () {
      if (!el.value.trim()) { el.setCustomValidity(''); return; }
      var v = minutos(el.value);
      if (v === null || v <= 0 || v > 1440) { el.setCustomValidity('Duração inválida. Exemplos: 1:30, 1,5, 2 (horas) ou 45m.'); el.reportValidity(); return; }
      el.setCustomValidity(''); el.value = Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
    });
  });
})();
