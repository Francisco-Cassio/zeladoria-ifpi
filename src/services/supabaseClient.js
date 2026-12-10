import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function carregarEnvLocalNoNode() {
  if (typeof process === 'undefined' || !process.env) return;
  const raizProjeto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const diretoriosBusca = [process.cwd(), raizProjeto];
  for (const dir of diretoriosBusca) {
    for (const nomeArquivo of ['.env.local', '.env']) {
      const caminho = path.resolve(dir, nomeArquivo);
      if (fs.existsSync(caminho)) {
        const conteudo = fs.readFileSync(caminho, 'utf-8');
        for (const linha of conteudo.split(/\r?\n/)) {
          const limpa = linha.trim();
          if (!limpa || limpa.startsWith('#')) continue;
          const idx = limpa.indexOf('=');
          if (idx === -1) continue;
          const chave = limpa.slice(0, idx).trim();
          const valor = limpa.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
          if (!process.env[chave]) {
            process.env[chave] = valor;
          }
        }
      }
    }
  }
}

carregarEnvLocalNoNode();

const forcarMemoria =
  (typeof process !== 'undefined' && process.env?.STORAGE_MODE === 'memory') ||
  (typeof process !== 'undefined' && Array.isArray(process.argv) && process.argv.includes('--memory'));

const supabaseUrl =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
  (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_URL) ||
  (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_SUPABASE_URL) ||
  (typeof process !== 'undefined' && process.env?.SUPABASE_URL);

const supabaseAnonKey =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) ||
  (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_ANON_KEY) ||
  (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
  (typeof process !== 'undefined' && process.env?.SUPABASE_ANON_KEY);

const temCredenciaisReais =
  Boolean(supabaseUrl && supabaseAnonKey) &&
  !String(supabaseUrl).includes('seu-projeto.supabase.co') &&
  !String(supabaseAnonKey).includes('sua-chave-anon');

export const isSupabaseConfigured = !forcarMemoria && temCredenciaisReais;

export const supabase = isSupabaseConfigured ? createClient(supabaseUrl, supabaseAnonKey) : null;
