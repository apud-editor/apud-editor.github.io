// Refaz imagens/compartilhar.png (1200 × 630): o alto da página, sem o botão, com a tela do programa cortada embaixo.
//   npm run compartilhar
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { servir } from "./servidor.mjs";

const site = await servir();
const navegador = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const tela = await navegador.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
  await tela.goto(site.endereco);
  await tela.addStyleTag({ content: ".acao,.escolha,main>:not(.comparar),.mel{display:none}body{height:630px;overflow:hidden}.miolo{padding-inline:64px}.logo{margin-bottom:18px}.comparar{padding-block:44px 0}" });
  await tela.evaluate(() => document.fonts.ready);
  await tela.screenshot({ path: fileURLToPath(new URL("../imagens/compartilhar.png", import.meta.url)) });
  console.log("imagens/compartilhar.png");
} finally {
  await navegador.close();
  site.desligar();
}
