// Refaz imagens/compartilhar.png (1200 × 630): o alto da página, sem o botão.
//   npm run compartilhar
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { servir } from "./servidor.mjs";

const site = await servir();
const navegador = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const tela = await navegador.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
  await tela.goto(site.endereco);
  await tela.addStyleTag({ content: ".acao,main,.mel{display:none}.alto{height:630px;overflow:hidden}.abertura{padding-top:56px}" });
  await tela.evaluate(() => document.fonts.ready);
  await tela.screenshot({ path: fileURLToPath(new URL("../imagens/compartilhar.png", import.meta.url)) });
  console.log("imagens/compartilhar.png");
} finally {
  await navegador.close();
  site.desligar();
}
