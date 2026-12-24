// Refaz as duas fotos das anotações: anotar-lendo.webp e anotar-escrevendo.webp.
//   npm run fotos-anotar -- <pasta do programa>
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { montarApud, NOME } from "./trabalho-do-exemplo.mjs";

if (!process.argv[2]) throw new Error("Diga a pasta do programa: npm run fotos-anotar -- ../apud");
const programa = resolve(process.argv[2]);
const imagens = fileURLToPath(new URL("../imagens/", import.meta.url));
const U = "http://localhost:1424/";
const servidor = spawn(process.execPath, [join(programa, "node_modules/vite/bin/vite.js"), "--port", "1424", "--strictPort"], { cwd: programa, stdio: "ignore" });
for (let i = 0; i < 100; i++) { try { if ((await fetch(U)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const TRECHO = "A conversa de espera começa pequena, pelo tempo ou pela fila, e só depois chega ao que importa.";

async function gravar(png, nome, l, a) {
  const t = await b.newPage();
  const url = await t.evaluate(async ([d, l, a]) => { const f = new Image(); f.src = "data:image/png;base64," + d; await f.decode(); const q = Object.assign(document.createElement("canvas"), { width: l, height: a }); const p = q.getContext("2d"); p.imageSmoothingQuality = "high"; p.drawImage(f, 0, 0, l, a); return q.toDataURL("image/webp", 0.88); }, [png.toString("base64"), l, a]);
  writeFileSync(join(imagens, nome), Buffer.from(url.split(",")[1], "base64")); await t.close(); console.log("imagens/" + nome);
}
/** O trabalho do exemplo, com as obras na Biblioteca e uma página de anotações do livro de Martins. */
async function semear(t, semTrecho) {
  await t.goto(U);
  await t.evaluate(async ([nome, conteudo, semTrecho, TRECHO]) => {
    const bib = await import("/src/biblioteca/biblioteca.ts"), ba = await import("/src/biblioteca/arquivo.ts"), an = await import("/src/anotacoes/arquivo.ts"), mu = await import("/src/anotacoes/mudancas.ts");
    const w = JSON.parse(conteudo.replace("A espera aproxima", "Quem escuta com atenção percebe um caminho:"));
    let B = bib.BIBLIOTECA_VAZIA; const cod = {}, AG = "2026-12-20T10:00:00.000Z";
    w.documento.referencias = w.documento.referencias.map((r) => { const c = bib.cadastrarNaBiblioteca(B, r, AG); B = c.biblioteca; cod[r.id] = c.obra; return bib.paraOTrabalho(c.obra, r.id); });
    const tr = (codigo, texto, p, c) => ({ codigo, tipo: "citacao", trecho: [{ texto }], localizador: { tipo: "pagina", valor: p }, comentario: [{ texto: c }] });
    const pagina = { codigo: "p-martins", dono: { tipo: "obra", obra: { codigo: cod.martins.codigo, nome: mu.nomeDaObra(cod.martins.obra) } }, criadaEm: AG, mudadaEm: AG, blocos: [
      ...(semTrecho ? [] : [tr("a2", TRECHO, "23", "Bom para abrir a parte sobre a conversa.")]),
      { codigo: "a1", tipo: "texto", texto: [{ texto: "Ela passou três meses " }, { texto: "só ouvindo", marcaTexto: "mel" }, { texto: " a sala." }] },
      tr("a3", "Quem é chamado primeiro quase sempre se despede de quem fica.", "22", "Comparar com Oliveira (2020)."),
    ] };
    localStorage.setItem(`apud:previa:${nome}.apud`, JSON.stringify({ conteudo: JSON.stringify(w), modificado: Date.now() }));
    localStorage.setItem("apud:biblioteca-da-previa", ba.escreverBiblioteca(B));
    localStorage.setItem("apud:anotacoes-da-previa:" + an.arquivoDaPagina(pagina.codigo), an.escreverPagina(pagina));
  }, [NOME, montarApud(programa), semTrecho, TRECHO]);
  await t.reload(); await t.waitForTimeout(1500);
}
const contexto = () => b.newContext({ viewport: { width: 1000, height: 860 }, deviceScaleFactor: 3, colorScheme: "light", reducedMotion: "reduce", locale: "pt-BR", permissions: ["clipboard-read", "clipboard-write"] });
const LIVRO = `<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;background:#e4e4e4;width:760px;height:650px;overflow:hidden;font:19.5px/1.62 "Liberation Serif","Times New Roman",serif;color:#262626}
.p{position:absolute;left:46px;top:40px;width:600px;height:1200px;background:#fff;padding:52px 64px;box-shadow:0 1px 4px rgba(0,0,0,.18)}
.c{display:flex;justify-content:space-between;font-size:15px;font-style:italic;color:#545454;margin-bottom:30px}.p p{margin:0;text-align:justify;text-indent:1.6em;hyphens:auto}.p p:first-of-type{text-indent:0}
mark{background:#cfe0f5;color:inherit;padding:2px 0}</style><div class=p lang=pt-BR><div class=c><span>A cadeira ao lado</span><span style="font-style:normal">23</span></div>
<p>sem que ninguém combinasse. A porta abria, um nome era chamado, e a sala se arrumava de novo em volta da cadeira vazia. Quem ficava voltava a olhar o relógio ou a pessoa mais próxima.</p>
<p><mark>${TRECHO}</mark> Às vezes não chega. Nesses dias, as pessoas se despedem como quem deixou uma frase pela metade.</p>
<p>Aprendi a reconhecer o momento em que o assunto muda. A voz baixa, o corpo se vira um pouco na cadeira, e a fila deixa de ser o tema. Dali em diante, quem escuta já não espera do mesmo jeito.</p>
<p>Foi assim com a senhora da terceira cadeira. Ela perguntou se ia chover e, dez minutos depois, contava a mudança da filha para outra cidade.</p></div>`;
try {
  // Enquanto lê: o cartão de verdade por cima de uma página de livro desenhada.
  const c = await contexto(), t = await c.newPage(); await semear(t, true);
  await t.getByRole("button", { name: "Anotações", exact: true }).first().click(); await t.waitForTimeout(700);
  await t.getByRole("button", { name: /^Martins/ }).first().click(); await t.waitForTimeout(700);
  const [pop] = await Promise.all([c.waitForEvent("page"), t.getByRole("button", { name: "Anotar lendo" }).first().click()]);
  await pop.setViewportSize({ width: 420, height: 520 }); await pop.waitForTimeout(1500);
  await pop.evaluate((x) => navigator.clipboard.writeText(x), TRECHO);
  await pop.bringToFront(); await pop.getByRole("button", { name: "Colar" }).click(); await pop.waitForTimeout(600);
  await pop.locator(".al-cartao input").first().fill("23"); await pop.keyboard.press("Tab");
  await pop.locator(".al-cartao [contenteditable=true]").last().click(); await pop.keyboard.type("Bom para abrir a parte sobre a conversa.");
  await pop.evaluate(() => document.activeElement.blur()); await pop.waitForTimeout(600);
  const cartao = pop.locator(".al-cartao"), caixa = await cartao.boundingBox(), foto = (await cartao.screenshot({ omitBackground: true })).toString("base64");
  await pop.close();
  const f = await c.newPage(); await f.setViewportSize({ width: 760, height: 650 });
  await f.setContent(LIVRO + `<img src="data:image/png;base64,${foto}" style="position:absolute;left:${760 - 26 - caixa.width}px;top:${650 - 26 - caixa.height}px;width:${caixa.width}px;border-radius:13px;box-shadow:0 18px 44px -8px rgba(20,20,20,.32)">`);
  await f.waitForTimeout(400); console.log("cartão", caixa.width, caixa.height);
  await gravar(await f.screenshot(), "anotar-lendo.webp", 1300, 1112); await c.close();

  // Enquanto escreve: a coluna Anotações, e o trecho já citado no parágrafo.
  const c2 = await contexto(), e = await c2.newPage(); await semear(e, false);
  await e.getByText(NOME).first().dblclick(); await e.locator(".ProseMirror").first().waitFor(); await e.waitForTimeout(2000);
  const p = e.locator(".ProseMirror p", { hasText: "percebe um caminho" }).first(); await p.scrollIntoViewIfNeeded(); await p.click(); await e.keyboard.press("End");
  await e.keyboard.press("Alt+a"); await e.waitForTimeout(900);
  const pag = e.getByRole("button", { name: /^Página: / }).first();
  if (!/Martins/.test(await pag.textContent())) { await pag.click(); await e.waitForTimeout(400); await e.getByText(/^Martins/).last().click(); await e.waitForTimeout(600); }
  const trecho = e.locator(".an-coluna .an-citacao__trecho").first(); await trecho.hover(); await e.waitForTimeout(400);
  await e.getByRole("button", { name: "Usar no texto" }).first().click(); await e.waitForTimeout(600); await e.keyboard.type("."); await e.waitForTimeout(1200);
  await e.evaluate(() => document.activeElement.blur());
  await e.locator(".ProseMirror h2", { hasText: "A chegada" }).first().evaluate((h) => { let r = h.parentElement; while (r && !(r.scrollHeight > r.clientHeight && /auto|scroll/.test(getComputedStyle(r).overflowY))) r = r.parentElement; r.scrollTop += h.getBoundingClientRect().top - r.getBoundingClientRect().top - 20; });
  await e.waitForTimeout(300); await trecho.hover(); await e.waitForTimeout(600);
  await gravar(await e.screenshot(), "anotar-escrevendo.webp", 1400, 1204);
} finally { await b.close(); servidor.kill(); }
