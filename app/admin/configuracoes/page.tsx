'use client';

import { useState, useEffect, useCallback } from 'react';
import ParametrosOficioSection from './parametros-oficio';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  Settings,
  Upload,
  Palette,
  Mail,
  Save,
  Loader2,
  CheckCircle,
  Eye,
  ImageIcon,
  X,
} from 'lucide-react';

interface GabineteConfig {
  id: string;
  nome_vereador: string;
  partido: string;
  numero_partido: string;
  foto_vereador_url: string | null;
  logo_url: string | null;
  cor_primaria: string;
  cor_secundaria: string;
  email_gabinete: string;
}

export default function ConfiguracoesPage() {
  const [config, setConfig] = useState<GabineteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  // Form
  const [nomeVereador, setNomeVereador] = useState('');
  const [partido, setPartido] = useState('');
  const [numeroPartido, setNumeroPartido] = useState('');
  const [corPrimaria, setCorPrimaria] = useState('#1A3C6B');
  const [corSecundaria, setCorSecundaria] = useState('#F5A623');
  const [emailGabinete, setEmailGabinete] = useState('');
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [fotoFile, setFotoFile] = useState<File | null>(null);

  const supabase = useSupabase();

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) return;

      const { data } = await supabase
        .from('gabinetes')
        .select('*')
        .eq('id', userData.gabinete_id)
        .single();

      if (data) {
        setConfig(data);
        setNomeVereador(data.nome_vereador || '');
        setPartido(data.partido || '');
        setNumeroPartido(data.numero_partido || '');
        setCorPrimaria(data.cor_primaria || '#1A3C6B');
        setCorSecundaria(data.cor_secundaria || '#F5A623');
        setEmailGabinete(data.email_gabinete || '');
        setLogoPreview(data.logo_url);
        setFotoPreview(data.foto_vereador_url);
      }
    } catch (err) {
      console.error('Erro ao carregar configurações:', err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'logo' | 'foto'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setToast('Arquivo muito grande. Máximo: 2MB.');
      setTimeout(() => setToast(''), 3000);
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (type === 'logo') {
        setLogoPreview(reader.result as string);
        setLogoFile(file);
      } else {
        setFotoPreview(reader.result as string);
        setFotoFile(file);
      }
    };
    reader.readAsDataURL(file);
  };

  const uploadFile = async (file: File, bucket: string, path: string) => {
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(path, file, { upsert: true });

    if (error) throw error;

    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path);

    return urlData.publicUrl;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;

    setSaving(true);

    try {
      const updates: Record<string, string> = {
        nome_vereador: nomeVereador,
        partido,
        numero_partido: numeroPartido,
        cor_primaria: corPrimaria,
        cor_secundaria: corSecundaria,
        email_gabinete: emailGabinete,
      };

      // Upload logo
      if (logoFile) {
        const url = await uploadFile(
          logoFile,
          'logos-gabinetes',
          `${config.id}/logo.${logoFile.name.split('.').pop()}`
        );
        updates.logo_url = url;
      }

      // Upload foto
      if (fotoFile) {
        const url = await uploadFile(
          fotoFile,
          'fotos-vereadores',
          `${config.id}/foto.${fotoFile.name.split('.').pop()}`
        );
        updates.foto_vereador_url = url;
      }

      const { error } = await supabase
        .from('gabinetes')
        .update(updates)
        .eq('id', config.id);

      if (error) throw error;

      // Apply colors as CSS variables
      document.documentElement.style.setProperty('--gabinete-primary', corPrimaria);
      document.documentElement.style.setProperty('--gabinete-secondary', corSecundaria);

      setToast('Configurações salvas com sucesso!');
      setLogoFile(null);
      setFotoFile(null);
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(`Erro ao salvar: ${err instanceof Error ? err.message : 'Erro desconhecido'}`);
      setTimeout(() => setToast(''), 5000);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
          <Settings className="w-7 h-7 inline-block mr-2 -mt-1" style={{ color: '#64748B' }} />
          Configurações do Gabinete
        </h1>
        <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
          Personalize a identidade visual do seu gabinete
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Dados básicos */}
        <div className="dp-card p-6 animate-fade-in-up">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
            <Settings className="w-4 h-4" style={{ color: '#64748B' }} />
            Dados do Gabinete
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="cfg-nome" className="dp-label dp-label-required">Nome do Vereador</label>
              <input
                id="cfg-nome"
                type="text"
                value={nomeVereador}
                onChange={(e) => setNomeVereador(e.target.value)}
                className="dp-input"
                placeholder="Ex: Neném da Farmácia"
                required
              />
            </div>
            <div>
              <label htmlFor="cfg-partido" className="dp-label">Partido</label>
              <input
                id="cfg-partido"
                type="text"
                value={partido}
                onChange={(e) => setPartido(e.target.value)}
                className="dp-input"
                placeholder="Ex: PSD"
              />
            </div>
            <div>
              <label htmlFor="cfg-numero" className="dp-label">Número do Partido</label>
              <input
                id="cfg-numero"
                type="text"
                value={numeroPartido}
                onChange={(e) => setNumeroPartido(e.target.value)}
                className="dp-input"
                placeholder="Ex: 55"
              />
            </div>
          </div>
        </div>

        {/* Imagens */}
        <div className="dp-card p-6 animate-fade-in-up stagger-1">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
            <Upload className="w-4 h-4" style={{ color: '#64748B' }} />
            Imagens
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Logo */}
            <div>
              <label className="dp-label">Logo do Gabinete</label>
              <div
                className="border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors hover:border-[#1A3C6B] hover:bg-blue-50/30"
                style={{ borderColor: '#E2E8F0' }}
                onClick={() => document.getElementById('logo-input')?.click()}
              >
                {logoPreview ? (
                  <div className="relative inline-block">
                    <img
                      src={logoPreview}
                      alt="Logo do gabinete"
                      className="max-h-24 max-w-full mx-auto rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLogoPreview(null);
                        setLogoFile(null);
                      }}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <>
                    <ImageIcon className="w-10 h-10 mx-auto mb-2" style={{ color: '#CBD5E1' }} />
                    <p className="text-sm" style={{ color: '#64748B' }}>
                      Clique para enviar a logo
                    </p>
                    <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                      PNG ou JPG, máx 2MB
                    </p>
                  </>
                )}
              </div>
              <input
                id="logo-input"
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => handleFileChange(e, 'logo')}
              />
            </div>

            {/* Foto do Vereador */}
            <div>
              <label className="dp-label">Foto do Vereador</label>
              <div
                className="border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors hover:border-[#1A3C6B] hover:bg-blue-50/30"
                style={{ borderColor: '#E2E8F0' }}
                onClick={() => document.getElementById('foto-input')?.click()}
              >
                {fotoPreview ? (
                  <div className="relative inline-block">
                    <img
                      src={fotoPreview}
                      alt="Foto do vereador"
                      className="max-h-24 max-w-full mx-auto rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFotoPreview(null);
                        setFotoFile(null);
                      }}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <>
                    <ImageIcon className="w-10 h-10 mx-auto mb-2" style={{ color: '#CBD5E1' }} />
                    <p className="text-sm" style={{ color: '#64748B' }}>
                      Clique para enviar a foto
                    </p>
                    <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                      PNG ou JPG, máx 2MB
                    </p>
                  </>
                )}
              </div>
              <input
                id="foto-input"
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => handleFileChange(e, 'foto')}
              />
            </div>
          </div>
        </div>

        {/* Cores */}
        <div className="dp-card p-6 animate-fade-in-up stagger-2">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
            <Palette className="w-4 h-4" style={{ color: '#64748B' }} />
            Cores do Gabinete
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="cfg-cor1" className="dp-label">Cor Primária</label>
              <div className="flex items-center gap-3">
                <input
                  id="cfg-cor1"
                  type="color"
                  value={corPrimaria}
                  onChange={(e) => setCorPrimaria(e.target.value)}
                  className="w-12 h-12 rounded-lg cursor-pointer border-2"
                  style={{ borderColor: '#E2E8F0' }}
                />
                <input
                  type="text"
                  value={corPrimaria}
                  onChange={(e) => setCorPrimaria(e.target.value)}
                  className="dp-input font-mono"
                  style={{ maxWidth: '140px' }}
                  placeholder="#1A3C6B"
                />
                <div
                  className="flex-1 h-12 rounded-lg"
                  style={{ background: corPrimaria }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="cfg-cor2" className="dp-label">Cor Secundária</label>
              <div className="flex items-center gap-3">
                <input
                  id="cfg-cor2"
                  type="color"
                  value={corSecundaria}
                  onChange={(e) => setCorSecundaria(e.target.value)}
                  className="w-12 h-12 rounded-lg cursor-pointer border-2"
                  style={{ borderColor: '#E2E8F0' }}
                />
                <input
                  type="text"
                  value={corSecundaria}
                  onChange={(e) => setCorSecundaria(e.target.value)}
                  className="dp-input font-mono"
                  style={{ maxWidth: '140px' }}
                  placeholder="#F5A623"
                />
                <div
                  className="flex-1 h-12 rounded-lg"
                  style={{ background: corSecundaria }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* E-mail */}
        <div className="dp-card p-6 animate-fade-in-up stagger-3">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
            <Mail className="w-4 h-4" style={{ color: '#64748B' }} />
            E-mail de Notificação
          </h2>
          <div>
            <label htmlFor="cfg-email" className="dp-label">
              E-mail para receber PDFs das demandas
            </label>
            <input
              id="cfg-email"
              type="email"
              value={emailGabinete}
              onChange={(e) => setEmailGabinete(e.target.value)}
              className="dp-input"
              placeholder="gabinete@email.com.br"
            />
            <p className="text-xs mt-2" style={{ color: '#94A3B8' }}>
              Toda vez que um assessor registrar uma demanda, o PDF será enviado automaticamente para este e-mail.
            </p>
          </div>
        </div>

        {/* Preview do cabeçalho PDF */}
        <div className="dp-card p-6 animate-fade-in-up stagger-4">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
            <Eye className="w-4 h-4" style={{ color: '#64748B' }} />
            Preview do Cabeçalho (PDF)
          </h2>

          <div
            className="border rounded-xl overflow-hidden"
            style={{ borderColor: '#E2E8F0' }}
          >
            {/* Header bar */}
            <div className="h-2" style={{ background: corPrimaria }} />

            <div className="p-6 flex items-center gap-6">
              {/* Logo */}
              <div
                className="w-20 h-20 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{
                  background: logoPreview ? 'transparent' : '#F1F5F9',
                  border: logoPreview ? 'none' : '2px dashed #CBD5E1',
                }}
              >
                {logoPreview ? (
                  <img src={logoPreview} alt="Logo" className="max-w-full max-h-full rounded-lg" />
                ) : (
                  <ImageIcon className="w-8 h-8" style={{ color: '#CBD5E1' }} />
                )}
              </div>

              {/* Center text */}
              <div className="flex-1 text-center">
                <p className="text-xs uppercase tracking-wider font-semibold" style={{ color: '#64748B' }}>
                  Controle de Atendimento
                </p>
                <p className="text-lg font-bold mt-1" style={{ color: corPrimaria }}>
                  {nomeVereador || 'Nome do Vereador'}
                </p>
                <p className="text-sm" style={{ color: '#64748B' }}>
                  {partido || 'Partido'} {numeroPartido ? `• ${numeroPartido}` : ''}
                </p>
              </div>

              {/* Foto */}
              <div
                className="w-20 h-20 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{
                  background: fotoPreview ? 'transparent' : '#F1F5F9',
                  border: fotoPreview ? 'none' : '2px dashed #CBD5E1',
                }}
              >
                {fotoPreview ? (
                  <img src={fotoPreview} alt="Foto" className="max-w-full max-h-full rounded-lg" />
                ) : (
                  <ImageIcon className="w-8 h-8" style={{ color: '#CBD5E1' }} />
                )}
              </div>
            </div>

            {/* Secondary bar */}
            <div className="h-1" style={{ background: corSecundaria }} />
          </div>

          <p className="text-xs mt-3 text-center" style={{ color: '#94A3B8' }}>
            Este é um preview de como ficará o cabeçalho dos PDFs de demanda.
          </p>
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
                : `linear-gradient(135deg, ${corPrimaria}, ${corSecundaria})`,
              boxShadow: saving ? 'none' : '0 4px 14px rgba(26, 60, 107, 0.3)',
            }}
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Salvando...
              </>
            ) : (
              <>
                <Save className="w-5 h-5" /> Salvar Configurações
              </>
            )}
          </button>
        </div>
      </form>

      {/* Toast */}
      {toast && (
        <div className="dp-toast">
          <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          <span className="text-sm font-medium">{toast}</span>
        </div>
      )}

      {/* Separator */}
      <div className="my-10 border-t-2" style={{ borderColor: '#E2E8F0' }} />

      {/* Parâmetros do Ofício */}
      {config && <ParametrosOficioSection gabineteId={config.id} />}
    </div>
  );
}
