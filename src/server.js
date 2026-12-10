import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { URL, fileURLToPath } from 'node:url';
import { despacharRotaChamados } from './routes/chamados.routes.js';
import { getStorageMode } from './repositories/chamados.repository.js';

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function criarResHelper(res) {
  return {
    setHeader(k, v) {
      res.setHeader(k, v);
    },
    status(code) {
      res.statusCode = code;
      return {
        json(obj) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(obj));
        },
        end() {
          res.end();
        }
      };
    }
  };
}

function tentarServirEstatico(pathname, res) {
  const relativo = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const caminhoResolvido = path.resolve(PUBLIC_DIR, relativo);
  if (!caminhoResolvido.startsWith(PUBLIC_DIR)) return false;
  if (!fs.existsSync(caminhoResolvido) || !fs.statSync(caminhoResolvido).isFile()) return false;
  const ext = path.extname(caminhoResolvido).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  res.end(fs.readFileSync(caminhoResolvido));
  return true;
}

export const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
  const query = Object.fromEntries(parsedUrl.searchParams.entries());
  const resHelper = criarResHelper(res);

  if (req.method === 'GET' && pathname === '/api/v1/health') {
    return resHelper.status(200).json({
      status: 'ok',
      storage: getStorageMode()
    });
  }

  // Leitura do corpo JSON para POST e PUT
  let body = {};
  if (req.method === 'POST' || req.method === 'PUT') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf-8').trim();
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        return resHelper.status(400).json({ erro: 'JSON malformado no corpo da requisicao.' });
      }
    }
  }

  const resultadoRota = despacharRotaChamados(req.method, pathname, { query, body }, resHelper);
  if (resultadoRota) return resultadoRota;

  if (req.method === 'GET' && !pathname.startsWith('/api/')) {
    if (tentarServirEstatico(pathname, res)) return;
  }

  return resHelper.status(404).json({ erro: 'Rota nao encontrada.' });
});

if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  server.listen(PORT, () => {
    const modo = getStorageMode();
    console.log(`[Zeladoria IFPI] Servidor rodando em http://localhost:${PORT} (armazenamento: ${modo})`);
    console.log(`[Zeladoria IFPI] API RESTful: http://localhost:${PORT}/api/v1/chamados`);
  });
}
