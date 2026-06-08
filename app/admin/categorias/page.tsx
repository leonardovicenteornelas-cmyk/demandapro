'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { getIconComponent } from '@/lib/icons';
import {
  Tags,
  Plus,
  X,
  Loader2,
  CheckCircle,
  ToggleLeft,
  ToggleRight,
  Shield,
  Search,
} from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import type { CategoriaDemanda } from '@/lib/types';

// Icons available for selection
const ICON_OPTIONS = [
  'construction', 'tree-pine', 'lamp', 'trash-2', 'droplets',
  'alert-triangle', 'triangle-alert', 'trees', 'heart-pulse',
  'graduation-cap', 'shield', 'bus', 'leaf', 'users', 'home',
  'wrench', 'zap', 'phone', 'map-pin', 'building-2', 'car',
  'flame', 'wifi', 'book', 'briefcase', 'camera', 'clock',
  'flag', 'globe', 'hammer', 'key', 'megaphone', 'music',
  'package', 'scissors', 'star', 'sun', 'umbrella', 'video',
];



export default function CategoriasPage() {
  const [categorias, setCategorias] = useState<CategoriaDemanda[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [iconSearch, setIconSearch] = useState('');

  // Form
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [icone, setIcone] = useState('circle');
  const [editingId, setEditingId] = useState<string | null>(null);

  const supabase = useSupabase();

  const loadCategorias = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id')
        .eq('id', user.id)
        .single();

      // Load both default and gabinete-specific categories
      let query = supabase
        .from('categorias_demanda')
        .select('*')
        .order('is_padrao', { ascending: false })
        .order('nome');

      if (userData?.gabinete_id) {
        query = query.or(`is_padrao.eq.true,gabinete_id.eq.${userData.gabinete_id}`);
      } else {
        query = query.eq('is_padrao', true);
      }

      const { data } = await query;
      setCategorias(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadCategorias();
  }, [loadCategorias]);

  const openModal = (cat?: CategoriaDemanda) => {
    if (cat && !cat.is_padrao) {
      setEditingId(cat.id);
      setNome(cat.nome);
      setDescricao(cat.descricao || '');
      setIcone(cat.icone);
    } else {
      setEditingId(null);
      setNome('');
      setDescricao('');
      setIcone('circle');
    }
    setIconSearch('');
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) throw new Error('Gabinete não encontrado');

      if (editingId) {
        await supabase
          .from('categorias_demanda')
          .update({ nome, descricao: descricao || null, icone })
          .eq('id', editingId);
        setToast('Categoria atualizada!');
      } else {
        await supabase.from('categorias_demanda').insert({
          nome,
          descricao: descricao || null,
          icone,
          is_padrao: false,
          gabinete_id: userData.gabinete_id,
        });
        setToast('Categoria criada!');
      }

      setShowModal(false);
      loadCategorias();
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(`Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`);
    } finally {
      setSaving(false);
    }
  };

  const toggleAtivo = async (cat: CategoriaDemanda) => {
    await supabase
      .from('categorias_demanda')
      .update({ ativo: !cat.ativo })
      .eq('id', cat.id);
    loadCategorias();
    setToast(`${cat.nome} ${!cat.ativo ? 'ativada' : 'desativada'}.`);
    setTimeout(() => setToast(''), 3000);
  };

  const filteredIcons = ICON_OPTIONS.filter(
    (icon) => !iconSearch || icon.includes(iconSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
            Categorias de Demanda
          </h1>
          <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
            Gerencie as categorias usadas para classificar demandas
          </p>
        </div>
        <button onClick={() => openModal()} className="dp-btn dp-btn-primary">
          <Plus className="w-4 h-4" /> Nova Categoria
        </button>
      </div>

      {/* Grid of categories */}
      <div className="animate-fade-in-up">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categorias.map((cat, index) => {
              const IconComp = getIconComponent(cat.icone);
              return (
                <div
                  key={cat.id}
                  className={`dp-card p-4 animate-fade-in-up ${!cat.ativo ? 'opacity-50' : ''}`}
                  style={{ animationDelay: `${index * 0.03}s` }}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{
                        background: cat.ativo ? '#DBEAFE' : '#F3F4F6',
                      }}
                    >
                      {IconComp ? (
                        <IconComp className="w-5 h-5" style={{ color: cat.ativo ? '#1D4ED8' : '#9CA3AF' }} />
                      ) : (
                        <Tags className="w-5 h-5" style={{ color: '#9CA3AF' }} />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-sm truncate" style={{ color: '#0F172A' }}>
                          {cat.nome}
                        </h3>
                        {cat.is_padrao && (
                          <span className="flex-shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded"
                            style={{ background: '#EDE9FE', color: '#7C3AED' }}>
                            <Shield className="w-2.5 h-2.5" /> PADRÃO
                          </span>
                        )}
                      </div>
                      {cat.descricao && (
                        <p className="text-xs mt-0.5 truncate" style={{ color: '#94A3B8' }}>
                          {cat.descricao}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      {!cat.is_padrao && (
                        <button onClick={() => openModal(cat)}
                          className="dp-btn dp-btn-ghost dp-btn-sm text-xs">
                          Editar
                        </button>
                      )}
                      <button onClick={() => toggleAtivo(cat)}
                        className="dp-btn dp-btn-ghost dp-btn-icon p-1"
                        title={cat.ativo ? 'Desativar' : 'Ativar'}>
                        {cat.ativo ? (
                          <ToggleRight className="w-5 h-5" style={{ color: '#10B981' }} />
                        ) : (
                          <ToggleLeft className="w-5 h-5" style={{ color: '#9CA3AF' }} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <>
          <div className="dp-overlay" onClick={() => setShowModal(false)} />
          <div className="dp-modal" style={{ maxWidth: '480px' }}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
                {editingId ? 'Editar Categoria' : 'Nova Categoria'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-gray-100">
                <X className="w-5 h-5" style={{ color: '#64748B' }} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="cat-nome" className="dp-label dp-label-required">Nome</label>
                <input id="cat-nome" type="text" placeholder="Nome da categoria"
                  value={nome} onChange={(e) => setNome(e.target.value)}
                  className="dp-input" required />
              </div>

              <div>
                <label htmlFor="cat-desc" className="dp-label">Descrição</label>
                <input id="cat-desc" type="text" placeholder="Breve descrição (opcional)"
                  value={descricao} onChange={(e) => setDescricao(e.target.value)}
                  className="dp-input" />
              </div>

              {/* Icon selector */}
              <div>
                <label className="dp-label">Ícone</label>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#94A3B8' }} />
                  <input
                    type="text"
                    placeholder="Buscar ícone..."
                    value={iconSearch}
                    onChange={(e) => setIconSearch(e.target.value)}
                    className="dp-input pl-10 text-sm"
                  />
                </div>
                <div className="grid grid-cols-8 gap-1 max-h-40 overflow-y-auto p-2 rounded-lg"
                  style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  {filteredIcons.map((iconName) => {
                    const IC = getIconComponent(iconName);
                    const isSelected = icone === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setIcone(iconName)}
                        className="w-9 h-9 rounded-lg flex items-center justify-center transition-all"
                        style={{
                          background: isSelected ? '#1A3C6B' : 'transparent',
                          color: isSelected ? 'white' : '#64748B',
                        }}
                        title={iconName}
                      >
                        {IC ? <IC className="w-4 h-4" /> : <Tags className="w-4 h-4" />}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                  Selecionado: <span className="font-mono">{icone}</span>
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)}
                  className="dp-btn dp-btn-outline flex-1">
                  Cancelar
                </button>
                <button type="submit" className="dp-btn dp-btn-primary flex-1" disabled={saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {editingId ? 'Salvar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* Toast */}
      {toast && (
        <div className="dp-toast">
          <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          <span className="text-sm font-medium">{toast}</span>
        </div>
      )}
    </div>
  );
}
