// Confere o site. Falha (sai com erro) se alguma regra não valer.
//
//   npm run conferir                                      (os arquivos desta pasta)
//   npm run conferir -- https://apud-editor.github.io/    (o site no ar)
//
// Para usar outro navegador, aponte a variável CHROME para ele.
import AxeBuilder from "@axe-core/playwright";
import { chromium, devices, request } from "playwright";
import { servir } from "./servidor.mjs";

const EDITOR = "https://github.com/apud-editor/apud/releases/latest/download/Apud-Editor-instalador.exe";
const LEITOR = "https://github.com/apud-editor/apud-pdf-reader/releases/latest/download/Apud-PDF-Reader-instalador.exe";
const CODIGO = "https://github.com/apud-editor";
const LARGURAS = [1360, 1000, 390];
/** Cada página: os botões de baixar, na ordem, e a troca de fotos dela (o nome do botão e a foto que ele mostra). */
const PAGINAS = {
  "": { baixar: [EDITOR, LEITOR, EDITOR, LEITOR] },
  "editor/": { baixar: [EDITOR, EDITOR, EDITOR], troca: { ABNT: "tela-abnt.webp", APA: "tela-apa.webp" } },
  "pdf-reader/": { baixar: [LEITOR, LEITOR, LEITOR], troca: { Branca: "pagina-branca.webp", Papel: "pagina-papel.webp", Escura: "pagina-escura.webp" } },
};

const local = process.argv[2] ? null : await servir();
const endereco = process.argv[2] ?? local.endereco;
const origem = new URL(endereco).origin;
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1,localhost" } : undefined;
const falhas = [];
const exigir = (vale, frase) => { if (!vale) falhas.push(frase); };

const navegador = await chromium.launch({ executablePath: process.env.CHROME || undefined, proxy: local ? undefined : proxy });

async function abrir(pagina, onde, opcoes) {
  const contexto = await navegador.newContext(opcoes);
  const tela = await contexto.newPage();
  tela.on("console", (m) => { if (m.type() === "error") falhas.push(`${onde}: erro no console: ${m.text()}`); });
  tela.on("pageerror", (e) => falhas.push(`${onde}: erro na página: ${e.message}`));
  tela.on("request", (r) => { if (!r.url().startsWith(`${origem}/`) && !r.url().startsWith("data:")) falhas.push(`${onde}: pediu algo a outro endereço: ${r.url()}`); });
  tela.on("response", (r) => { if (r.status() >= 400) falhas.push(`${onde}: ${r.status()} em ${r.url()}`); });
  tela.on("requestfailed", (r) => falhas.push(`${onde}: não carregou ${r.url()}`));
  await tela.goto(endereco + pagina, { waitUntil: "load" });
  await tela.evaluate(() => document.fonts.ready);
  return tela;
}

/** Nada passa da largura da tela, e nenhuma imagem falta. */
async function conferirDesenho(tela, onde) {
  const { fora, faltando } = await tela.evaluate(async () => {
    const faltando = [];
    for (const i of document.images) {
      i.loading = "eager";
      await i.decode().catch(() => {});
      if (!i.complete || !i.naturalWidth) faltando.push(i.getAttribute("src"));
    }
    const largura = document.documentElement.clientWidth;
    // Uma foto mostrada de perto é maior que a moldura, que a corta: conta a moldura, não a foto.
    const cortada = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX === "hidden") return true; return false; };
    const fora = [...document.body.querySelectorAll("*")]
      .filter((e) => !e.closest("svg") || e.tagName === "svg")
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > largura + 0.5 || r.left < -0.5) && !cortada(e); })
      .map((e) => `${e.tagName.toLowerCase()}.${e.className}`);
    return { fora, faltando };
  });
  exigir(!fora.length, `${onde}: passa da largura da tela: ${fora.join(", ")}`);
  exigir(!faltando.length, `${onde}: imagem faltando: ${faltando.join(", ")}`);
}

async function conferirTroca(tela, troca, qual, onde) {
  const { apertados, fotos } = await tela.evaluate(() => ({
    apertados: [...document.querySelectorAll("[data-mostra][aria-pressed=true]")].map((b) => b.textContent),
    fotos: [...document.querySelectorAll("[data-foto]")].filter((i) => i.getClientRects().length).map((i) => i.getAttribute("src").split("/").pop()),
  }));
  exigir(`${apertados}` === qual && `${fotos}` === troca[qual], `${onde}: em ${qual}, o botão apertado é ${apertados}, e a foto, ${fotos}`);
}

async function conferirAcessibilidade(tela, onde) {
  const { violations } = await new AxeBuilder({ page: tela }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  for (const v of violations) falhas.push(`${onde}: acessibilidade (${v.id}): ${v.help}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/** Todo link para dentro do site leva a uma página e a uma parte que existem. */
async function conferirLinks(tela, onde) {
  const links = await tela.locator("a[href]").evaluateAll((l) => l.map((a) => a.href));
  for (const link of new Set(links.filter((l) => l.startsWith(`${origem}/`)))) {
    const [pagina, parte] = link.split("#");
    const resposta = await tela.request.get(pagina);
    exigir(resposta.ok(), `${onde}: o link ${link} não abriu`);
    if (parte) exigir((await resposta.text()).includes(`id="${parte}"`), `${onde}: o link ${link} não leva a lugar nenhum`);
  }
}

async function conferirPagina(pagina, { baixar, troca }, largura) {
  const onde = `/${pagina} a ${largura} px`;
  const tela = await abrir(pagina, onde, { viewport: { width: largura, height: 860 }, reducedMotion: "reduce" });
  const animacoes = await tela.evaluate(() => document.getAnimations().length);
  exigir(animacoes === 0, `${onde}: com "reduzir movimento", ainda há ${animacoes} animações`);
  await conferirDesenho(tela, onde);
  await conferirAcessibilidade(tela, onde);
  await conferirLinks(tela, onde);
  exigir((await tela.locator("h1").count()) === 1, `${onde}: a página precisa de um título principal, e só um`);
  const botoes = await tela.locator("a.baixar").evaluateAll((l) => l.map((a) => a.href));
  exigir(`${botoes}` === `${baixar}`, `${onde}: botões de baixar errados: ${botoes}`);
  exigir((await tela.locator(`footer a[href="${CODIGO}"]`).count()) === 1, `${onde}: falta o link do código no rodapé`);

  if (troca) {
    const nomes = Object.keys(troca);
    await conferirTroca(tela, troca, nomes[0], onde);
    for (const nome of [...nomes.slice(1), nomes[0]]) {
      await tela.getByRole("button", { name: nome, exact: true }).click();
      await conferirTroca(tela, troca, nome, `${onde}, mouse`);
      await conferirDesenho(tela, `${onde}, ${nome}`);
    }
    // Só com o teclado, desde o começo da página.
    await tela.reload();
    for (let i = 0; i < 20 && (await tela.evaluate(() => document.activeElement?.textContent)) !== nomes[1]; i++) await tela.keyboard.press("Tab");
    await tela.keyboard.press("Enter");
    await conferirTroca(tela, troca, nomes[1], `${onde}, teclado`);
    await tela.keyboard.press("Shift+Tab");
    await tela.keyboard.press("Space");
    await conferirTroca(tela, troca, nomes[0], `${onde}, teclado`);
  }

  // Baixar abre a ajuda para instalar. O instalador mesmo não desce aqui: ele é pedido uma vez só, no fim.
  await tela.evaluate(() => document.addEventListener("click", (e) => e.target.closest("a.baixar") && e.preventDefault()));
  await tela.locator("main a.baixar").first().click();
  exigir(await tela.getByRole("dialog").getByText("Mais informações").first().isVisible(), `${onde}: a ajuda para instalar não abriu`);
  await conferirAcessibilidade(tela, `${onde}, ajuda para instalar`);
  await tela.keyboard.press("Escape");
  exigir((await tela.getByRole("dialog").count()) === 0, `${onde}: a ajuda para instalar não fecha com Esc`);
  exigir((await tela.context().cookies()).length === 0, `${onde}: a página criou cookies`);
  await tela.context().close();
}

try {
  for (const [pagina, regras] of Object.entries(PAGINAS)) {
    await Promise.all(LARGURAS.map((largura) => conferirPagina(pagina, regras, largura)));

    // No celular não dá para instalar: nenhum botão baixa, e o do programa manda o link.
    const onde = `/${pagina} no celular`;
    const celular = await abrir(pagina, onde, { ...devices["iPhone 13"], reducedMotion: "reduce" });
    await conferirDesenho(celular, onde);
    await conferirAcessibilidade(celular, onde);
    exigir((await celular.locator("a.baixar").count()) === 0, `${onde}: ainda há botão de baixar`);
    exigir(await celular.getByRole("button", { name: /^Enviar o link do / }).last().isVisible(), `${onde}: falta o botão de enviar o link`);
    await celular.context().close();
  }

  // Sem o pedido de reduzir movimento, a colmeia e o voo são animados.
  for (const pagina of Object.keys(PAGINAS)) {
    const animada = await abrir(pagina, `/${pagina}`, { viewport: { width: 1360, height: 860 }, reducedMotion: "no-preference" });
    exigir((await animada.evaluate(() => document.getAnimations().length)) > 0, `/${pagina}: perdeu a animação`);
    await animada.context().close();
  }

  // Os instaladores e o link do código respondem. O pedido é de um pedaço: nem todo servidor aceita só o cabeçalho.
  const pedidos = await request.newContext({ proxy });
  for (const instalador of [EDITOR, LEITOR]) {
    const resposta = await pedidos.get(instalador, { headers: { range: "bytes=0-1" }, timeout: 60000 });
    const tamanho = Number(resposta.headers()["content-range"]?.split("/")[1]);
    exigir(resposta.status() === 206 && /\.exe\b/.test(resposta.headers()["content-disposition"] ?? "") && tamanho > 1_000_000, `o instalador não veio: ${instalador}: ${resposta.status()}, ${tamanho} bytes`);
  }
  const codigo = await pedidos.get(CODIGO, { timeout: 60000 });
  exigir(codigo.ok(), `o link ${CODIGO} não abriu: ${codigo.status()}`);
  await pedidos.dispose();
} finally {
  await navegador.close();
  local?.desligar();
}

if (falhas.length) {
  console.error([...new Set(falhas)].join("\n"));
  process.exit(1);
}
console.log(`Tudo certo em ${endereco}, nas ${Object.keys(PAGINAS).length} páginas, a ${LARGURAS.join(", ")} px e no celular.`);
