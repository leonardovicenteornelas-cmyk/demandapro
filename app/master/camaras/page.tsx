'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  Landmark,
  Plus,
  X,
  Loader2,
  CheckCircle,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import type { Camara } from '@/lib/types';

export default function CamarasPage() {
  const [camaras, setCamaras] = useState<Camara[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  // Form state
  const [nome, setNome] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const supabase = useSupabase();

  const loadCamaras = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('camaras')
      .select('*')
      .order('created_at', { ascending: false });
    setCamaras(data || []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadCamaras();
  }, [loadCamaras]);

  const openModal = (camara?: Camara) => {
    if (camara) {
      setEditingId(camara.id);
      setNome(camara.nome);
      setCidade(camara.cidade);
      setEstado(camara.estado);
    } else {
      setEditingId(null);
      setNome('');
      setCidade('');
      setEstado('');
    }
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    if (editingId) {
      await supabase
        .from('camaras')
        .update({ nome, cidade, estado })
        .eq('id', editingId);
      setToast('Câmara atualizada com sucesso!');
    } else {
      await supabase.from('camaras').insert({ nome, cidade, estado });
      setToast('Câmara criada com sucesso!');
    }

    setSaving(false);
    setShowModal(false);
    loadCamaras();
    setTimeout(() => setToast(''), 3000);
  };

  const toggleAtivo = async (camara: Camara) => {
    await supabase
      .from('camaras')
      .update({ ativo: !camara.ativo })
      .eq('id', camara.id);
    loadCamaras();
    setToast(`Câmara ${!camara.ativo ? 'ativada' : 'desativada'}.`);
    setTimeout(() => setToast(''), 3000);
  };

  const estados = [
    'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG',
    'PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
            Câmaras Municipais
          </h1>
          <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
            Gerencie as câmaras cadastradas no sistema
          </p>
        </div>
        <button onClick={() => openModal()} className="dp-btn dp-btn-primary">
          <Plus className="w-4 h-4" /> Nova Câmara
        </button>
      </div>

      {/* Table */}
      <div className="dp-card overflow-hidden animate-fade-in-up">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : camaras.length === 0 ? (
          <div className="p-12 text-center">
            <Landmark className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              Nenhuma câmara cadastrada.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Cidade</th>
                  <th>Estado</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {camaras.map((camara) => (
                  <tr key={camara.id}>
                    <td className="font-medium">{camara.nome}</td>
                    <td style={{ color: '#64748B' }}>{camara.cidade}</td>
                    <td style={{ color: '#64748B' }}>{camara.estado}</td>
                    <td>
                      <span className={`dp-badge ${camara.ativo ? 'dp-badge-concluido' : 'dp-badge-arquivado'}`}>
                        {camara.ativo ? 'Ativa' : 'Inativa'}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openModal(camara)}
                          className="dp-btn dp-btn-ghost dp-btn-sm"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => toggleAtivo(camara)}
                          className="dp-btn dp-btn-ghost dp-btn-sm"
                          title={camara.ativo ? 'Desativar' : 'Ativar'}
                        >
                          {camara.ativo ? (
                            <ToggleRight className="w-5 h-5" style={{ color: '#10B981' }} />
                          ) : (
                            <ToggleLeft className="w-5 h-5" style={{ color: '#9CA3AF' }} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <>
          <div className="dp-overlay" onClick={() => setShowModal(false)} />
          <div className="dp-modal">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
                {editingId ? 'Editar Câmara' : 'Nova Câmara'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-gray-100">
                <X className="w-5 h-5" style={{ color: '#64748B' }} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="modal-nome" className="dp-label dp-label-required">Nome da Câmara</label>
                <input
                  id="modal-nome"
                  type="text"
                  placeholder="Ex: Câmara Municipal de Belo Horizonte"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="dp-input"
                  required
                />
              </div>

              <div>
                <label htmlFor="modal-cidade" className="dp-label dp-label-required">Cidade</label>
                <input
                  id="modal-cidade"
                  type="text"
                  placeholder="Ex: Belo Horizonte"
                  value={cidade}
                  onChange={(e) => setCidade(e.target.value)}
                  className="dp-input"
                  required
                />
              </div>

              <div>
                <label htmlFor="modal-estado" className="dp-label dp-label-required">Estado</label>
                <select
                  id="modal-estado"
                  value={estado}
                  onChange={(e) => setEstado(e.target.value)}
                  className="dp-input dp-select"
                  required
                >
                  <option value="">Selecione</option>
                  {estados.map(uf => (
                    <option key={uf} value={uf}>{uf}</option>
                  ))}
                </select>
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
