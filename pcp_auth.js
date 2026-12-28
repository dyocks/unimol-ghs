/**
 * Controle centralizado de perfil de acesso, bloqueio de usuários TOTVS/Admin
 * e popup vermelho de pendência/bloqueio no Portal PCP Químico.
 */
(function () {
  const BLOQUEADOS = new Set(["totvs", "administrador", "admin", "000000", "000001"]);

  function getApiBase() {
    const p = new URLSearchParams(window.location.search);
    return (
      p.get("api") ||
      sessionStorage.getItem("pcp_api") ||
      sessionStorage.getItem("pcp_api_base") ||
      "https://unimolbrasil207532.protheus.cloudtotvs.com.br:10257/rest/WSPCPQUIM"
    ).trim();
  }

  function getUsuarioLogado() {
    const p = new URLSearchParams(window.location.search);
    return (
      p.get("user") ||
      p.get("iduser") ||
      sessionStorage.getItem("pcp_user") ||
      sessionStorage.getItem("pcp_iduser") ||
      sessionStorage.getItem("pcp_user_login") ||
      ""
    ).trim();
  }

  function getAuthHeader() {
    const p = new URLSearchParams(window.location.search);
    return (
      p.get("auth") ||
      sessionStorage.getItem("pcp_auth") ||
      sessionStorage.getItem("pcp_auth_cred") ||
      ""
    ).trim();
  }

  function exibirTelaBloqueada(mensagem) {
    document.addEventListener("DOMContentLoaded", function () {
      document.body.innerHTML = `
        <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fef2f2;padding:24px;font-family:system-ui,-apple-system,sans-serif;">
          <div style="max-width:520px;width:100%;background:#fff;border:2px solid #dc2626;border-radius:14px;padding:28px;box-shadow:0 20px 40px rgba(220,38,38,0.18);text-align:center;">
            <div style="width:56px;height:56px;margin:0 auto 14px;border-radius:50%;background:#dc2626;color:#fff;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;">!</div>
            <h2 style="margin:0 0 10px;color:#991b1b;font-size:1.3rem;">Acesso Bloqueado</h2>
            <p style="margin:0;color:#7f1d1d;font-size:0.95rem;line-height:1.5;">${String(mensagem || "Usuário não autorizado a acessar o Portal PCP Químico.").replace(/</g, "&lt;")}</p>
          </div>
        </div>`;
    });
  }

  function aplicarMenuPorPerfil(perfil) {
    const isEmbed = new URLSearchParams(window.location.search).get("embed") === "1";
    if (isEmbed) return;
    const isOperador = String(perfil || "").toUpperCase() === "OPERADOR";
    const isRodrigoAmaral = getUsuarioLogado().toLowerCase() === "rodrigo.amaral";
    document.querySelectorAll(".nav-link").forEach(function (el) {
      const href = (el.getAttribute("href") || "").toLowerCase();
      if (href.includes("logs_robos.html")) {
        el.style.display = isRodrigoAmaral ? "" : "none";
        return;
      }
      const permitidoOperador =
        href.includes("index.html") ||
        href.includes("comigo.html") ||
        href.includes("historico.html");
      if (isOperador && !permitidoOperador) {
        el.style.display = "none";
      } else {
        el.style.display = "";
      }
    });

    const path = (window.location.pathname || "").toLowerCase();
    if (path.endsWith("logs_robos.html") && !isRodrigoAmaral) {
      alert("Acesso restrito ao usuário rodrigo.amaral.");
      window.location.href = "index.html";
      return;
    }
    const paginasRestritas = ["receita.html", "checklist.html", "cq.html"];
    if (isOperador && paginasRestritas.some((pg) => path.endsWith(pg))) {
      alert("Seu perfil (Operador) possui acesso apenas a Início, Comigo e Histórico.");
      window.location.href = "index.html";
    }
  }

  window.mostrarPopupVermelho = function (titulo, mensagem) {
    let overlay = document.getElementById("pcpPopupVermelhoOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "pcpPopupVermelhoOverlay";
      overlay.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,0.65);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;";
      overlay.innerHTML = `
        <div style="max-width:480px;width:100%;background:#fff;border:2px solid #dc2626;border-radius:14px;overflow:hidden;box-shadow:0 24px 48px rgba(127,29,29,0.35);font-family:system-ui,-apple-system,sans-serif;">
          <div style="background:#dc2626;color:#fff;padding:14px 18px;font-weight:700;font-size:1rem;display:flex;align-items:center;justify-content:space-between;">
            <span id="pcpPopupVermelhoTitulo">Atenção</span>
            <button type="button" onclick="document.getElementById('pcpPopupVermelhoOverlay').style.display='none'" style="background:none;border:none;color:#fff;font-size:20px;cursor:pointer;line-height:1;">&times;</button>
          </div>
          <div style="padding:20px 18px;color:#7f1d1d;background:#fef2f2;font-size:0.95rem;line-height:1.55;white-space:pre-line;max-height:60vh;overflow-y:auto;" id="pcpPopupVermelhoMsg"></div>
          <div style="padding:12px 18px;background:#fff;display:flex;justify-content:flex-end;border-top:1px solid #fee2e2;">
            <button type="button" onclick="document.getElementById('pcpPopupVermelhoOverlay').style.display='none'" style="background:#dc2626;color:#fff;border:none;border-radius:8px;padding:8px 20px;font-weight:600;cursor:pointer;">Entendido</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
    }
    document.getElementById("pcpPopupVermelhoTitulo").textContent = titulo || "Atenção";
    document.getElementById("pcpPopupVermelhoMsg").textContent = mensagem || "";
    overlay.style.display = "flex";
  };

  window.getPerfilPCP = function () {
    return (sessionStorage.getItem("pcp_perfil") || "OPERADOR").toUpperCase();
  };

  window.isPerfilOperadorPCP = function () {
    return window.getPerfilPCP() === "OPERADOR";
  };

  const usr = getUsuarioLogado().toLowerCase();
  if (usr && (BLOQUEADOS.has(usr) || usr.includes("@totvs"))) {
    exibirTelaBloqueada(`Acesso não permitido para o usuário "${usr}". Utilize seu usuário nominal da empresa.`);
    return;
  }

  function agendarAplicacaoMenu(perfil) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => aplicarMenuPorPerfil(perfil));
    } else {
      aplicarMenuPorPerfil(perfil);
    }
  }

  // Aplica imediatamente o perfil em cache (ou OPERADOR por padrão) para não exibir botões restritos durante o carregamento
  agendarAplicacaoMenu((sessionStorage.getItem("pcp_perfil") || "OPERADOR").toUpperCase());

  window.pcpPerfilPromise = (async function () {
    const apiBase = getApiBase();
    const u = getUsuarioLogado();
    if (!u) {
      const perfilPadrao = (sessionStorage.getItem("pcp_perfil") || "OPERADOR").toUpperCase();
      sessionStorage.setItem("pcp_perfil", perfilPadrao);
      agendarAplicacaoMenu(perfilPadrao);
      return perfilPadrao;
    }
    try {
      const headers = {};
      const auth = getAuthHeader();
      if (auth) headers["Authorization"] = auth;
      const resp = await fetch(`${apiBase}/perfil?usuario=${encodeURIComponent(u)}`, { headers });
      const data = await resp.json();
      if (data && data.bloqueado) {
        exibirTelaBloqueada(data.motivoBloqueio || data.mensagem || "Usuário bloqueado.");
        return "BLOQUEADO";
      }
      const perfil = (data && data.perfil) ? String(data.perfil).toUpperCase() : "OPERADOR";
      sessionStorage.setItem("pcp_perfil", perfil);
      agendarAplicacaoMenu(perfil);
      return perfil;
    } catch (e) {
      const cached = (sessionStorage.getItem("pcp_perfil") || "OPERADOR").toUpperCase();
      agendarAplicacaoMenu(cached);
      return cached;
    }
  })();
})();
