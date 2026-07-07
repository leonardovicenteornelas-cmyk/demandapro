'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { saveParametrosOficio } from '@/lib/actions';
import type { OrgaoPrefeitura } from '@/lib/types';
import {
  FileText,
  Mail,
  Plus,
  Trash2,
  Save,
  Loader2,
  CheckCircle,
  Building2,
  UserCheck,
  Info,
  Eye,
} from 'lucide-react';

const DEFAULT_TEMPLATE = `Ao Ilmo. Sr.(a) Secretário(a) da {{orgao}},

O Gabinete do {{cargo}} {{nome_vereador}} ({{partido}}), da Câmara Municipal de {{cidade}}, vem por meio deste solicitar providências quanto à seguinte demanda:

Categoria: {{categoria}}
Solicitante: {{nome_cidadao}}
Endereço: {{endereco}}
Telefone: {{telefone}}

Descrição da solicitação:
{{descricao}}

Providências já tomadas:
{{providencias}}

Atenciosamente,
Gabinete do {{cargo}} {{nome_vereador}}
Câmara Municipal de {{cidade}}

Demanda nº {{numero_demanda}} — {{data}}`;

const PLACEHOLDERS = [
  { tag: '{{orgao}}', desc: 'Órgão destinatário (ex: SUDECAP)' },
  { tag: '{{nome_cidadao}}', desc: 'Nome do cidadão' },
  { tag: '{{endereco}}', desc: 'Endereço completo' },
  { tag: '{{telefone}}', desc: 'Telefone do cidadão' },
  { tag: '{{categoria}}', desc: 'Categoria da demanda' },
  { tag: '{{descricao}}', desc: 'Descrição da solicitação' },
  { tag: '{{providencias}}', desc: 'Providências tomadas' },
  { tag: '{{nome_vereador}}', desc: 'Nome do vereador' },
  { tag: '{{partido}}', desc: 'Partido + número' },
  { tag: '{{cargo}}', desc: 'Cargo (Vereador/Vereadora)' },
  { tag: '{{numero_demanda}}', desc: 'Nº sequencial' },
  { tag: '{{data}}', desc: 'Data formatada' },
  { tag: '{{cidade}}', desc: 'Cidade da câmara' },
];

interface ParametrosOficioSectionProps {
  gabineteId: string;
}

export default function ParametrosOficioSection({ gabineteId }: ParametrosOficioSectionProps) {
  const supabase = useSupabase();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  // Form fields
  const [emailMinuta, setEmailMinuta] = useState('');
  const [emailsCopia, setEmailsCopia] = useState<string[]>([]);
  const [newEmailCopia, setNewEmailCopia] = useState('');
  const [nomeVereadorOficio, setNomeVereadorOficio] = useState('');
  const [cargoOficio, setCargoOficio] = useState('Vereador');
  const [orgaos, setOrgaos] = useState<OrgaoPrefeitura[]>([]);
  const [newOrgaoNome, setNewOrgaoNome] = useState('');
  const [newOrgaoSigla, setNewOrgaoSigla] = useState('');
  const [newOrgaoSetor, setNewOrgaoSetor] = useState('');
  const [templateMinuta, setTemplateMinuta] = useState(DEFAULT_TEMPLATE);

  const loadParametros = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('parametros_oficio')
        .select('*')
        .eq('gabinete_id', gabineteId)
        .single();

      if (data) {
        setEmailMinuta(data.email_minuta || '');
        setEmailsCopia(data.emails_copia || []);
        setNomeVereadorOficio(data.nome_vereador_oficio || '');
        setCargoOficio(data.cargo_oficio || 'Vereador');
        setOrgaos(data.orgaos_prefeitura || []);
        setTemplateMinuta(data.template_minuta || DEFAULT_TEMPLATE);
      }
    } catch {
      // No params yet — that's fine, use defaults
    } finally {
      setLoading(false);
    }
  }, [supabase, gabineteId]);

  useEffect(() => {
    if (gabineteId) loadParametros();
  }, [gabineteId, loadParametros]);

  const addEmailCopia = () => {
    const email = newEmailCopia.trim();
    if (email && !emailsCopia.includes(email)) {
      setEmailsCopia([...emailsCopia, email]);
      setNewEmailCopia('');
    }
  };

  const removeEmailCopia = (email: string) => {
    setEmailsCopia(emailsCopia.filter((e) => e !== email));
  };

  const addOrgao = () => {
    const nome = newOrgaoNome.trim();
    const sigla = newOrgaoSigla.trim();
    if (nome && sigla) {
      setOrgaos([...orgaos, { nome, sigla, setor: newOrgaoSetor.trim() || undefined }]);
      setNewOrgaoNome('');
      setNewOrgaoSigla('');
      setNewOrgaoSetor('');
    }
  };

  const removeOrgao = (index: number) => {
    setOrgaos(orgaos.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const result = await saveParametrosOficio({
        gabineteId,
        emailMinuta: emailMinuta.trim() || null,
        emailsCopia: emailsCopia.filter(Boolean),
        nomeVereadorOficio: nomeVereadorOficio.trim() || null,
        cargoOficio,
        orgaosPrefeitura: orgaos,
        templateMinuta: templateMinuta || DEFAULT_TEMPLATE,
      });

      if (!result.success) {
        throw new Error(result.error);
      }

      setToast('Parâmetros do ofício salvos com sucesso!');
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(`Erro ao salvar: ${err instanceof Error ? err.message : 'Erro desconhecido'}`);
      setTimeout(() => setToast(''), 5000);
    } finally {
      setSaving(false);
    }
  };

  // Generate preview text
  const previewText = templateMinuta
    .replace(/\{\{orgao\}\}/g, 'SUDECAP')
    .replace(/\{\{nome_cidadao\}\}/g, 'João da Silva')
    .replace(/\{\{endereco\}\}/g, 'Rua das Flores, 123, Bairro Floresta, BH/MG')
    .replace(/\{\{telefone\}\}/g, '(31) 99999-0000')
    .replace(/\{\{categoria\}\}/g, 'Tapa-buraco / Pavimentação')
    .replace(/\{\{descricao\}\}/g, 'Buraco de aproximadamente 2 metros na via, próximo à esquina com a Rua dos Lírios.')
    .replace(/\{\{providencias\}\}/g, 'Assessor verificou no local, situação confirmada.')
    .replace(/\{\{nome_vereador\}\}/g, nomeVereadorOficio || 'Nome do Vereador')
    .replace(/\{\{partido\}\}/g, 'PSD - 55')
    .replace(/\{\{cargo\}\}/g, cargoOficio)
    .replace(/\{\{numero_demanda\}\}/g, '047')
    .replace(/\{\{data\}\}/g, '07 de julho de 2026')
    .replace(/\{\{cidade\}\}/g, 'Belo Horizonte')
    .replace(/\{\{setor\}\}/g, '');

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Section Header */}
      <div className="dp-card p-6 animate-fade-in-up" style={{ borderLeft: '4px solid #2563EB' }}>
        <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: '#0F172A' }}>
          <FileText className="w-5 h-5" style={{ color: '#2563EB' }} />
          Parâmetros do Ofício
        </h2>
        <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
          Configure os dados usados para gerar automaticamente a minuta de ofício (.docx) que será enviada por e-mail 
          quando um assessor registrar uma demanda. Alterações aqui só afetam <strong>novas demandas</strong> — demandas 
          já registradas mantêm os dados originais.
        </p>
      </div>

      {/* E-mail da Minuta */}
      <div className="dp-card p-6 animate-fade-in-up">
        <h3 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
          <Mail className="w-4 h-4" style={{ color: '#64748B' }} />
          Destinatários do E-mail
        </h3>

        <div className="space-y-4">
          <div>
            <label htmlFor="param-email-minuta" className="dp-label">
              E-mail principal (quem recebe a minuta)
            </label>
            <input
              id="param-email-minuta"
              type="email"
              value={emailMinuta}
              onChange={(e) => setEmailMinuta(e.target.value)}
              className="dp-input"
              placeholder="assessora@gabinete.com.br"
            />
            <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
              Se vazio, será usado o e-mail geral do gabinete configurado acima.
            </p>
          </div>

          {/* CC emails */}
          <div>
            <label className="dp-label">E-mails em cópia (CC)</label>
            <div className="flex gap-2">
              <input
                type="email"
                value={newEmailCopia}
                onChange={(e) => setNewEmailCopia(e.target.value)}
                className="dp-input flex-1"
                placeholder="copia@gabinete.com.br"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addEmailCopia();
                  }
                }}
              />
              <button
                type="button"
                onClick={addEmailCopia}
                className="dp-btn dp-btn-secondary"
                disabled={!newEmailCopia.trim()}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {emailsCopia.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {emailsCopia.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium"
                    style={{ background: '#EFF6FF', color: '#1D4ED8' }}
                  >
                    {email}
                    <button
                      type="button"
                      onClick={() => removeEmailCopia(email)}
                      className="hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dados do Remetente */}
      <div className="dp-card p-6 animate-fade-in-up">
        <h3 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
          <UserCheck className="w-4 h-4" style={{ color: '#64748B' }} />
          Dados do Remetente no Ofício
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="param-nome-oficio" className="dp-label">
              Nome do vereador no ofício
            </label>
            <input
              id="param-nome-oficio"
              type="text"
              value={nomeVereadorOficio}
              onChange={(e) => setNomeVereadorOficio(e.target.value)}
              className="dp-input"
              placeholder="Se vazio, usa o nome geral do gabinete"
            />
          </div>
          <div>
            <label htmlFor="param-cargo" className="dp-label">Cargo</label>
            <select
              id="param-cargo"
              value={cargoOficio}
              onChange={(e) => setCargoOficio(e.target.value)}
              className="dp-input"
            >
              <option value="Vereador">Vereador</option>
              <option value="Vereadora">Vereadora</option>
            </select>
          </div>
        </div>
      </div>

      {/* Órgãos da Prefeitura */}
      <div className="dp-card p-6 animate-fade-in-up">
        <h3 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
          <Building2 className="w-4 h-4" style={{ color: '#64748B' }} />
          Órgãos da Prefeitura
        </h3>
        <p className="text-xs mb-4" style={{ color: '#94A3B8' }}>
          Lista de órgãos que aparecerão como opções no campo &ldquo;Encaminhado para&rdquo; do formulário do assessor.
        </p>

        {/* Existing órgãos */}
        {orgaos.length > 0 && (
          <div className="space-y-2 mb-4">
            {orgaos.map((orgao, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 rounded-lg"
                style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}
              >
                <div>
                  <span className="font-medium text-sm" style={{ color: '#0F172A' }}>
                    {orgao.sigla}
                  </span>
                  <span className="text-sm mx-2" style={{ color: '#94A3B8' }}>—</span>
                  <span className="text-sm" style={{ color: '#475569' }}>{orgao.nome}</span>
                  {orgao.setor && (
                    <span className="text-xs ml-2" style={{ color: '#94A3B8' }}>
                      ({orgao.setor})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeOrgao(index)}
                  className="text-red-400 hover:text-red-600 transition-colors p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add new órgão */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            type="text"
            value={newOrgaoSigla}
            onChange={(e) => setNewOrgaoSigla(e.target.value)}
            className="dp-input"
            placeholder="Sigla (ex: SUDECAP)"
          />
          <input
            type="text"
            value={newOrgaoNome}
            onChange={(e) => setNewOrgaoNome(e.target.value)}
            className="dp-input md:col-span-2"
            placeholder="Nome completo do órgão"
          />
          <button
            type="button"
            onClick={addOrgao}
            className="dp-btn dp-btn-secondary"
            disabled={!newOrgaoNome.trim() || !newOrgaoSigla.trim()}
          >
            <Plus className="w-4 h-4" />
            Adicionar
          </button>
        </div>
        <div className="mt-2">
          <input
            type="text"
            value={newOrgaoSetor}
            onChange={(e) => setNewOrgaoSetor(e.target.value)}
            className="dp-input"
            placeholder="Setor (opcional, ex: Diretoria de Manutenção)"
          />
        </div>
      </div>

      {/* Template da Minuta */}
      <div className="dp-card p-6 animate-fade-in-up">
        <h3 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
          <FileText className="w-4 h-4" style={{ color: '#64748B' }} />
          Template da Minuta de Ofício
        </h3>

        {/* Placeholders guide */}
        <div
          className="mb-4 p-4 rounded-lg"
          style={{ background: '#F0F9FF', border: '1px solid #BAE6FD' }}
        >
          <p className="text-xs font-semibold mb-2 flex items-center gap-1" style={{ color: '#0369A1' }}>
            <Info className="w-3 h-3" />
            Variáveis disponíveis (serão substituídas pelos dados reais)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
            {PLACEHOLDERS.map((p) => (
              <p key={p.tag} className="text-xs" style={{ color: '#0C4A6E' }}>
                <code
                  className="px-1 py-0.5 rounded font-mono text-xs cursor-pointer hover:bg-blue-200 transition-colors"
                  style={{ background: '#E0F2FE' }}
                  onClick={() => {
                    // Copy placeholder to clipboard
                    navigator.clipboard.writeText(p.tag);
                  }}
                  title="Clique para copiar"
                >
                  {p.tag}
                </code>
                {' '}{p.desc}
              </p>
            ))}
          </div>
        </div>

        <textarea
          value={templateMinuta}
          onChange={(e) => setTemplateMinuta(e.target.value)}
          className="dp-input font-mono text-sm"
          rows={16}
          style={{ lineHeight: '1.6' }}
          placeholder="Escreva o template da minuta aqui..."
        />

        {/* Preview toggle */}
        <button
          type="button"
          onClick={() => setShowPreview(!showPreview)}
          className="dp-btn dp-btn-secondary mt-3"
        >
          <Eye className="w-4 h-4" />
          {showPreview ? 'Ocultar Preview' : 'Ver Preview'}
        </button>

        {showPreview && (
          <div
            className="mt-4 p-6 rounded-xl"
            style={{ background: '#FEFCE8', border: '1px solid #FDE68A' }}
          >
            <p className="text-xs font-semibold mb-3" style={{ color: '#92400E' }}>
              📄 Preview da minuta (com dados fictícios):
            </p>
            <div
              className="p-4 rounded-lg whitespace-pre-wrap text-sm leading-relaxed"
              style={{ background: '#FFFFFF', border: '1px solid #E5E7EB', color: '#1E293B', fontFamily: 'serif' }}
            >
              {previewText}
            </div>
          </div>
        )}
      </div>

      {/* Save button */}
      <div className="flex justify-end">
        <button
          type="submit"
          className="dp-btn dp-btn-primary dp-btn-lg"
          disabled={saving}
          style={{
            background: saving
              ? '#94A3B8'
              : 'linear-gradient(135deg, #2563EB, #1D4ED8)',
            boxShadow: saving ? 'none' : '0 4px 14px rgba(37, 99, 235, 0.3)',
          }}
        >
          {saving ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" /> Salvando...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" /> Salvar Parâmetros do Ofício
            </>
          )}
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div className="dp-toast">
          <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          <span className="text-sm font-medium">{toast}</span>
        </div>
      )}
    </form>
  );
}
