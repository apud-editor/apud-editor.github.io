// Refaz as cinco fotos do site, com o programa de verdade.
//
//   npm run fotos -- <pasta do programa>
//
// A pasta é uma cópia de github.com/apud-editor/apud, já com `npm ci`.
// O roteiro liga o programa no navegador, abre o trabalho do exemplo e fotografa.
// Para usar outro navegador, aponte a variável CHROME para ele.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { montarApud, NOME } from "./trabalho-do-exemplo.mjs";

const pasta = process.argv[2];
if (!pasta) throw new Error("Diga a pasta do programa: npm run fotos -- ../apud");
const programa = resolve(pasta);
const imagens = fileURLToPath(new URL("../imagens/", import.meta.url));
const PORTA = 1423;
const ENDERECO = `http://localhost:${PORTA}/`;

const servidor = spawn(process.execPath, [join(programa, "node_modules/vite/bin/vite.js"), "--port", String(PORTA), "--strictPort"], { cwd: programa, stdio: "ignore" });
let navegador;

/** Espera o programa responder. */
async function esperarPrograma() {
  for (let i = 0; i < 100; i++) {
    if (servidor.exitCode !== null) throw new Error("O programa não ligou. A porta está ocupada ou faltou o npm ci?");
    try {
      if ((await fetch(ENDERECO)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("O programa demorou demais para ligar.");
}

/** Uma tela nova, com o trabalho do exemplo já aberto. */
async function abrir({ largura, altura, escala, tema = "light" }) {
  const contexto = await navegador.newContext({
    viewport: { width: largura, height: altura }, deviceScaleFactor: escala,
    colorScheme: tema, reducedMotion: "reduce", locale: "pt-BR",
  });
  const tela = await contexto.newPage();
  await tela.goto(ENDERECO);
  await tela.evaluate(([nome, conteudo]) => localStorage.setItem(`apud:previa:${nome}.apud`, JSON.stringify({ conteudo, modificado: Date.now() })), [NOME, montarApud(programa)]);
  await tela.reload();
  await tela.getByText(NOME).first().dblclick();
  await tela.locator(".ProseMirror").first().waitFor();
  await tela.waitForTimeout(2000);
  return tela;
}

/** Reduz a foto ao tamanho final e grava em webp, com qualidade 88. */
async function gravar(png, nome, largura, altura, corte) {
  const tela = await navegador.newPage();
  const url = await tela.evaluate(async ([dados, l, a, c]) => {
    const foto = new Image();
    foto.src = `data:image/png;base64,${dados}`;
    await foto.decode();
    const quadro = Object.assign(document.createElement("canvas"), { width: l, height: a });
    const pincel = quadro.getContext("2d");
    pincel.imageSmoothingQuality = "high";
    if (c) pincel.drawImage(foto, c.x, c.y, c.largura, c.altura, 0, 0, l, a);
    else pincel.drawImage(foto, 0, 0, l, a);
    return quadro.toDataURL("image/webp", 0.88);
  }, [png.toString("base64"), largura, altura, corte]);
  writeFileSync(join(imagens, `${nome}.webp`), Buffer.from(url.split(",")[1], "base64"));
  await tela.close();
  console.log(`imagens/${nome}.webp`);
}

/** A tela do programa, com "Introdução" logo abaixo da barra. */
async function fotografarEditor(tela, nome) {
  const titulo = tela.locator(".ProseMirror h1", { hasText: "Introdução" }).first();
  await titulo.evaluate((h) => {
    document.activeElement?.blur();
    let rolagem = h.parentElement;
    while (rolagem && !(rolagem.scrollHeight > rolagem.clientHeight && /auto|scroll/.test(getComputedStyle(rolagem).overflowY))) rolagem = rolagem.parentElement;
    rolagem.scrollTop += h.getBoundingClientRect().top - rolagem.getBoundingClientRect().top - 16;
  });
  await tela.mouse.move(0, 859);
  await tela.waitForTimeout(800);
  await gravar(await tela.screenshot(), nome, 1400, 1204);
}

async function trocarModelo(tela, de, para) {
  await tela.getByRole("button", { name: `Modelo do trabalho: ${de}` }).click();
  await tela.getByText(para, { exact: true }).click();
  // Depois de trocar, o programa sugere o que muda na abertura: aceita a sugestão.
  const aplicar = tela.getByRole("button", { name: /^Aplicar/ });
  await aplicar.waitFor({ timeout: 5000 }).catch(() => {});
  if (await aplicar.count()) await aplicar.click();
  await tela.getByRole("button", { name: `Modelo do trabalho: ${para}` }).waitFor();
  await tela.waitForTimeout(1500);
}

/** A página da introdução na prévia do PDF, cortada embaixo na proporção 1560 × 1720. */
async function fotografarPagina(tela, nome) {
  await tela.keyboard.press("Alt+p");
  await tela.locator("svg.typst-doc").waitFor({ timeout: 60000 });
  await tela.waitForTimeout(4000);
  // A primeira página de texto é a da primeira frase da introdução. A prévia só desenha
  // o que está perto da tela, então passa de página em página até achar.
  const folhas = tela.locator(".previa-folha");
  let indice = -1;
  for (let i = 0; i < (await folhas.count()) && indice < 0; i++) {
    await folhas.nth(i).evaluate((f) => f.scrollIntoView({ block: "start" }));
    await tela.waitForTimeout(700);
    const texto = await tela.evaluate((n) => document.querySelectorAll("svg.typst-doc .typst-page")[n]?.textContent ?? "", i);
    if (texto.replace(/\s/g, "").toLowerCase().includes("asaladeesperatambém")) indice = i;
  }
  if (indice < 0) throw new Error("Não achei a página da introdução na prévia.");
  const folha = folhas.nth(indice);
  await folha.evaluate((f) => f.scrollIntoView({ block: "start" }));
  await tela.waitForTimeout(1500);
  const { x, y, width } = await folha.boundingBox();
  const altura = (largura) => (largura * 1720) / 1560;
  const png = await tela.screenshot({ clip: { x, y, width, height: altura(width) } });
  await gravar(png, nome, 1200, 1323, await corteSemPartirLinha(png, altura(1)));
}

/**
 * O corte embaixo não pode passar no meio de uma linha. Se passar, apara um pouco
 * das margens dos lados (no máximo 3% de cada), o que mantém a proporção e sobe o corte.
 */
async function corteSemPartirLinha(png, proporcao) {
  const tela = await navegador.newPage();
  const corte = await tela.evaluate(async ([dados, p]) => {
    const foto = new Image();
    foto.src = `data:image/png;base64,${dados}`;
    await foto.decode();
    const quadro = Object.assign(document.createElement("canvas"), { width: foto.width, height: foto.height });
    const pincel = quadro.getContext("2d");
    pincel.drawImage(foto, 0, 0);
    const emBranco = (y) => pincel.getImageData(0, y, foto.width, 1).data.every((v) => v > 250);
    // Folga de 12 pontos da foto em branco logo acima do corte.
    for (let largura = foto.width; largura >= foto.width * 0.94; largura -= 2) {
      const base = Math.floor(largura * p);
      let limpo = true;
      for (let y = base - 12; y < base && limpo; y++) limpo = emBranco(y);
      if (limpo) return { x: (foto.width - largura) / 2, y: 0, largura, altura: largura * p };
    }
    return null;
  }, [png.toString("base64"), proporcao]);
  await tela.close();
  if (!corte) throw new Error("O corte da página parte uma linha ao meio.");
  return corte;
}

/** A lista do "@", no tema escuro. */
async function fotografarCitar() {
  const tela = await abrir({ largura: 1000, altura: 860, escala: 3, tema: "dark" });
  await tela.keyboard.press("Alt+e");
  const paragrafo = tela.locator(".ProseMirror p", { hasText: "A espera aproxima" });
  await paragrafo.evaluate((p) => p.scrollIntoView({ block: "center" }));
  await paragrafo.click();
  await tela.keyboard.press("End");
  await tela.keyboard.type(" @mart", { delay: 80 });
  const lista = tela.getByRole("listbox").last();
  await lista.waitFor();
  await tela.waitForTimeout(1000);
  // A janelinha inteira é o primeiro antepassado da lista que flutua sobre a tela.
  const caixa = await lista.evaluate((l) => {
    let e = l;
    while (e.parentElement && !["absolute", "fixed"].includes(getComputedStyle(e).position)) e = e.parentElement;
    const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  const [largura, altura] = [644, 345];
  // Na horizontal, o corte pega a coluna do texto inteira. Na vertical, procura
  // uma altura em que as duas bordas passem entre as linhas, sem partir nenhuma.
  const clip = await tela.evaluate(([lista, l, a]) => {
    const coluna = document.querySelector(".ProseMirror").getBoundingClientRect();
    const x = Math.round(coluna.x + coluna.width / 2 - l / 2);
    const linhas = [];
    const textos = document.createTreeWalker(document.querySelector(".ProseMirror"), NodeFilter.SHOW_TEXT);
    for (let no = textos.nextNode(); no; no = textos.nextNode()) {
      const trecho = document.createRange();
      trecho.selectNodeContents(no);
      linhas.push(...[...trecho.getClientRects()].map((r) => [r.top, r.bottom]));
    }
    // A borda de cima deixa a lista e o que foi digitado; a de baixo, a lista inteira.
    const escondida = (y) => y > lista.y && y < lista.y + lista.height;
    const parte = (y) => !escondida(y) && linhas.some(([de, ate]) => y > de - 3 && y < ate + 3);
    for (let y = Math.round(lista.y + lista.height + 12 - a); y <= lista.y - 40; y++)
      if (y >= 0 && y + a <= innerHeight && !parte(y) && !parte(y + a)) return { x, y, width: l, height: a };
    return null;
  }, [caixa, largura, altura]);
  if (!clip) throw new Error('Não achei um corte da lista do "@" que não parta uma linha.');
  if (caixa.x < clip.x || caixa.x + caixa.width > clip.x + largura) throw new Error('A lista do "@" não cabe no corte.');
  await gravar(await tela.screenshot({ clip }), "citar", 1300, 696);
}

try {
  await esperarPrograma();
  navegador = await chromium.launch({ executablePath: process.env.CHROME || undefined });

  // Na primeira vez o programa prepara as bibliotecas e recarrega a tela: esquenta antes.
  const ensaio = await abrir({ largura: 1000, altura: 860, escala: 1 });
  await ensaio.keyboard.press("Alt+p");
  await ensaio.waitForTimeout(12000);
  await ensaio.context().close();

  const editor = await abrir({ largura: 1000, altura: 860, escala: 2 });
  await editor.keyboard.press("Alt+e");
  await fotografarEditor(editor, "editor-abnt");
  await trocarModelo(editor, "ABNT", "APA");
  await fotografarEditor(editor, "editor-apa");
  await editor.context().close();

  for (const modelo of ["ABNT", "APA"]) {
    const tela = await abrir({ largura: 1000, altura: 1400, escala: 3 });
    if (modelo === "APA") await trocarModelo(tela, "ABNT", "APA");
    await fotografarPagina(tela, `pagina-${modelo.toLowerCase()}`);
    await tela.context().close();
  }

  await fotografarCitar();
} finally {
  await navegador?.close();
  servidor.kill();
}
