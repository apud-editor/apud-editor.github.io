// Refaz a tela do alto (tela-abnt.webp e tela-apa.webp) e as quatro imagens dos cartões (cartao-*.webp).
//   npm run fotos-funcoes -- <pasta do programa>
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { montarApud, NOME } from "./trabalho-do-exemplo.mjs";

if (!process.argv[2]) throw new Error("Diga a pasta do programa: npm run fotos-funcoes -- ../apud");
const programa = resolve(process.argv[2]);
const imagens = fileURLToPath(new URL("../imagens/", import.meta.url));
const U = "http://localhost:1426/";
const servidor = spawn(process.execPath, [join(programa, "node_modules/vite/bin/vite.js"), "--port", "1426", "--strictPort"], { cwd: programa, stdio: "ignore" });
for (let i = 0; i < 100; i++) { try { if ((await fetch(U)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });

async function gravar(png, nome, l, a) {
  const t = await b.newPage();
  const url = await t.evaluate(async ([d, l, a]) => { const f = new Image(); f.src = "data:image/png;base64," + d; await f.decode(); const q = Object.assign(document.createElement("canvas"), { width: l, height: a }); const p = q.getContext("2d"); p.imageSmoothingQuality = "high"; p.drawImage(f, 0, 0, l, a); return q.toDataURL("image/webp", 0.88); }, [png.toString("base64"), l, a]);
  writeFileSync(join(imagens, nome), Buffer.from(url.split(",")[1], "base64")); await t.close(); console.log("imagens/" + nome);
}
async function abrir(largura, altura) {
  const c = await b.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 2.5, colorScheme: "light", reducedMotion: "reduce", locale: "pt-BR" });
  const t = await c.newPage(); await t.goto(U);
  await t.evaluate(([n, x]) => localStorage.setItem(`apud:previa:${n}.apud`, JSON.stringify({ conteudo: x, modificado: Date.now() })), [NOME, montarApud(programa)]);
  await t.reload(); await t.waitForTimeout(1500); return t;
}
/** Uma parte da tela, gravada com o dobro dos pontos. */
async function recorte(t, x, y, largura, altura, nome) {
  await gravar(await t.screenshot({ clip: { x, y, width: largura, height: altura } }), nome, largura * 2, altura * 2);
}
/** Põe a folha da introdução no alto da Prévia. */
async function folhaDaIntroducao(t) {
  const folhas = t.locator(".previa-folha"); await folhas.first().waitFor({ timeout: 60000 }); await t.waitForTimeout(5000);
  for (let i = 0; i < (await folhas.count()); i++) {
    await folhas.nth(i).evaluate((f) => f.scrollIntoView({ block: "start" })); await t.waitForTimeout(800);
    const texto = await t.evaluate((n) => document.querySelectorAll("svg.typst-doc .typst-page")[n]?.textContent ?? "", i);
    if (texto.replace(/\s/g, "").toLowerCase().includes("asaladeesperatambém")) return;
  }
  throw new Error("Não achei a página da introdução na prévia.");
}
async function telaDoAlto(modelo, nome) {
  const t = await abrir(1440, 860);
  await t.getByText(NOME).first().dblclick(); await t.locator(".ProseMirror").first().waitFor(); await t.waitForTimeout(1500);
  if (modelo !== "ABNT") {
    await t.getByRole("button", { name: "Modelo do trabalho: ABNT" }).click(); await t.getByText(modelo, { exact: true }).click();
    const aplicar = t.getByRole("button", { name: /^Aplicar/ }); await aplicar.waitFor({ timeout: 5000 }).catch(() => {}); if (await aplicar.count()) await aplicar.click();
    await t.getByRole("button", { name: `Modelo do trabalho: ${modelo}` }).waitFor(); await t.waitForTimeout(1500);
  }
  await t.keyboard.press("Alt+p"); await folhaDaIntroducao(t);
  await t.locator(".ProseMirror h1", { hasText: "Introdução" }).first().evaluate((h) => { document.activeElement?.blur(); let r = h.parentElement; while (r && !(r.scrollHeight > r.clientHeight && /auto|scroll/.test(getComputedStyle(r).overflowY))) r = r.parentElement; r.scrollTop += h.getBoundingClientRect().top - r.getBoundingClientRect().top - 20; });
  await t.mouse.move(0, 859); await t.waitForTimeout(900);
  await gravar(await t.screenshot(), nome, 2400, 1433); return t;
}
try {
  await telaDoAlto("ABNT", "tela-abnt.webp");
  await telaDoAlto("APA", "tela-apa.webp");

  // Exportar.
  let t = await abrir(1440, 860);
  await t.getByText(NOME).first().dblclick(); await t.locator(".ProseMirror").first().waitFor(); await t.waitForTimeout(1500);
  await t.getByRole("button", { name: "Exportar…" }).click(); await t.waitForTimeout(2500);
  let c = await t.getByRole("dialog").last().boundingBox();
  await recorte(t, c.x, c.y, 520, 296, "cartao-exportar.webp");

  // Importar um .docx.
  t = await abrir(1440, 860);
  const [arquivo] = await Promise.all([t.waitForEvent("filechooser"), t.getByRole("button", { name: "Importar…" }).click()]);
  await arquivo.setFiles(join(programa, "testes/escrito-a-mao/tcc.docx")); await t.waitForTimeout(3000);
  await t.getByRole("textbox", { name: "Título do trabalho" }).fill("A escuta na clínica-escola"); await t.evaluate(() => document.activeElement.blur()); await t.waitForTimeout(500);
  c = await t.getByRole("dialog").last().boundingBox();
  await recorte(t, c.x, c.y, 600, 510, "cartao-word.webp");

  // Procurar o estilo de uma revista, e as regras de um modelo da pessoa.
  t = await abrir(1440, 1300);
  await t.getByText("Modelos", { exact: true }).first().click(); await t.waitForTimeout(700);
  await t.getByRole("button", { name: /^Novo modelo/ }).first().click();
  await t.getByLabel("Nome do modelo").fill("Modelo da minha faculdade"); await t.getByText("O de uma revista").click(); await t.waitForTimeout(700);
  const busca = t.getByPlaceholder(/Buscar revista/); await busca.fill("Revista Brasileira"); await t.waitForTimeout(2500);
  c = await t.getByRole("dialog").last().boundingBox(); const l = await busca.boundingBox();
  await recorte(t, c.x, Math.round(l.y) - 14, 520, 420, "cartao-revistas.webp");
  await t.getByText("Autor e data (ABNT)").last().click(); await t.waitForTimeout(300);
  await t.getByRole("button", { name: "Criar e editar" }).click(); await t.waitForTimeout(2500);
  await t.mouse.move(700, 1290); await t.waitForTimeout(400);
  await recorte(t, 993, 131, 400, 410, "cartao-modelo.webp");
} finally { await b.close(); servidor.kill(); }
