// Cockpit MRP: Cadastro e Manutenção de Checklist de Reatores (SZ3)
// Dual-mode: TWebChannel (U_PCPREAT) com fallback REST (/WSCHKREAT)

(function () {
  const chkState = {
    initialized: false,
    loading: false,
    saving: false,
    reator: '',
    local: '',
    itens: [],
    reatores: [],
    armazens: [],
    checklists: [],
    filtroCat: '',
    showCat: true,
    dupOpen: false,
    dupOrigem: '',
    dupDestino: '',
    dupFiltro: ''
  };

  function chkEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function chkGetApiBase() {
    const pcpApi = (sessionStorage.getItem('pcp_api') || '').trim();
    if (pcpApi) return pcpApi.replace(/\/WSPCPQUIM$/i, '/WSCHKREAT').replace(/\/+$/, '');
    const env = typeof getProtheusEnv === 'function' ? getProtheusEnv() : 'prod';
    return `${REST_ENVS[env].base}/WSCHKREAT`;
  }

  async function chkCall(twebCmd, restPath, payload, method = 'GET') {
    if (typeof twebReady !== 'undefined' && twebReady && typeof twebchannel !== 'undefined') {
      twebchannel.jsToAdvpl(twebCmd, JSON.stringify(payload || {}));
      return null;
    }
    const auth = typeof getAuthHeaderReat === 'function' ? getAuthHeaderReat() : '';
    if (!auth) {
      showToast('Abra pelo Protheus (U_PCPREAT) ou autentique no portal para acessar Checklists.');
      return null;
    }
    const opts = {
      method,
      headers: {
        'Authorization': auth,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'tenantId': '01,0101'
      }
    };
    if (method === 'POST') opts.body = JSON.stringify(payload || {});
    const resp = await fetch(`${chkGetApiBase()}${restPath}`, opts);
    const buf = await resp.arrayBuffer();
    let txt = '';
    try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { txt = new TextDecoder('windows-1252').decode(buf); }
    return JSON.parse(txt);
  }

  function chkRerenderIfActive() {
    if (typeof state !== 'undefined' && state.activeTab === 'checklist' && typeof renderAll === 'function') {
      renderAll();
    }
  }

  function chkNextSeq(len) {
    return String((len + 1) * 10).padStart(3, '0');
  }

  function chkRenumerar() {
    chkState.itens.forEach((it, i) => {
      it.seq = String((i + 1) * 10).padStart(3, '0');
    });
  }

  function chkDescReator(cod) {
    const c = String(cod || '').toUpperCase().trim();
    const r = chkState.reatores.find(x => String(x.codigo || '').toUpperCase() === c);
    return r ? (r.descricao || c) : c;
  }

  window.initChecklistCockpit = async function (forceReload) {
    if (chkState.initialized && !forceReload) return;
    chkState.initialized = true;
    chkState.loading = true;
    chkRerenderIfActive();
    try {
      const [r1, r2, r3] = await Promise.all([
        chkCall('CHK_REATORES', '/reatores', {}),
        chkCall('CHK_ARMAZENS', '/armazens', {}),
        chkCall('CHK_LISTA', '/checklists_lista', {})
      ]);
      if (r1) window.applyChkReatoresData(r1);
      if (r2) window.applyChkArmazensData(r2);
      if (r3) window.applyChkListaData(r3);
    } catch (e) {
      chkState.loading = false;
      showToast(`Erro ao carregar dados de Checklist: ${e.message}`);
      chkRerenderIfActive();
    }
  };

  window.applyChkReatoresData = function (data) {
    if (data && data.status === 'OK' && Array.isArray(data.reatores)) {
      chkState.reatores = data.reatores;
    }
    chkState.loading = false;
    chkRerenderIfActive();
  };

  window.applyChkArmazensData = function (data) {
    if (data && data.status === 'OK' && Array.isArray(data.armazens)) {
      chkState.armazens = data.armazens;
    }
    chkRerenderIfActive();
  };

  window.applyChkListaData = function (data) {
    if (data && data.status === 'OK' && Array.isArray(data.checklists)) {
      chkState.checklists = data.checklists;
    }
    chkState.loading = false;
    chkRerenderIfActive();
  };

  window.applyChkItensData = function (data) {
    chkState.loading = false;
    if (!data || data.status !== 'OK') {
      showToast((data && data.mensagem) || 'Erro ao carregar itens do checklist.');
      chkRerenderIfActive();
      return;
    }
    chkState.reator = String(data.reator || chkState.reator || '').toUpperCase();
    chkState.local = String(data.local || '').toUpperCase();
    chkState.itens = Array.isArray(data.itens)
      ? data.itens.map(x => ({ seq: String(x.seq || ''), acao: String(x.acao || '') }))
      : [];
    if (chkState.itens.length === 0) {
      chkState.itens.push({ seq: '010', acao: '' });
    }
    chkRerenderIfActive();
  };

  window.applyChkSaveRes = function (data) {
    chkState.saving = false;
    if (!data || data.status !== 'OK') {
      showToast((data && data.mensagem) || 'Falha ao gravar checklist na SZ3.');
      chkRerenderIfActive();
      return;
    }
    showToast(data.mensagem || 'Checklist gravado com sucesso!');
    chkState.reator = String(data.reator || chkState.reator || '').toUpperCase();
    window.initChecklistCockpit(true);
    chkRerenderIfActive();
  };

  window.applyChkDelRes = function (data) {
    chkState.saving = false;
    if (!data || data.status !== 'OK') {
      showToast((data && data.mensagem) || 'Falha ao excluir checklist na SZ3.');
      chkRerenderIfActive();
      return;
    }
    showToast(data.mensagem || 'Checklist excluído com sucesso.');
    chkState.reator = '';
    chkState.local = '';
    chkState.itens = [];
    window.initChecklistCockpit(true);
    chkRerenderIfActive();
  };

  window.applyChkDupRes = function (data) {
    chkState.saving = false;
    if (data && data.status === 'JA_EXISTE') {
      if (confirm(`${data.mensagem}\n\nDeseja SOBRESCREVER o checklist de destino (${data.destino || chkState.dupDestino})?`)) {
        window.chkConfirmarDuplicacao(true);
      }
      return;
    }
    if (!data || data.status !== 'OK') {
      showToast((data && data.mensagem) || 'Falha ao duplicar checklist.');
      chkRerenderIfActive();
      return;
    }
    showToast(data.mensagem || 'Checklist duplicado com sucesso!');
    chkState.dupOpen = false;
    const dest = String(data.destino || chkState.dupDestino || '').toUpperCase();
    window.initChecklistCockpit(true);
    if (dest) window.chkAbrirReator(dest);
  };

  window.chkToggleCatalogo = function () {
    chkState.showCat = !chkState.showCat;
    chkRerenderIfActive();
  };

  window.chkFiltrarCatalogo = function (val) {
    chkState.filtroCat = String(val || '');
    chkRerenderIfActive();
    const inp = document.getElementById('chk-cat-search');
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  };

  window.chkAbrirReator = async function (cod) {
    const c = String(cod || '').toUpperCase().trim();
    if (!c) { showToast('Informe ou selecione o código do reator.'); return; }
    chkState.reator = c;
    chkState.loading = true;
    chkRerenderIfActive();
    try {
      const res = await chkCall('CHK_GET', `/checklist?reator=${encodeURIComponent(c)}`, { reator: c });
      if (res) window.applyChkItensData(res);
    } catch (e) {
      chkState.loading = false;
      showToast(`Erro ao consultar checklist de ${c}: ${e.message}`);
      chkRerenderIfActive();
    }
  };

  window.chkNovoChecklist = function () {
    const sel = document.getElementById('chk-novo-reator');
    const cod = sel ? String(sel.value || '').toUpperCase().trim() : '';
    if (!cod) {
      showToast('Selecione ou digite um reator para cadastrar o checklist.');
      return;
    }
    window.chkAbrirReator(cod);
  };

  window.chkSetLocal = function (val) {
    chkState.local = String(val || '').toUpperCase();
  };

  window.chkAtualizarItem = function (idx, field, val) {
    if (!chkState.itens[idx]) return;
    chkState.itens[idx][field] = val;
  };

  window.chkAdicionarItem = function () {
    chkState.itens.push({ seq: chkNextSeq(chkState.itens.length), acao: '' });
    chkRerenderIfActive();
  };

  window.chkMoverItem = function (idx, dir) {
    const ni = idx + dir;
    if (ni < 0 || ni >= chkState.itens.length) return;
    const tmp = chkState.itens[idx];
    chkState.itens[idx] = chkState.itens[ni];
    chkState.itens[ni] = tmp;
    chkRenumerar();
    chkRerenderIfActive();
  };

  window.chkRemoverItem = function (idx) {
    if (chkState.itens.length <= 1) {
      chkState.itens[0].acao = '';
    } else {
      chkState.itens.splice(idx, 1);
      chkRenumerar();
    }
    chkRerenderIfActive();
  };

  window.chkSalvar = async function () {
    const reator = String(chkState.reator || '').toUpperCase().trim();
    if (!reator) { showToast('Selecione um reator antes de salvar.'); return; }
    const itensValidos = chkState.itens
      .map(it => ({ seq: String(it.seq || '').trim(), acao: String(it.acao || '').trim() }))
      .filter(it => it.seq && it.acao);

    if (itensValidos.length === 0) {
      showToast('Informe ao menos 1 item com sequência e ação preenchidas.');
      return;
    }
    chkState.saving = true;
    chkRerenderIfActive();
    try {
      const payload = { reator, local: chkState.local, itens: itensValidos };
      const res = await chkCall('CHK_SAVE', '/checklist_manut', payload, 'POST');
      if (res) window.applyChkSaveRes(res);
    } catch (e) {
      chkState.saving = false;
      showToast(`Erro ao salvar checklist: ${e.message}`);
      chkRerenderIfActive();
    }
  };

  window.chkExcluir = async function () {
    const reator = String(chkState.reator || '').toUpperCase().trim();
    if (!reator) return;
    if (!confirm(`Confirma a EXCLUSÃO de todo o checklist do reator "${reator}" na tabela SZ3?`)) return;
    chkState.saving = true;
    chkRerenderIfActive();
    try {
      const res = await chkCall('CHK_DEL', '/checklist_del', { reator }, 'POST');
      if (res) window.applyChkDelRes(res);
    } catch (e) {
      chkState.saving = false;
      showToast(`Erro ao excluir checklist: ${e.message}`);
      chkRerenderIfActive();
    }
  };

  window.chkAbrirDuplicar = function (origem) {
    chkState.dupOpen = true;
    chkState.dupOrigem = String(origem || chkState.reator || '').toUpperCase();
    chkState.dupDestino = '';
    chkRerenderIfActive();
  };

  window.chkFecharDuplicar = function () {
    chkState.dupOpen = false;
    chkRerenderIfActive();
  };

  window.chkConfirmarDuplicacao = async function (sobrescrever) {
    const orig = String(chkState.dupOrigem || '').toUpperCase().trim();
    const destEl = document.getElementById('chk-dup-dest');
    const dest = String(destEl ? destEl.value : chkState.dupDestino || '').toUpperCase().trim();
    if (!orig || !dest) { showToast('Informe o reator de origem e o de destino.'); return; }
    if (orig === dest) { showToast('O reator de destino deve ser diferente da origem.'); return; }
    chkState.dupDestino = dest;
    chkState.saving = true;
    chkRerenderIfActive();
    try {
      const payload = { reatorOrigem: orig, reatorDestino: dest, sobrescrever: !!sobrescrever };
      const res = await chkCall('CHK_DUP', '/checklist_dup', payload, 'POST');
      if (res) window.applyChkDupRes(res);
    } catch (e) {
      chkState.saving = false;
      showToast(`Erro ao duplicar checklist: ${e.message}`);
      chkRerenderIfActive();
    }
  };

  window.renderChecklistCockpit = function () {
    const term = chkState.filtroCat.trim().toLowerCase();
    const catFiltrado = chkState.checklists.filter(c => {
      if (!term) return true;
      return String(c.reator || '').toLowerCase().includes(term) ||
             String(c.descricao || '').toLowerCase().includes(term);
    });

    const optsReatores = chkState.reatores.map(r =>
      `<option value="${chkEsc(r.codigo)}" ${r.codigo === chkState.reator ? 'selected' : ''}>${chkEsc(r.codigo)} — ${chkEsc(r.descricao)}${r.qtdItens > 0 ? ` (${r.qtdItens} itens)` : ' (Sem checklist)'}</option>`
    ).join('');

    const optsArm = `<option value="">-- Nenhum / Não vinculado --</option>` + chkState.armazens.map(a =>
      `<option value="${chkEsc(a.codigo)}" ${String(a.codigo).toUpperCase() === chkState.local ? 'selected' : ''}>${chkEsc(a.codigo)} — ${chkEsc(a.descricao)}</option>`
    ).join('');

    const linhasItens = chkState.itens.map((it, idx) => `
      <tr>
        <td style="width:90px;">
          <input type="text" class="f-inp" maxlength="3" value="${chkEsc(it.seq)}"
            onchange="chkAtualizarItem(${idx}, 'seq', this.value)"
            style="width:76px; text-align:center; font-weight:800;">
        </td>
        <td>
          <textarea class="f-txt" rows="2" placeholder="Descreva a verificação/ação obrigatória para este item..."
            onchange="chkAtualizarItem(${idx}, 'acao', this.value)"
            style="width:100%; min-height:46px; resize:vertical;">${chkEsc(it.acao)}</textarea>
        </td>
        <td style="width:130px; text-align:center; white-space:nowrap;">
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="chkMoverItem(${idx}, -1)" title="Subir" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="btn-ghs btn-ghs-sm" onclick="chkMoverItem(${idx}, 1)" title="Descer" ${idx === chkState.itens.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="btn-ghs btn-ghs-sm" style="color:#dc2626; border-color:#fecaca;" onclick="chkRemoverItem(${idx})" title="Remover item">✕</button>
        </td>
      </tr>
    `).join('');

    const modalDup = chkState.dupOpen ? `
      <div class="modal-wrap open" style="z-index:995;">
        <div class="modal-card" style="max-width:480px;">
          <div class="ghs-card-head">
            <div>
              <div class="ghs-card-title">Duplicar Checklist (SZ3)</div>
              <div class="ghs-card-sub">Copiar itens de <strong>${chkEsc(chkState.dupOrigem)}</strong> para outro reator</div>
            </div>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="chkFecharDuplicar()">Fechar</button>
          </div>
          <div class="form-pad" style="display:flex; flex-direction:column; gap:12px;">
            <div class="f-group">
              <label>Reator de Origem</label>
              <input type="text" class="f-inp" value="${chkEsc(chkState.dupOrigem)}" readonly style="background:#f1f5f9; font-weight:800;">
            </div>
            <div class="f-group">
              <label>Reator de Destino *</label>
              <select id="chk-dup-dest" class="f-sel">
                <option value="">-- Selecione o destino --</option>
                ${chkState.reatores.filter(r => r.codigo !== chkState.dupOrigem).map(r =>
                  `<option value="${chkEsc(r.codigo)}" ${r.codigo === chkState.dupDestino ? 'selected' : ''}>${chkEsc(r.codigo)} — ${chkEsc(r.descricao)}${r.qtdItens > 0 ? ` (${r.qtdItens} itens - existente)` : ''}</option>`
                ).join('')}
              </select>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px; padding-top:8px; border-top:1px solid var(--border);">
              <button type="button" class="btn-ghs" onclick="chkFecharDuplicar()">Cancelar</button>
              <button type="button" class="btn-ghs btn-ghs-primary" onclick="chkConfirmarDuplicacao(false)" ${chkState.saving ? 'disabled' : ''}>Clonar Checklist</button>
            </div>
          </div>
        </div>
      </div>` : '';

    return `
      <section class="ghs-card">
        <div class="ghs-card-head">
          <div>
            <div class="ghs-card-title">Checklist de Reatores (SZ3)</div>
            <div class="ghs-card-sub">Cadastre e mantenha os itens obrigatórios de inspeção/limpeza por reator</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="chkToggleCatalogo()">${chkState.showCat ? 'Ocultar Catálogo' : 'Mostrar Catálogo'}</button>
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="initChecklistCockpit(true)">Recarregar</button>
          </div>
        </div>
        <div style="padding:14px 16px; display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end; border-bottom:1px solid #e2e8f0; background:#f8fafc;">
          <div class="f-group" style="flex:1; min-width:260px;">
            <label>Reator (SH1 / SHB / SZ3)</label>
            <select id="chk-novo-reator" class="f-sel">
              <option value="">-- Selecione um reator --</option>
              ${optsReatores}
            </select>
          </div>
          <button type="button" class="btn-ghs btn-ghs-primary" onclick="chkNovoChecklist()">Abrir / Cadastrar</button>
          ${chkState.reator ? `
            <button type="button" class="btn-ghs" onclick="chkAbrirDuplicar('${chkEsc(chkState.reator)}')">Duplicar para...</button>
            <button type="button" class="btn-ghs" style="color:#dc2626; border-color:#fecaca;" onclick="chkExcluir()" ${chkState.saving ? 'disabled' : ''}>Excluir Checklist</button>
          ` : ''}
        </div>
      </section>

      ${chkState.showCat ? `
      <section class="ghs-card">
        <div class="ghs-card-head">
          <div>
            <div class="ghs-card-title">Checklists Cadastrados (${catFiltrado.length})</div>
            <div class="ghs-card-sub">Clique em um reator para abrir e realizar manutenção</div>
          </div>
          <input type="text" id="chk-cat-search" class="f-inp" placeholder="Filtrar reator ou descrição..." value="${chkEsc(chkState.filtroCat)}" oninput="chkFiltrarCatalogo(this.value)" style="width:240px;">
        </div>
        <div class="tbl-wrap" style="max-height:260px; overflow-y:auto;">
          <table class="ghs-table">
            <thead>
              <tr>
                <th>Reator</th>
                <th>Descrição</th>
                <th style="text-align:center;">Armazém Buffer</th>
                <th style="text-align:center;">Itens</th>
                <th style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${catFiltrado.length === 0 ? `
                <tr><td colspan="5" style="text-align:center; color:#64748b; padding:18px;">${chkState.loading ? 'Carregando checklists do Protheus...' : 'Nenhum checklist encontrado na SZ3.'}</td></tr>
              ` : catFiltrado.map(c => `
                <tr style="${c.reator === chkState.reator ? 'background:#eff6ff;' : ''}">
                  <td><strong>${chkEsc(c.reator)}</strong></td>
                  <td>${chkEsc(c.descricao)}</td>
                  <td style="text-align:center;">${c.local ? `<span class="pill st-prog">${chkEsc(c.local)}</span>` : '—'}</td>
                  <td style="text-align:center;"><span class="pill st-conc">${c.qtdItens}</span></td>
                  <td style="text-align:right; white-space:nowrap;">
                    <button type="button" class="btn-ghs btn-ghs-sm btn-ghs-primary" onclick="chkAbrirReator('${chkEsc(c.reator)}')">Manutenção</button>
                    <button type="button" class="btn-ghs btn-ghs-sm" onclick="chkAbrirDuplicar('${chkEsc(c.reator)}')">Duplicar</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>` : ''}

      ${chkState.reator ? `
      <section class="ghs-card">
        <div class="ghs-card-head">
          <div>
            <div class="ghs-card-title">Manutenção: ${chkEsc(chkState.reator)} — ${chkEsc(chkDescReator(chkState.reator))}</div>
            <div class="ghs-card-sub">${chkState.itens.length} item(ns) no editor • Tabela SZ3</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn-ghs btn-ghs-sm" onclick="chkAdicionarItem()">+ Adicionar Item</button>
            <button type="button" class="btn-ghs btn-ghs-primary" onclick="chkSalvar()" ${chkState.saving ? 'disabled' : ''}>${chkState.saving ? 'Salvando...' : 'Salvar na SZ3'}</button>
          </div>
        </div>
        <div style="padding:12px 16px; display:flex; gap:12px; align-items:flex-end; border-bottom:1px solid #e2e8f0; background:#f8fafc; flex-wrap:wrap;">
          <div class="f-group" style="min-width:260px;">
            <label>Armazém Buffer Vinculado (Z3_LOCAL / NNR)</label>
            <select class="f-sel" onchange="chkSetLocal(this.value)">${optsArm}</select>
          </div>
        </div>
        <div class="tbl-wrap">
          <table class="ghs-table">
            <thead>
              <tr>
                <th style="width:90px; text-align:center;">Seq.</th>
                <th>Ação / Verificação Obrigatória (Z3_ACAO)</th>
                <th style="width:130px; text-align:center;">Ordem / Ação</th>
              </tr>
            </thead>
            <tbody>${linhasItens}</tbody>
          </table>
        </div>
      </section>` : `
      <section class="ghs-card">
        <div style="padding:32px; text-align:center; color:#64748b;">
          <div style="font-size:0.95rem; font-weight:800; color:#334155; margin-bottom:4px;">Selecione um reator acima ou clique em "Manutenção" no catálogo</div>
          <div style="font-size:0.82rem;">Você pode cadastrar um novo checklist, editar itens existentes, vincular armazém buffer ou duplicar de outro reator.</div>
        </div>
      </section>`}
      ${modalDup}
    `;
  };
})();
