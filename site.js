// O que se mexe nas três páginas. Sem ele, os links e os botões de baixar funcionam do mesmo jeito.

// A troca das fotos: a norma do exemplo, no Editor, e a cor da página, no PDF Reader.
document.querySelectorAll("[data-mostra]").forEach((botao) => botao.addEventListener("click", () => {
  const grupo = botao.closest(".comparar");
  grupo.querySelectorAll("[data-mostra]").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
  grupo.querySelectorAll("[data-foto]").forEach((f) => { f.hidden = f.dataset.foto !== botao.dataset.mostra; });
}));

// Quem clica em baixar vê na hora o que vem depois, com o aviso do Windows, que é onde as pessoas param.
const janela = document.createElement("dialog");
janela.className = "baixando";
janela.setAttribute("aria-labelledby", "baixando");
document.body.append(janela);
janela.addEventListener("click", (e) => { if (e.target === janela || e.target.closest("[data-fechar]")) janela.close(); });
const baixou = (botao) => {
  const passos = botao.closest("[data-pagina]") ?? document;
  janela.innerHTML = `<div><h2 id="baixando">O download já vai começar.</h2><ol>${[...passos.querySelectorAll("#instalar li, [id$='/instalar'] li")].slice(1).map((li) => li.outerHTML).join("")}</ol><div class="acao"><button type="button" class="baixar" data-fechar>Entendi</button><a href="${botao.href}">Baixar de novo</a></div></div>`;
  janela.showModal();
};

// No celular não dá para instalar: em vez de baixar, a pessoa manda o link para o computador.
const celular = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
document.documentElement.classList.toggle("celular", celular);
document.querySelectorAll(".baixar").forEach((botao) => {
  if (!celular) return botao.addEventListener("click", () => baixou(botao));
  const programa = botao.dataset.programa, pasta = { "Apud Editor": "editor/", "Apud PDF Reader": "pdf-reader/" }[programa];
  const url = "https://apud-editor.github.io/" + pasta;
  const enviar = Object.assign(document.createElement("button"), { type: "button", className: "baixar", textContent: `Enviar o link do ${programa}` });
  enviar.addEventListener("click", async () => {
    try { await navigator.share({ title: programa, url }); } catch (erro) {
      if (erro.name === "AbortError") return;
      try { await navigator.clipboard.writeText(url); enviar.textContent = "Link copiado"; } catch { enviar.textContent = url.slice(8); }
    }
  });
  botao.replaceWith(enviar);
});
