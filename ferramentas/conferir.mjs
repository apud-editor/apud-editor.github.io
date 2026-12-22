// Confere o site. Falha (sai com erro) se alguma regra não valer.
//
//   npm run conferir                                      (os arquivos desta pasta)
//   npm run conferir -- https://apud-editor.github.io/    (o site no ar)
//
// Para usar outro navegador, aponte a variável CHROME para ele.
import AxeBuilder from "@axe-core/playwright";
import { chromium, request } from "playwright";
import { servir } from "./servidor.mjs";

const INSTALADOR = "https://github.com/apud-editor/apud/releases/latest/download/Apud-Editor-instalador.exe";
const RODAPE = ["https://github.com/apud-editor/apud/issues", "https://github.com/apud-editor/apud"];
const LARGURAS = [1360, 1000, 390];

const local = process.argv[2] ? null : await servir();
const endereco = process.argv[2] ?? local.endereco;
const origem = new URL(endereco).origin;
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1,localhost" } : undefined;
const falhas = [];
const exigir = (vale, frase) => { if (!vale) falhas.push(frase); };

const navegador = await chromium.launch({ executablePath: process.env.CHROME || undefined, proxy: local ? undefined : proxy });

async function abrir(largura, movimento) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: 860 }, reducedMotion: movimento });
  const tela = await contexto.newPage();
  const onde = `${largura} px`;
  tela.on("console", (m) => { if (m.type() === "error") falhas.push(`${onde}: erro no console: ${m.text()}`); });
  tela.on("pageerror", (e) => falhas.push(`${onde}: erro na página: ${e.message}`));
  tela.on("request", (r) => { if (!r.url().startsWith(`${origem}/`) && !r.url().startsWith("data:")) falhas.push(`${onde}: pediu algo a outro endereço: ${r.url()}`); });
  tela.on("response", (r) => { if (r.status() >= 400) falhas.push(`${onde}: ${r.status()} em ${r.url()}`); });
  tela.on("requestfailed", (r) => falhas.push(`${onde}: não carregou ${r.url()}`));
  await tela.goto(endereco, { waitUntil: "load" });
  await tela.evaluate(() => document.fonts.ready);
  return tela;
}

/** Nada passa da largura da tela, e nenhuma imagem falta. */
async function conferirDesenho(tela, onde) {
  // Rola a página toda, para as imagens que só carregam quando aparecem.
  await tela.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
    scrollTo(0, 0);
  });
  await tela.waitForLoadState("networkidle");
  const { fora, faltando } = await tela.evaluate(async () => {
    const largura = document.documentElement.clientWidth;
    const fora = [...document.body.querySelectorAll("*")]
      .filter((e) => !e.closest("svg") || e.tagName === "svg")
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > largura + 0.5 || r.left < -0.5); })
      .map((e) => `${e.tagName.toLowerCase()}.${e.className}`);
    const faltando = [];
    for (const i of document.images) {
      i.loading = "eager";
      await i.decode().catch(() => {});
      if (!i.complete || !i.naturalWidth) faltando.push(i.getAttribute("src"));
    }
    return { fora, faltando };
  });
  exigir(!fora.length, `${onde}: passa da largura da tela: ${fora.join(", ")}`);
  exigir(!faltando.length, `${onde}: imagem faltando: ${faltando.join(", ")}`);
}

async function conferirNorma(tela, norma, onde) {
  const estado = await tela.evaluate(() => ({
    botoes: [...document.querySelectorAll("[data-norma]")].map((b) => `${b.dataset.norma}=${b.getAttribute("aria-pressed")}`),
    imagens: [...document.querySelectorAll("[data-de]")].filter((i) => i.getClientRects().length).map((i) => i.getAttribute("src")),
  }));
  const botoes = ["abnt", "apa"].map((n) => `${n}=${n === norma}`);
  exigir(`${estado.botoes}` === `${botoes}`, `${onde}: aria-pressed errado: ${estado.botoes}`);
  exigir(`${estado.imagens}` === `imagens/editor-${norma}.webp,imagens/pagina-${norma}.webp`, `${onde}: imagens erradas em ${norma}: ${estado.imagens}`);
}

async function conferirAcessibilidade(tela, onde) {
  const { violations } = await new AxeBuilder({ page: tela }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  for (const v of violations) falhas.push(`${onde}: acessibilidade (${v.id}): ${v.help}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

try {
  for (const largura of LARGURAS) {
    const onde = `${largura} px`;
    const tela = await abrir(largura, "reduce");
    const animacoes = await tela.evaluate(() => document.getAnimations().length);
    exigir(animacoes === 0, `${onde}: com "reduzir movimento", ainda há ${animacoes} animações`);
    await conferirDesenho(tela, onde);
    await conferirNorma(tela, "abnt", onde);
    await conferirAcessibilidade(tela, `${onde}, ABNT`);

    // Com o mouse.
    await tela.getByRole("button", { name: "APA" }).click();
    await conferirNorma(tela, "apa", `${onde}, mouse`);
    await conferirDesenho(tela, `${onde}, APA`);
    await conferirAcessibilidade(tela, `${onde}, APA`);
    await tela.getByRole("button", { name: "ABNT" }).click();
    await conferirNorma(tela, "abnt", `${onde}, mouse`);

    // Só com o teclado, desde o começo da página.
    await tela.reload();
    for (let i = 0; i < 20 && (await tela.evaluate(() => document.activeElement?.dataset.norma)) !== "apa"; i++) await tela.keyboard.press("Tab");
    await tela.keyboard.press("Enter");
    await conferirNorma(tela, "apa", `${onde}, teclado`);
    await tela.keyboard.press("Shift+Tab");
    await tela.keyboard.press("Space");
    await conferirNorma(tela, "abnt", `${onde}, teclado`);

    exigir((await tela.context().cookies()).length === 0, `${onde}: a página criou cookies`);
    const botoes = await tela.getByRole("link", { name: "Baixar para Windows" }).evaluateAll((l) => l.map((a) => a.href));
    exigir(botoes.length === 2 && botoes.every((h) => h === INSTALADOR), `${onde}: botões de baixar errados: ${botoes}`);
    const links = await tela.locator("footer nav a").evaluateAll((l) => l.map((a) => a.href));
    exigir(`${links}` === `${RODAPE}`, `${onde}: links do rodapé errados: ${links}`);
    await tela.context().close();
  }

  // Sem o pedido de reduzir movimento, a colmeia é animada.
  const animada = await abrir(1360, "no-preference");
  exigir((await animada.evaluate(() => document.getAnimations().length)) > 0, "a colmeia perdeu a animação");
  await animada.context().close();

  // O instalador e os links do rodapé respondem.
  const pedidos = await request.newContext({ proxy });
  const instalador = await pedidos.head(INSTALADOR, { timeout: 60000 });
  const nome = instalador.headers()["content-disposition"] ?? "";
  exigir(instalador.ok() && /\.exe\b/.test(nome) && Number(instalador.headers()["content-length"]) > 1_000_000, `o instalador não veio: ${instalador.status()} ${nome}`);
  for (const link of RODAPE) {
    const resposta = await pedidos.get(link, { timeout: 60000 });
    exigir(resposta.ok(), `o link ${link} não abriu: ${resposta.status()}`);
  }
  await pedidos.dispose();
} finally {
  await navegador.close();
  local?.desligar();
}

if (falhas.length) {
  console.error([...new Set(falhas)].join("\n"));
  process.exit(1);
}
console.log(`Tudo certo em ${endereco}, a ${LARGURAS.join(", ")} px.`);
