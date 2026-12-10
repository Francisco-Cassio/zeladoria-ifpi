import { supabase, isSupabaseConfigured } from '../services/supabaseClient.js';
import { chamadosMemoryRepository } from './chamados.memory.repository.js';

const TABELA = 'chamados_manutencao';

const chamadosSupabaseRepository = {
  async create(dados) {
    const { data, error } = await supabase
      .from(TABELA)
      .insert([dados])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async findAll(filtros = {}) {
    let query = supabase
      .from(TABELA)
      .select('*')
      .order('created_at', { ascending: false });

    if (filtros.categoria) query = query.eq('categoria', filtros.categoria);
    if (filtros.status) query = query.eq('status', filtros.status);
    if (filtros.criticidade) query = query.eq('criticidade', filtros.criticidade);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async findById(id) {
    const { data, error } = await supabase
      .from(TABELA)
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async update(id, dados) {
    const { data, error } = await supabase
      .from(TABELA)
      .update(dados)
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { data, error } = await supabase
      .from(TABELA)
      .delete()
      .eq('id', id)
      .select();
    if (error) throw error;
    return Array.isArray(data) && data.length > 0;
  }
};

let overrideMode = null;

export function setStorageMode(mode) {
  if (mode !== 'memory' && mode !== 'supabase' && mode !== null) {
    throw new Error(`Modo de armazenamento invalido: ${mode}`);
  }
  overrideMode = mode;
}

export function getStorageMode() {
  if (overrideMode) return overrideMode;
  if (process.env.STORAGE_MODE === 'memory') return 'memory';
  return isSupabaseConfigured ? 'supabase' : 'memory';
}

function activeRepo() {
  return getStorageMode() === 'supabase' && supabase
    ? chamadosSupabaseRepository
    : chamadosMemoryRepository;
}

export const chamadosRepository = {
  create: (dados) => activeRepo().create(dados),
  findAll: (filtros) => activeRepo().findAll(filtros),
  findById: (id) => activeRepo().findById(id),
  update: (id, dados) => activeRepo().update(id, dados),
  remove: (id) => activeRepo().remove(id)
};
