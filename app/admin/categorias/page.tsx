'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { getIconComponent } from '@/lib/icons';
import { createCategoria, updateCategoria, toggleCategoriaAtivo, deleteCategoria } from '@/lib/actions';
import {
  Tags,
  Plus,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Search,
  Trash2,
} from 'lucide-react';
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
  const [toastError, setToastError] = useState(false);
  const [iconSearch, setIconSearch] = useState('');

  // Form
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [icone, setIcone] = useState('tags');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [gabineteId, setGabineteId] = useState<string | null>(null);

  // Confirm delete
  const [confirmDelete, setConfirmDelete] = useState<CategoriaDemanda | null>(null);
  const [deleting, setDeleting] = useState(false);

  const supabase = useSupabase();

  const showToastMsg = (msg: string, isError = false) => {
    setToast(msg);
    setToastError(isError);
    setTimeout(() => setToast(''), isError ? 5000 : 3000);
  };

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

      const gid = userData?.gabinete_id ?? null;
      setGabineteId(gid);

      let query = supabase
        .from('categorias_demanda')
        .select('*')
        .order('is_padrao', { ascending: false })
        .order('nome');

      if (gid) {
        query = query.or(`is_padrao.eq.true,gabinete_id.eq.${gid}`);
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

  // ── Abrir modal (criar ou editar) ────────────────────────────────
  const openModal = (cat?: CategoriaDemanda) => {
    if (cat) {
      // Editar categoria existente
      setEditingId(cat.id);
      setNome(cat.nome);
      setDescricao(cat.descricao || '');
      setIcone(cat.icone || 'tags');
    } else {
      // Nova categoria
      setEditingId(null);
      setNome('');
      setDescricao('');
      setIcone('tags');
    }
    setIconSearch('');
    setShowModal(true);
  };

  // ── Salvar (criar ou atualizar) ──────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      showToastMsg('O nome da categoria é obrigatório.', true);
      return;
    }
    setSaving(true);

    try {
      if (editingId) {
        const result = await updateCategoria({
          id: editingId,
          nome: nome.trim(),
          descricao: descricao.trim() || null,
          icone,
        });
        if (result.success) {
          showToastMsg('Categoria atualizada!');
          setShowModal(false);
          loadCategorias();
        } else {
          showToastMsg(result.error || 'Erro ao atualizar categoria.', true);
        }
      } else {
        if (!gabineteId) {
          showToastMsg('Gabinete não encontrado.', true);
          setSaving(false);
          return;
        }
        const result = await createCategoria({
          nome: nome.trim(),
          descricao: descricao.trim() || null,
          icone,
          gabineteId,
        });
        if (result.success) {
          showToastMsg('Categoria criada!');
          setShowModal(false);
          loadCategorias();
        } else {
          showToastMsg(result.error || 'Erro ao criar categoria.', true);
        }
      }
    } catch (err) {
      showToastMsg(`Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`, true);
    } finally {
      setSaving(false);
    }
  };

  // ── Toggle ativo ─────────────────────────────────────────────────
  const toggleAtivo = async (cat: CategoriaDemanda) => {
    const result = await toggleCategoriaAtivo(cat.id, !cat.ativo);
    if (result.success) {
      showToastMsg(`${cat.nome} ${!cat.ativo ? 'ativada' : 'desativada'}.`);
      loadCategorias();
    } else {
      showToastMsg(result.error || 'Erro ao alterar status.', true);
    }
  };

  // ── Excluir categoria ─────────────────────────────────────────────
  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    const result = await deleteCategoria(confirmDelete.id);
    if (result.success) {
      showToastMsg(`"${confirmDelete.nome}" excluída.`);
      setConfirmDelete(null);
      loadCategorias();
    } else {
      showToastMsg(result.error || 'Erro ao excluir categoria.', true);
      setConfirmDelete(null);
    }
    setDeleting(false);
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

      {/* Grid */}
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
                    {/* Ícone */}
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: cat.ativo ? '#DBEAFE' : '#F3F4F6' }}
                    >
                      {IconComp ? (
                        <IconComp className="w-5 h-5" style={{ color: cat.ativo ? '#1D4ED8' : '#9CA3AF' }} />
                      ) : (
                        <Tags className="w-5 h-5" style={{ color: cat.ativo ? '#1D4ED8' : '#9CA3AF' }} />
                      )}
                    </div>

                    {/* Texto */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-sm truncate" style={{ color: '#0F172A' }}>
                          {cat.nome}
                        </h3>
                      </div>
                      {cat.descricao && (
                        <p className="text-xs mt-0.5 truncate" style={{ color: '#94A3B8' }}>
                          {cat.descricao}
                        </p>
                      )}
                    </div>

                    {/* Ações */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {/* Editar */}
                      <button
                        onClick={() => openModal(cat)}
                        className="dp-btn dp-btn-ghost dp-btn-sm text-xs"
                        title="Editar"
                      >
                        Editar
                      </button>

                      {/* Excluir — disponível para TODAS as categorias */}
                      <button
                        onClick={() => setConfirmDelete(cat)}
                        className="dp-btn dp-btn-ghost dp-btn-icon p-1"
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4" style={{ color: '#EF4444' }} />
                      </button>

                      {/* Ativar / Desativar */}
                      <button
                        onClick={() => toggleAtivo(cat)}
                        className="dp-btn dp-btn-ghost dp-btn-icon p-1"
                        title={cat.ativo ? 'Desativar' : 'Ativar'}
                      >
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

      {/* ── Modal Criar / Editar ── */}
      {showModal && (
        <>
          <div className="dp-overlay" onClick={() => !saving && setShowModal(false)} />
          <div className="dp-modal" style={{ maxWidth: '480px' }}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
                {editingId ? 'Editar Categoria' : 'Nova Categoria'}
              </h3>
              {!saving && (
                <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-gray-100">
                  <X className="w-5 h-5" style={{ color: '#64748B' }} />
                </button>
              )}
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="cat-nome" className="dp-label dp-label-required">Nome</label>
                <input
                  id="cat-nome"
                  type="text"
                  placeholder="Nome da categoria"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="dp-input"
                  required
                  disabled={saving}
                />
              </div>

              <div>
                <label htmlFor="cat-desc" className="dp-label">Descrição</label>
                <input
                  id="cat-desc"
                  type="text"
                  placeholder="Breve descrição (opcional)"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="dp-input"
                  disabled={saving}
                />
              </div>

              {/* Seletor de ícone */}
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
                    disabled={saving}
                  />
                </div>
                <div
                  className="grid grid-cols-8 gap-1 max-h-40 overflow-y-auto p-2 rounded-lg"
                  style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}
                >
                  {filteredIcons.map((iconName) => {
                    const IC = getIconComponent(iconName);
                    const isSelected = icone === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setIcone(iconName)}
                        disabled={saving}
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
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="dp-btn dp-btn-outline flex-1"
                  disabled={saving}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="dp-btn dp-btn-primary flex-1"
                  disabled={saving}
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {editingId ? 'Salvar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* ── Modal Confirmar Exclusão ── */}
      {confirmDelete && (
        <>
          <div className="dp-overlay" onClick={() => !deleting && setConfirmDelete(null)} />
          <div className="dp-modal" style={{ maxWidth: '400px' }}>
            <div className="text-center py-2">
              <div
                className="inline-flex items-center justify-center w-14 h-14 rounded-full mb-4"
                style={{ background: '#FEE2E2' }}
              >
                <Trash2 className="w-7 h-7" style={{ color: '#DC2626' }} />
              </div>
              <h3 className="text-lg font-semibold mb-2" style={{ color: '#0F172A' }}>
                Excluir categoria?
              </h3>
              <p className="text-sm mb-1" style={{ color: '#64748B' }}>
                Você está prestes a excluir permanentemente:
              </p>
              <p className="text-sm font-semibold mb-4" style={{ color: '#0F172A' }}>
                &quot;{confirmDelete.nome}&quot;
              </p>
              <p className="text-xs mb-6 p-3 rounded-lg" style={{ background: '#FEF2F2', color: '#991B1B' }}>
                ⚠️ Esta ação é irreversível. Demandas existentes que usam esta categoria podem ser afetadas.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setConfirmDelete(null)}
                  className="dp-btn dp-btn-outline flex-1"
                  disabled={deleting}
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDelete}
                  className="dp-btn flex-1"
                  style={{ background: '#DC2626', color: 'white' }}
                  disabled={deleting}
                >
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  Excluir
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Toast */}
      {toast && (
        <div className="dp-toast">
          {toastError ? (
            <AlertCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#DC2626' }} />
          ) : (
            <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          )}
          <span className="text-sm font-medium">{toast}</span>
        </div>
      )}
    </div>
  );
}
