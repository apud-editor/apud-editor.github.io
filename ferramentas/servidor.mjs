// Serve a pasta do site neste computador, do jeito que o GitHub Pages serve.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const tipos = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2" };

export async function servir() {
  const servidor = createServer(async (pedido, resposta) => {
    const caminho = normalize(decodeURIComponent(new URL(pedido.url, "http://x").pathname));
    try {
      const dados = await readFile(join(raiz, caminho.endsWith("/") ? `${caminho}index.html` : caminho));
      resposta.writeHead(200, { "content-type": tipos[extname(caminho) || ".html"] ?? "application/octet-stream" }).end(dados);
    } catch {
      resposta.writeHead(404).end();
    }
  });
  await new Promise((pronto) => servidor.listen(0, "127.0.0.1", pronto));
  return { endereco: `http://127.0.0.1:${servidor.address().port}/`, desligar: () => servidor.close() };
}
