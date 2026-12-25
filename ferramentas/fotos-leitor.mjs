// Refaz as fotos do Apud PDF Reader (imagens/leitor/*.webp), no programa de verdade, com os PDFs inventados de testes/pdfs.
//   npm run fotos-leitor -- <pasta do leitor, já com npm ci> [só estas, separadas por espaço]
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

if (!process.argv[2]) throw new Error("Diga a pasta do leitor: npm run fotos-leitor -- ../../apud-pdf-reader");
const programa = resolve(process.argv[2]);
const so = process.argv.slice(3);
const imagens = fileURLToPath(new URL("../imagens/leitor/", import.meta.url));
mkdirSync(imagens, { recursive: true });
const U = "http://localhost:1430/";
const servidor = spawn(process.execPath, [join(programa, "node_modules/vite/bin/vite.js")], { cwd: programa, stdio: "ignore" });
for (let i = 0; i < 100; i++) { try { if ((await fetch(U)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 200)); }
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });

/** O nome que aparece na aba, e o PDF de prova que ele é. */
const PDFS = {
  "Horta em vasos": "horta.pdf",
  "Contrato de aluguel": "dia-a-dia/contrato.pdf",
  "Ficha de inscrição": "ficha.pdf",
  "O relógio do capitão": "livro-antigo.pdf",
  "Passeio no morro": "cores.pdf",
  "Feira de mudas": "dia-a-dia/folheto.pdf",
  "Apostila de jardinagem": "dia-a-dia/apostila.pdf",
  "Currículo": "dia-a-dia/curriculo.pdf",
  "Boletim do prédio": "colunas.pdf",
};
/** A estante do Início: o título, a pasta, as páginas, onde parou e há quantos dias. */
const ESTANTE = [["Feira de mudas", "Casa", 1, 0, 0], ["Passeio no morro", "Livros", 5, 3, 0], ["Contrato de aluguel", "Casa", 2, 1, 1], ["Apostila de jardinagem", "Faculdade", 2, 1, 2], ["O relógio do capitão", "Livros", 2, 1, 5], ["Currículo", "Downloads", 1, 0, 8], ["Boletim do prédio", "Downloads", 3, 0, 9], ["Ficha de inscrição", "Downloads", 3, 0, 12]]
  .map(([titulo, pasta, paginas, parou, dias]) => ({ titulo, pasta, paginas, dias, ...(parou && { parou }) }));

async function gravar(png, nome, l, a) {
  const t = await b.newPage();
  const url = await t.evaluate(async ([d, l, a]) => { const f = new Image(); f.src = "data:image/png;base64," + d; await f.decode(); const q = Object.assign(document.createElement("canvas"), { width: l, height: a }); const p = q.getContext("2d"); p.imageSmoothingQuality = "high"; p.drawImage(f, 0, 0, l, a); return q.toDataURL("image/webp", 0.88); }, [png.toString("base64"), l, a]);
  writeFileSync(join(imagens, nome), Buffer.from(url.split(",")[1], "base64")); await t.close(); console.log("imagens/leitor/" + nome);
}
/** Grava a tela, ou uma parte dela, com o dobro dos pontos. */
async function foto(t, nome, parte) {
  const v = t.viewportSize(), c = parte ?? { x: 0, y: 0, width: v.width, height: v.height };
  await gravar(await t.screenshot({ clip: c }), nome, c.width * 2, c.height * 2);
}
async function programaAberto(busca, largura, altura, aparencia = {}) {
  const c = await b.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 2.5, colorScheme: "light", reducedMotion: "reduce", locale: "pt-BR" });
  const t = await c.newPage();
  t.setDefaultTimeout(20000);
  await t.addInitScript((a) => localStorage.setItem("leitor:aparencia", a), JSON.stringify(aparencia));
  await t.route(/\/testes\/pdfs\//, (r) => {
    const nome = decodeURIComponent(new URL(r.request().url()).pathname).split("/pdfs/")[1].replace(/\.pdf$/, "");
    return PDFS[nome] ? r.fulfill({ body: readFileSync(join(programa, "testes/pdfs", PDFS[nome])), contentType: "application/pdf" }) : r.continue();
  });
  await t.route(/\/src\/inicio\/prova\/de-mentira\.ts/, async (r) => {
    const resposta = await r.fetch(), codigo = await resposta.text();
    const novo = codigo.replace(/const CHEIA = \[[\s\S]*?\n\];/, () => `const CHEIA = ${JSON.stringify(ESTANTE)};`).replace(/\bpdfInventado\(f\)/, "ponte.lerArquivo(`/testes/pdfs/${f.titulo}.pdf`)").replace(/\[CHEIA\[3\], CHEIA\[5\]\]/, "[CHEIA[1]]").replace(/if \(qual === "cheia"\) escolhidas\.push\([^)]*\);/, "");
    return r.fulfill({ response: resposta, body: novo });
  });
  // No navegador, os campos da ficha vêm de um exemplo que a conhece pelo nome do arquivo, e as letras de "Cobrir dados" são
  // medidas com uma letra parecida (no programa, quem dá o lugar de cada uma é a oficina): aqui, com a do próprio contrato.
  await t.route(/\/src\/(ponte\/oficina|leitura\/texto\/regua)\.ts/, async (r) => {
    const resposta = await r.fetch(), codigo = await resposta.text();
    return r.fulfill({ response: resposta, body: codigo.replace('endsWith("/ficha.pdf")', 'endsWith("/Ficha de inscrição.pdf")').replace("`100px ${letra}`", '`100px ${letra === "sans-serif" ? "Carlito" : letra}`') });
  });
  await t.goto(U + busca);
  return t;
}
const botao = (t, name) => t.getByRole("button", { name, exact: typeof name === "string" }).first();
async function ler(nome, largura, altura, aparencia) {
  const t = await programaAberto(`?pdf=${encodeURIComponent(nome + ".pdf")}`, largura, altura, aparencia);
  await botao(t, "Abrir outro PDF").click();
  await t.waitForSelector("[data-folha='1'] canvas");
  await t.waitForTimeout(700);
  return t;
}
async function irPara(t, pagina, desce = 0) {
  const campo = t.locator("input[aria-label*='ágina']").first();
  await campo.fill(String(pagina)); await campo.press("Enter"); await t.waitForTimeout(500);
  if (desce) { const f = await t.locator(`[data-folha='${pagina}']`).boundingBox(); await t.mouse.move(f.x + 40, 400); await t.mouse.wheel(0, desce); }
  await t.waitForTimeout(900);
}
async function ferramenta(nome, qual, largura, altura, aparencia) {
  const t = await ler(nome, largura, altura, aparencia);
  await botao(t, "Mais").click();
  await t.getByRole("menuitem", { name: "Ferramentas" }).click();
  await t.getByRole("menuitem", { name: qual }).click();
  await t.waitForTimeout(2000);
  return t;
}
/** Seleciona de um trecho a outro da página, com o mouse, como a pessoa faz. */
async function selecionar(t, pagina, de, ate) {
  const [i, f] = await t.evaluate(([pagina, de, ate]) => {
    const texto = document.querySelector(`[data-texto-da-pagina='${pagina}']`);
    const nos = []; const w = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT); while (w.nextNode()) nos.push(w.currentNode);
    const canto = (frase, fim) => { for (const n of nos) { const p = n.data.indexOf(frase); if (p < 0) continue; const r = document.createRange(); const q = fim ? p + frase.length - 1 : p; r.setStart(n, q); r.setEnd(n, q + 1); const c = r.getBoundingClientRect(); return [fim ? c.right - 1 : c.left + 1, c.top + c.height / 2]; } throw new Error("Não achei: " + frase); };
    return [canto(de, false), canto(ate, true)];
  }, [pagina, de, ate]);
  await t.mouse.move(...i); await t.mouse.down(); await t.mouse.move((i[0] + f[0]) / 2, (i[1] + f[1]) / 2, { steps: 4 }); await t.mouse.move(...f, { steps: 4 }); await t.mouse.up();
  await t.waitForTimeout(400);
}
const parado = async (t) => { const x = t.getByRole("button", { name: /^Voltar para a p/ }).locator("xpath=following-sibling::button"); if (await x.count()) await x.first().click(); await t.evaluate(() => document.activeElement?.blur()); await t.mouse.move(2, t.viewportSize().height - 2); await t.waitForTimeout(600); };

const FOTOS = {};
for (const [cor, tema] of [["branca", "claro"], ["papel", "claro"], ["escura", "escuro"]])
  FOTOS[`pagina-${cor}`] = async () => {
    const t = await ler("Horta em vasos", 1200, 716, { tema, pagina: cor });
    await botao(t, "Páginas e sumário").click(); await t.waitForTimeout(500);
    await irPara(t, 3); await parado(t);
    await foto(t, `pagina-${cor}.webp`);
  };
/** A mesma página anotada, duas vezes: com o painel, e numa janela menor, que na entrada do site aparece quase no tamanho de verdade. */
for (const [nome, largura, painel] of [["anotar", 1200, true], ["entrada", 860, false]]) FOTOS[nome] = async () => {
  const t = await ler("Horta em vasos", largura, 760);
  if (painel) await botao(t, /^Anotações/).click(); await t.waitForTimeout(500);
  await irPara(t, 2);
  await selecionar(t, 2, "observe a janela", "que horas ele sai"); await botao(t, "Verde").click(); await t.waitForTimeout(300);
  await selecionar(t, 2, "o vento seca a terra", "mais depressa"); await botao(t, "Rosa").click(); await t.waitForTimeout(300);
  await selecionar(t, 2, "agrupe as plantas", "perdem menos água"); await botao(t, "Comentar").click(); await t.waitForTimeout(400);
  await t.keyboard.type("Juntar os vasos perto da porta."); await t.waitForTimeout(500);
  await t.getByRole("dialog", { name: "Anotação" }).getByRole("button", { name: "Amarelo" }).click(); await t.waitForTimeout(900);
  await foto(t, nome + ".webp");
};
FOTOS.cobrir = async () => {
  const t = await ferramenta("Contrato de aluguel", /Cobrir/, 1200, 760);
  for (const nome of ["Nomes", "CPF", "Endereços"]) await t.getByRole("checkbox", { name: new RegExp("^" + nome) }).click();
  await parado(t); await foto(t, "cobrir.webp");
};
FOTOS.escaneado = async () => {
  const t = await ler("O relógio do capitão", 900, 720, { tema: "escuro", pagina: "branca" });
  await botao(t, "Reconhecer o texto").click();
  await t.waitForFunction(() => document.querySelectorAll("[data-texto-da-pagina='1'] span").length > 20, null, { timeout: 60000 });
  await t.waitForTimeout(6000);
  await t.keyboard.press("Control+f"); await t.keyboard.type("retrato"); await t.waitForTimeout(2500);
  await foto(t, "escaneado.webp");
};
FOTOS.formulario = async () => {
  const t = await ler("Ficha de inscrição", 900, 760);
  const folha = t.locator("[data-folha='1']");
  await folha.getByRole("textbox").first().waitFor(); await t.waitForTimeout(800);
  for (const [nome, v] of [["Nome completo", "Joana Dias Melo"], ["Data de nascimento", "12/03/1988"], ["Telefone", "(47) 5550-0142"], ["Endereço", "Rua do Campo, 88"], ["Bairro", "Centro"]]) await folha.getByRole("textbox", { name: nome }).first().fill(v);
  await parado(t); await foto(t, "formulario.webp");
};
FOTOS.word = async () => {
  const t = await ferramenta("Apostila de jardinagem", /Word/, 1100, 760);
  await botao(t, "Converter em Word").click(); await t.waitForTimeout(6000); await foto(t, "word-pronto.webp");
};
FOTOS.inicio = async () => {
  const t = await programaAberto("?estante=cheia", 1200, 860);
  await t.waitForTimeout(5000); await parado(t); await foto(t, "inicio.webp");
};
FOTOS.lado = async () => {
  const t = await ler("Horta em vasos", 1200, 760);
  await t.evaluate(() => history.replaceState(0, "", "?pdf=" + encodeURIComponent("Feira de mudas.pdf")));
  await botao(t, "Mais").click(); await t.getByRole("menuitem", { name: /ao lado/ }).click(); await t.waitForTimeout(3000);
  await foto(t, "lado-a-lado.webp");
};
/** Os desenhos da página Ferramentas, soltos, para a grade do site. O anel do selo fica da cor do cartão de lá. */
FOTOS.ferramentas = async () => {
  const t = await programaAberto("", 1200, 860);
  await botao(t, "Ferramentas").click(); await t.waitForTimeout(500);
  const nomes = { "Juntar PDFs": "juntar", "Dividir": "dividir", "Organizar páginas": "organizar", "Diminuir o tamanho": "diminuir", "Numerar páginas": "numerar", "PDF em Word": "word", "PDF em imagens": "em-imagens", "Imagens em PDF": "de-imagens", "Cobrir dados": "cobrir", "Colocar senha": "senha", "Tirar a senha": "tirar-senha", "Reconhecer o texto": "reconhecer" };
  await t.evaluate((nomes) => {
    const svgs = Object.entries(nomes).map(([nome, id]) => { const s = [...document.querySelectorAll("button")].find((b) => b.textContent.trim().endsWith(nome) && b.querySelector("svg[viewBox]") && b.getBoundingClientRect().height > 100).querySelector("svg").cloneNode(true); s.id = "d-" + id; s.style.cssText = "width:88px;height:88px;display:inline-block"; s.removeAttribute("class"); return s; });
    document.documentElement.style.cssText = document.body.style.cssText = "background:transparent;--fundo-do-desenho:#f1f0ee"; document.body.replaceChildren(...svgs);
  }, nomes);
  await t.evaluate(() => document.fonts.ready);
  for (const id of Object.values(nomes)) await gravar(await t.locator("#d-" + id).screenshot({ omitBackground: true }), `ferramenta-${id}.webp`, 220, 220);
};
let falhou = false;
try {
  await Promise.all(Object.entries(FOTOS).filter(([n]) => !so.length || so.includes(n)).map(([n, f]) => f().catch((e) => { falhou = true; console.error(n, e.message.slice(0, 400)); })));
} finally { await b.close(); servidor.kill(); }
if (falhou) process.exit(1);
