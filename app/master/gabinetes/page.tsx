'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { formatCPF } from '@/lib/formatters';
import { createGabinete } from '@/lib/actions';
import {
  Building2,
  Plus,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  UserPlus,
} from 'lucide-react';
import type { Camara } from '@/lib/types';



interface GabineteRow {
  id: string;
  nome_vereador: string;
  partido: string;
  numero_partido: string;
  email_gabinete: string;
  ativo: boolean;
  created_at: string;
  camara: { nome: string; cidade: string } | null;
}

export default function GabinetesPage() {
  const [gabinetes, setGabinetes] = useState<GabineteRow[]>([]);
  const [camaras, setCamaras] = useState<Camara[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [createdPassword, setCreatedPassword] = useState('');

  // Form state
  const [nomeVereador, setNomeVereador] = useState('');
  const [partido, setPartido] = useState('');
  const [numeroPartido, setNumeroPartido] = useState('');
  const [emailGabinete, setEmailGabinete] = useState('');
  const [camaraId, setCamaraId] = useState('');
  const [adminNome, setAdminNome] = useState('');
  const [adminCpf, setAdminCpf] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  const supabase = useSupabase();

  const loadGabinetes = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('gabinetes')
      .select('id, nome_vereador, partido, numero_partido, email_gabinete, ativo, created_at, camara:camaras(nome, cidade)')
      .order('created_at', { ascending: false });
    setGabinetes((data as unknown as GabineteRow[]) || []);
    setLoading(false);
  }, [supabase]);

  const loadCamaras = useCallback(async () => {
    const { data } = await supabase
      .from('camaras')
      .select('*')
      .eq('ativo', true)
      .order('nome');
    setCamaras(data || []);
  }, [supabase]);

  useEffect(() => {
    loadGabinetes();
    loadCamaras();
  }, [loadGabinetes, loadCamaras]);

  const generatePassword = () => {
    return Math.floor(1000 + Math.random() * 9000).toString();
  };

  // Toast helper
  const showToast = (message: string, isError = false) => {
    setToast(isError ? `❌ ${message}` : message);
    setTimeout(() => setToast(''), isError ? 5000 : 3000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const cpfDigits = adminCpf.replace(/\D/g, '');
    if (cpfDigits.length !== 11) {
      showToast('CPF do admin inválido.', true);
      setSaving(false);
      return;
    }

    try {
      // Use server action (won't log out the master)
      const result = await createGabinete({
        nomeVereador,
        partido,
        numeroPartido,
        emailGabinete,
        camaraId,
        adminNome,
        adminCpfDigits: cpfDigits,
        adminEmail: adminEmail.trim(),
      });

      if (!result.success) {
        showToast(result.error || 'Erro ao criar gabinete', true);
        setSaving(false);
        return;
      }

      setCreatedPassword(result.adminPassword || '');
      showToast('Gabinete e Admin Principal criados com sucesso!');
      loadGabinetes();
    } catch {
      showToast('Erro de conexão.', true);
    } finally {
      setSaving(false);
    }
  };

  const toggleAtivo = async (gabinete: GabineteRow) => {
    await supabase
      .from('gabinetes')
      .update({ ativo: !gabinete.ativo })
      .eq('id', gabinete.id);
    loadGabinetes();
    setToast(`Gabinete ${!gabinete.ativo ? 'ativado' : 'desativado'}.`);
    setTimeout(() => setToast(''), 3000);
  };

  const resetForm = () => {
    setNomeVereador('');
    setPartido('');
    setNumeroPartido('');
    setEmailGabinete('');
    setCamaraId('');
    setAdminNome('');
    setAdminCpf('');
    setAdminEmail('');
    setCreatedPassword('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
            Gabinetes
          </h1>
          <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
            Gerencie os gabinetes parlamentares
          </p>
        </div>
        <button onClick={() => { resetForm(); setShowModal(true); }}
          className="dp-btn dp-btn-primary">
          <Plus className="w-4 h-4" /> Novo Gabinete
        </button>
      </div>

      {/* Table */}
      <div className="dp-card overflow-hidden animate-fade-in-up">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : gabinetes.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              Nenhum gabinete cadastrado.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Vereador</th>
                  <th>Partido</th>
                  <th>Câmara</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {gabinetes.map((g) => (
                  <tr key={g.id}>
                    <td className="font-medium">{g.nome_vereador}</td>
                    <td style={{ color: '#64748B' }}>
                      {g.partido} {g.numero_partido ? `(${g.numero_partido})` : ''}
                    </td>
                    <td style={{ color: '#64748B' }}>
                      {g.camara ? `${g.camara.cidade}` : '—'}
                    </td>
                    <td>
                      <span className={`dp-badge ${g.ativo ? 'dp-badge-concluido' : 'dp-badge-arquivado'}`}>
                        {g.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <button
                        onClick={() => toggleAtivo(g)}
                        className="dp-btn dp-btn-ghost dp-btn-sm"
                      >
                        {g.ativo ? (
                          <ToggleRight className="w-5 h-5" style={{ color: '#10B981' }} />
                        ) : (
                          <ToggleLeft className="w-5 h-5" style={{ color: '#9CA3AF' }} />
                        )}
                      </button>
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
          <div className="dp-overlay" onClick={() => { setShowModal(false); resetForm(); }} />
          <div className="dp-modal" style={{ maxWidth: '560px' }}>
            {createdPassword ? (
              /* Success state */
              <div className="text-center py-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-4"
                  style={{ background: '#D1FAE5' }}>
                  <CheckCircle className="w-8 h-8" style={{ color: '#047857' }} />
                </div>
                <h3 className="text-xl font-bold mb-2" style={{ color: '#0F172A' }}>
                  Gabinete criado!
                </h3>
                <p className="text-sm mb-4" style={{ color: '#64748B' }}>
                  Anote a senha temporária do Admin Principal:
                </p>
                <div className="p-4 rounded-xl mb-4"
                  style={{ background: '#FEF3C7', border: '2px dashed #F59E0B' }}>
                  <p className="text-sm" style={{ color: '#92400E' }}>Senha temporária</p>
                  <p className="text-3xl font-mono font-bold" style={{ color: '#92400E', letterSpacing: '0.3em' }}>
                    {createdPassword}
                  </p>
                </div>
                <p className="text-xs mb-6" style={{ color: '#94A3B8' }}>
                  Esta senha só será exibida uma vez. Anote e repasse ao Admin Principal.
                </p>
                <button
                  onClick={() => { setShowModal(false); resetForm(); }}
                  className="dp-btn dp-btn-primary w-full"
                >
                  Fechar
                </button>
              </div>
            ) : (
              /* Form */
              <>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
                    Novo Gabinete
                  </h3>
                  <button onClick={() => { setShowModal(false); resetForm(); }}
                    className="p-1 rounded hover:bg-gray-100">
                    <X className="w-5 h-5" style={{ color: '#64748B' }} />
                  </button>
                </div>

                <form onSubmit={handleSave} className="space-y-4">
                  {/* Gabinete info */}
                  <div className="p-3 rounded-lg mb-2" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-3"
                      style={{ color: '#64748B' }}>
                      <Building2 className="w-3.5 h-3.5 inline mr-1" /> Dados do Gabinete
                    </p>

                    <div className="space-y-3">
                      <div>
                        <label htmlFor="gab-camara" className="dp-label dp-label-required">Câmara</label>
                        <select id="gab-camara" value={camaraId}
                          onChange={(e) => setCamaraId(e.target.value)}
                          className="dp-input dp-select" required>
                          <option value="">Selecione a câmara</option>
                          {camaras.map(c => (
                            <option key={c.id} value={c.id}>{c.nome} — {c.cidade}/{c.estado}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="gab-nome" className="dp-label dp-label-required">Nome do Vereador</label>
                        <input id="gab-nome" type="text" placeholder="Ex: Neném da Farmácia"
                          value={nomeVereador} onChange={(e) => setNomeVereador(e.target.value)}
                          className="dp-input" required />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="gab-partido" className="dp-label">Partido</label>
                          <input id="gab-partido" type="text" placeholder="Ex: PSD"
                            value={partido} onChange={(e) => setPartido(e.target.value)}
                            className="dp-input" />
                        </div>
                        <div>
                          <label htmlFor="gab-numero" className="dp-label">Número</label>
                          <input id="gab-numero" type="text" placeholder="Ex: 55"
                            value={numeroPartido} onChange={(e) => setNumeroPartido(e.target.value)}
                            className="dp-input" />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="gab-email" className="dp-label">E-mail do Gabinete</label>
                        <input id="gab-email" type="email"
                          placeholder="email@gabinete.com.br"
                          value={emailGabinete}
                          onChange={(e) => setEmailGabinete(e.target.value)}
                          className="dp-input" />
                      </div>
                    </div>
                  </div>

                  {/* Admin Principal */}
                  <div className="p-3 rounded-lg" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-3"
                      style={{ color: '#64748B' }}>
                      <UserPlus className="w-3.5 h-3.5 inline mr-1" /> Admin Principal
                    </p>

                    <div className="space-y-3">
                      <div>
                        <label htmlFor="admin-nome" className="dp-label dp-label-required">Nome</label>
                        <input id="admin-nome" type="text" placeholder="Nome do administrador"
                          value={adminNome} onChange={(e) => setAdminNome(e.target.value)}
                          className="dp-input" required />
                      </div>
                      <div>
                        <label htmlFor="admin-cpf" className="dp-label dp-label-required">CPF</label>
                        <input id="admin-cpf" type="text" inputMode="numeric"
                          placeholder="000.000.000-00"
                          value={adminCpf}
                          onChange={(e) => setAdminCpf(formatCPF(e.target.value))}
                          className="dp-input" required />
                      </div>
                      <div>
                        <label htmlFor="admin-email" className="dp-label dp-label-required">E-mail</label>
                        <input id="admin-email" type="email"
                          placeholder="email-admin@dominio.com"
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          className="dp-input" required />
                      </div>
                      <p className="text-xs" style={{ color: '#94A3B8' }}>
                        Uma senha temporária de 4 dígitos será gerada automaticamente.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => { setShowModal(false); resetForm(); }}
                      className="dp-btn dp-btn-outline flex-1">
                      Cancelar
                    </button>
                    <button type="submit" className="dp-btn dp-btn-primary flex-1" disabled={saving}>
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Criar Gabinete
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </>
      )}

      {/* Toast */}
      {toast && !createdPassword && (
        <div className="dp-toast">
          {toast.startsWith('❌') ? (
            <AlertCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#DC2626' }} />
          ) : (
            <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          )}
          <span className="text-sm font-medium">{toast.replace('❌ ', '')}</span>
        </div>
      )}
    </div>
  );
}
