'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { formatCEP, formatPhone } from '@/lib/formatters';
import { getIconComponent } from '@/lib/icons';
import { createDemanda } from '@/lib/actions';
import {
  Camera,
  Loader2,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  X,
  ArrowLeft,
  FilePlus,
  MapPin,
  Navigation,
  Image as ImageIcon,
  Search,
  Mic,
  MicOff,
} from 'lucide-react';
import Link from 'next/link';
import type { CategoriaDemanda } from '@/lib/types';



export default function NovaDemandaPage() {
  const [categorias, setCategorias] = useState<CategoriaDemanda[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [numeroGerado, setNumeroGerado] = useState(0);
  const [error, setError] = useState('');
  const [section1Open, setSection1Open] = useState(true);
  const [section2Open, setSection2Open] = useState(true);
  const [nomeVereador, setNomeVereador] = useState('');

  // Cidadão fields
  const [nome, setNome] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [rua, setRua] = useState('');
  const [numero, setNumero] = useState('');
  const [bairro, setBairro] = useState('');
  const [cep, setCep] = useState('');
  const [cidade, setCidade] = useState('Belo Horizonte');
  const [estado, setEstado] = useState('MG');
  const [telComercial, setTelComercial] = useState('');
  const [telCelular, setTelCelular] = useState('');
  const [email, setEmail] = useState('');
  const [profissao, setProfissao] = useState('');
  const [indicacao, setIndicacao] = useState('');

  // CEP lookup state
  const [cepLoading, setCepLoading] = useState(false);
  const [cepSuccess, setCepSuccess] = useState(false);
  const [cepError, setCepError] = useState('');

  // Demanda fields
  const [categoriaId, setCategoriaId] = useState('');
  const [encaminhadoPara, setEncaminhadoPara] = useState('');
  const [descricao, setDescricao] = useState('');
  const [providencias, setProvidencias] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [fotoUploadError, setFotoUploadError] = useState('');

  // Location state
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationChoice, setLocationChoice] = useState<'current' | 'none' | null>(null);
  const [locationAddress, setLocationAddress] = useState('');

  // Speech Recognition state
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [recognitionInstance, setRecognitionInstance] = useState<any>(null);
  const listeningTargetRef = useRef<'descricao' | 'providencias' | null>(null);

  const supabase = useSupabase();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        setSpeechSupported(true);
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = 'pt-BR';

        rec.onresult = (event: any) => {
          let currentText = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              currentText += event.results[i][0].transcript;
            }
          }
          if (currentText) {
            const target = listeningTargetRef.current;
            if (target === 'descricao') {
              setDescricao(prev => {
                const prevClean = prev.trim();
                return prevClean ? `${prevClean} ${currentText.trim()}` : currentText.trim();
              });
            } else if (target === 'providencias') {
              setProvidencias(prev => {
                const prevClean = prev.trim();
                return prevClean ? `${prevClean} ${currentText.trim()}` : currentText.trim();
              });
            }
          }
        };

        rec.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error);
          setIsListening(false);
          listeningTargetRef.current = null;
        };

        rec.onend = () => {
          setIsListening(false);
          listeningTargetRef.current = null;
        };

        setRecognitionInstance(rec);
      }
    }
  }, []);

  const handleMicClick = (target: 'descricao' | 'providencias') => {
    if (!recognitionInstance) return;

    if (isListening && listeningTargetRef.current === target) {
      recognitionInstance.stop();
      setIsListening(false);
      listeningTargetRef.current = null;
    } else {
      try {
        if (isListening) {
          recognitionInstance.stop();
        }
        listeningTargetRef.current = target;
        recognitionInstance.start();
        setIsListening(true);
      } catch (err) {
        console.error('Failed to start microphone:', err);
      }
    }
  };

  const loadCategorias = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('categorias_demanda')
        .select('*')
        .eq('ativo', true)
        .order('nome');
      setCategorias(data || []);

      // Fetch gabinete name to show on success screen
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: userData } = await supabase
          .from('usuarios')
          .select('gabinete_id')
          .eq('id', user.id)
          .single();
        if (userData?.gabinete_id) {
          const { data: gabData } = await supabase
            .from('gabinetes')
            .select('nome_vereador')
            .eq('id', userData.gabinete_id)
            .single();
          if (gabData) setNomeVereador(gabData.nome_vereador);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadCategorias();
  }, [loadCategorias]);

  // ============================================
  // CEP Auto-fill via ViaCEP
  // ============================================
  const handleCepChange = (value: string) => {
    const formatted = formatCEP(value);
    setCep(formatted);
    setCepSuccess(false);
    setCepError('');

    // If we have 8 digits (complete CEP), auto-fetch
    const digits = formatted.replace(/\D/g, '');
    if (digits.length === 8) {
      fetchCepData(digits);
    }
  };

  const fetchCepData = async (digits: string) => {
    setCepLoading(true);
    setCepError('');
    setCepSuccess(false);

    try {
      const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await response.json();

      if (data.erro) {
        setCepError('CEP não encontrado.');
        setCepLoading(false);
        return;
      }

      // Auto-fill fields
      if (data.logradouro) setRua(data.logradouro);
      if (data.bairro) setBairro(data.bairro);
      if (data.localidade) setCidade(data.localidade);
      if (data.uf) setEstado(data.uf);

      setCepSuccess(true);

      // Clear success indicator after 3s
      setTimeout(() => setCepSuccess(false), 3000);
    } catch {
      setCepError('Erro ao buscar o CEP. Verifique sua conexão.');
    } finally {
      setCepLoading(false);
    }
  };

  // ============================================
  // Photo + Location
  // ============================================
  const handleFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFoto(file);
    const reader = new FileReader();
    reader.onloadend = () => setFotoPreview(reader.result as string);
    reader.readAsDataURL(file);

    // Show location prompt
    setShowLocationModal(true);
  };

  const requestCurrentLocation = () => {
    setLocationLoading(true);

    if (!navigator.geolocation) {
      setLocationChoice('none');
      setShowLocationModal(false);
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setCurrentLocation({ lat: latitude, lng: longitude });
        setLocationChoice('current');

        // Try to get a human-readable address from coordinates (reverse geocoding)
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
            { headers: { 'Accept-Language': 'pt-BR' } }
          );
          const data = await res.json();
          if (data.address) {
            const addr = data.address;
            const parts = [];
            if (addr.road) parts.push(addr.road);
            if (addr.house_number) parts.push(addr.house_number);
            if (addr.suburb) parts.push(addr.suburb);
            const fullAddr = parts.join(', ');
            setLocationAddress(fullAddr);

            // Optionally fill address if fields are empty
            if (!rua && addr.road) setRua(addr.road);
            if (!bairro && addr.suburb) setBairro(addr.suburb);
            if (!cidade && addr.city) setCidade(addr.city || addr.town || addr.municipality || '');
            if (!estado && addr.state) {
              // Convert state name to abbreviation if it's Minas Gerais, etc
              const stateMap: Record<string, string> = {
                'Minas Gerais': 'MG', 'São Paulo': 'SP', 'Rio de Janeiro': 'RJ',
                'Bahia': 'BA', 'Paraná': 'PR', 'Goiás': 'GO', 'Pernambuco': 'PE',
                'Ceará': 'CE', 'Rio Grande do Sul': 'RS', 'Santa Catarina': 'SC',
                'Distrito Federal': 'DF', 'Espírito Santo': 'ES', 'Maranhão': 'MA',
                'Pará': 'PA', 'Paraíba': 'PB', 'Amazonas': 'AM', 'Mato Grosso': 'MT',
                'Mato Grosso do Sul': 'MS', 'Piauí': 'PI', 'Alagoas': 'AL',
                'Rio Grande do Norte': 'RN', 'Sergipe': 'SE', 'Tocantins': 'TO',
                'Rondônia': 'RO', 'Acre': 'AC', 'Amapá': 'AP', 'Roraima': 'RR',
              };
              setEstado(stateMap[addr.state] || addr.state || '');
            }
          }
        } catch {
          // Reverse geocode failed, but we still have coords
        }

        setShowLocationModal(false);
        setLocationLoading(false);
      },
      () => {
        // Permission denied or error
        setLocationChoice('none');
        setShowLocationModal(false);
        setLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!nome.trim()) {
      setError('Nome do cidadão é obrigatório.');
      return;
    }
    if (!rua.trim()) {
      setError('Rua é obrigatória.');
      return;
    }
    if (!bairro.trim()) {
      setError('Bairro é obrigatório.');
      return;
    }
    if (!categoriaId) {
      setError('Selecione uma categoria.');
      return;
    }
    if (!descricao.trim()) {
      setError('Descrição da solicitação é obrigatória.');
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) throw new Error('Gabinete não encontrado');

      const gabineteId = userData.gabinete_id;

      // Upload photo if exists
      let fotoUrl = null;
      if (foto) {
        const ext = foto.name.split('.').pop();
        const timestamp = Date.now();
        const path = `${gabineteId}/${timestamp}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('fotos-demandas')
          .upload(path, foto, { upsert: true });

        if (uploadError) {
          // Mostra aviso mas não bloqueia o salvamento da demanda
          setFotoUploadError(
            `Atenção: não foi possível fazer o upload da foto (${uploadError.message}). A demanda será salva sem imagem.`
          );
        } else {
          const { data: urlData } = supabase.storage
            .from('fotos-demandas')
            .getPublicUrl(path);
          fotoUrl = urlData.publicUrl;
        }
      }

      // Build description with location if available
      let finalDescricao = descricao.trim();
      if (currentLocation && locationChoice === 'current') {
        finalDescricao += `\n\n📍 Localização GPS: ${currentLocation.lat.toFixed(6)}, ${currentLocation.lng.toFixed(6)}`;
        if (locationAddress) {
          finalDescricao += ` (${locationAddress})`;
        }
      }

      // Create demanda via server action (fixes demanda_id bug)
      const result = await createDemanda({
        gabineteId,
        assessorId: user.id,
        cidadao: {
          nome: nome.trim(),
          data_nascimento: dataNascimento || null,
          rua: rua.trim(),
          numero: numero.trim() || null,
          bairro: bairro.trim(),
          cep: cep.replace(/\D/g, '') || null,
          cidade: cidade.trim(),
          estado: estado.trim(),
          telefone_comercial: telComercial.replace(/\D/g, '') || null,
          telefone_celular: telCelular.replace(/\D/g, '') || null,
          email: email.trim() || null,
          profissao: profissao.trim() || null,
          indicacao: indicacao.trim() || null,
        },
        categoriaId,
        categoriaNome: categorias.find(c => c.id === categoriaId)?.nome || '',
        encaminhadoPara: encaminhadoPara.trim() || null,
        descricao: finalDescricao,
        providencias: providencias.trim() || null,
        fotoUrl,
      });

      if (!result.success) {
        throw new Error(result.error || 'Erro ao salvar demanda');
      }

      setNumeroGerado(result.numeroSequencial || 0);
      setSuccess(true);
    } catch (err) {
      setError(
        `Erro ao salvar: ${err instanceof Error ? err.message : 'Desconhecido'}`
      );
    } finally {
      setSaving(false);
    }
  };

  // Success screen
  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center animate-fade-in-up">
        <div
          className="w-24 h-24 rounded-full flex items-center justify-center mb-6"
          style={{ background: '#D1FAE5' }}
        >
          <CheckCircle className="w-12 h-12" style={{ color: '#047857' }} />
        </div>
        <h1 className="text-2xl font-bold mb-2" style={{ color: '#0F172A' }}>
          Demanda registrada!
        </h1>
        <p className="text-lg mb-1" style={{ color: '#64748B' }}>
          Atendimento nº
        </p>
        <p
          className="text-4xl font-mono font-bold mb-4"
          style={{ color: 'var(--gabinete-primary, #1A3C6B)' }}
        >
          #{numeroGerado}
        </p>

        {/* Destination info */}
        <div
          className="w-full max-w-xs mx-auto p-4 rounded-xl mb-6"
          style={{ background: '#EFF6FF', border: '1px solid #BFDBFE' }}
        >
          <div className="flex items-center justify-center gap-2 mb-1">
            <MapPin className="w-4 h-4" style={{ color: '#2563EB' }} />
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#2563EB' }}>
              Enviada para
            </p>
          </div>
          <p className="text-base font-bold" style={{ color: '#1E40AF' }}>
            Gabinete do Vereador {nomeVereador || '...'}
          </p>
          <p className="text-xs mt-1" style={{ color: '#60A5FA' }}>
            O gabinete irá analisar e encaminhar à Prefeitura
          </p>
        </div>

        <p className="text-sm mb-6" style={{ color: '#94A3B8' }}>
          O PDF será gerado e enviado para o e-mail do gabinete.
        </p>

        <div className="space-y-3 w-full max-w-xs">
          <Link
            href="/assessor/nova-demanda"
            onClick={() => {
              setSuccess(false);
              setNome('');
              setRua('');
              setBairro('');
              setDescricao('');
              setCategoriaId('');
              setFoto(null);
              setFotoPreview(null);
              setEncaminhadoPara('');
              setProvidencias('');
              setError('');
              setCurrentLocation(null);
              setLocationChoice(null);
              setLocationAddress('');
            }}
            className="dp-btn dp-btn-primary dp-btn-lg w-full"
            style={{
              background:
                'linear-gradient(135deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))',
            }}
          >
            <FilePlus className="w-5 h-5" />
            Registrar outra demanda
          </Link>
          <Link
            href="/assessor"
            className="dp-btn dp-btn-outline dp-btn-lg w-full"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="flex items-center gap-3 animate-fade-in">
        <Link
          href="/assessor"
          className="p-2 rounded-lg hover:bg-gray-100"
          style={{ color: '#64748B' }}
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-xl font-bold" style={{ color: '#0F172A' }}>
          Nova Demanda
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* SEÇÃO 1 — Dados do Cidadão */}
        <div className="dp-card overflow-hidden animate-fade-in-up">
          <button
            type="button"
            onClick={() => setSection1Open(!section1Open)}
            className="w-full flex items-center justify-between p-4"
            style={{ background: '#F8FAFC' }}
          >
            <span
              className="text-sm font-semibold uppercase tracking-wider"
              style={{ color: '#475569' }}
            >
              👤 Dados do Cidadão
            </span>
            {section1Open ? (
              <ChevronUp className="w-5 h-5" style={{ color: '#94A3B8' }} />
            ) : (
              <ChevronDown className="w-5 h-5" style={{ color: '#94A3B8' }} />
            )}
          </button>

          {section1Open && (
            <div className="p-4 space-y-4">
              <div>
                <label htmlFor="dem-nome" className="dp-label dp-label-required">
                  Nome completo
                </label>
                <input
                  id="dem-nome"
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="dp-input dp-mobile-text"
                  placeholder="Nome do cidadão"
                />
              </div>

              <div>
                <label htmlFor="dem-nasc" className="dp-label">
                  Data de nascimento
                </label>
                <input
                  id="dem-nasc"
                  type="date"
                  value={dataNascimento}
                  onChange={(e) => setDataNascimento(e.target.value)}
                  className="dp-input"
                />
              </div>

              {/* CEP with auto-fill */}
              <div>
                <label htmlFor="dem-cep" className="dp-label">
                  CEP
                  <span className="text-xs font-normal ml-2" style={{ color: '#94A3B8' }}>
                    (preenche endereço automaticamente)
                  </span>
                </label>
                <div className="relative">
                  <input
                    id="dem-cep"
                    type="text"
                    inputMode="numeric"
                    value={cep}
                    onChange={(e) => handleCepChange(e.target.value)}
                    className="dp-input pr-10"
                    placeholder="00000-000"
                    style={{
                      borderColor: cepSuccess ? '#10B981' : cepError ? '#EF4444' : undefined,
                    }}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {cepLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#94A3B8' }} />
                    ) : cepSuccess ? (
                      <CheckCircle className="w-4 h-4" style={{ color: '#10B981' }} />
                    ) : (
                      <Search className="w-4 h-4" style={{ color: '#CBD5E1' }} />
                    )}
                  </div>
                </div>
                {cepError && (
                  <p className="text-xs mt-1" style={{ color: '#EF4444' }}>
                    {cepError}
                  </p>
                )}
                {cepSuccess && (
                  <p className="text-xs mt-1 animate-fade-in" style={{ color: '#10B981' }}>
                    ✓ Endereço preenchido automaticamente
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dem-rua" className="dp-label dp-label-required">
                  Rua
                </label>
                <input
                  id="dem-rua"
                  type="text"
                  value={rua}
                  onChange={(e) => setRua(e.target.value)}
                  className="dp-input dp-mobile-text"
                  placeholder="Nome da rua"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="dem-num" className="dp-label">
                    Nº
                  </label>
                  <input
                    id="dem-num"
                    type="text"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                    className="dp-input"
                    placeholder="Nº"
                  />
                </div>
                <div className="col-span-2">
                  <label
                    htmlFor="dem-bairro"
                    className="dp-label dp-label-required"
                  >
                    Bairro
                  </label>
                  <input
                    id="dem-bairro"
                    type="text"
                    value={bairro}
                    onChange={(e) => setBairro(e.target.value)}
                    className="dp-input dp-mobile-text"
                    placeholder="Bairro"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dem-cidade" className="dp-label">
                    Cidade
                  </label>
                  <input
                    id="dem-cidade"
                    type="text"
                    value={cidade}
                    onChange={(e) => setCidade(e.target.value)}
                    className="dp-input"
                  />
                </div>
                <div>
                  <label htmlFor="dem-estado" className="dp-label">
                    Estado
                  </label>
                  <input
                    id="dem-estado"
                    type="text"
                    value={estado}
                    onChange={(e) => setEstado(e.target.value)}
                    className="dp-input"
                    maxLength={2}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dem-tel1" className="dp-label">
                    Tel. Comercial
                  </label>
                  <input
                    id="dem-tel1"
                    type="tel"
                    value={telComercial}
                    onChange={(e) => setTelComercial(formatPhone(e.target.value))}
                    className="dp-input"
                    placeholder="(00) 0000-0000"
                  />
                </div>
                <div>
                  <label htmlFor="dem-tel2" className="dp-label">
                    Tel. Celular
                  </label>
                  <input
                    id="dem-tel2"
                    type="tel"
                    value={telCelular}
                    onChange={(e) => setTelCelular(formatPhone(e.target.value))}
                    className="dp-input"
                    placeholder="(00) 00000-0000"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="dem-email" className="dp-label">
                  E-mail
                </label>
                <input
                  id="dem-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="dp-input"
                  placeholder="email@exemplo.com"
                />
              </div>

              <div>
                <label htmlFor="dem-profissao" className="dp-label">
                  Profissão
                </label>
                <input
                  id="dem-profissao"
                  type="text"
                  value={profissao}
                  onChange={(e) => setProfissao(e.target.value)}
                  className="dp-input"
                  placeholder="Profissão do cidadão"
                />
              </div>

              <div>
                <label htmlFor="dem-indicacao" className="dp-label">
                  Indicação
                </label>
                <input
                  id="dem-indicacao"
                  type="text"
                  value={indicacao}
                  onChange={(e) => setIndicacao(e.target.value)}
                  className="dp-input"
                  placeholder="Quem indicou o cidadão ao gabinete"
                />
                <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                  Ex: líder comunitário, pastor, associação de bairro
                </p>
              </div>
            </div>
          )}
        </div>

        {/* SEÇÃO 2 — Dados da Solicitação */}
        <div className="dp-card overflow-hidden animate-fade-in-up stagger-1">
          <button
            type="button"
            onClick={() => setSection2Open(!section2Open)}
            className="w-full flex items-center justify-between p-4"
            style={{ background: '#F8FAFC' }}
          >
            <span
              className="text-sm font-semibold uppercase tracking-wider"
              style={{ color: '#475569' }}
            >
              📋 Dados da Solicitação
            </span>
            {section2Open ? (
              <ChevronUp className="w-5 h-5" style={{ color: '#94A3B8' }} />
            ) : (
              <ChevronDown className="w-5 h-5" style={{ color: '#94A3B8' }} />
            )}
          </button>

          {section2Open && (
            <div className="p-4 space-y-4">
              {/* Category selector */}
              <div>
                <label className="dp-label dp-label-required">Categoria</label>
                {loading ? (
                  <div className="text-center py-4">
                    <Loader2
                      className="w-5 h-5 mx-auto animate-spin"
                      style={{ color: '#94A3B8' }}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {categorias.map((cat) => {
                      const IconComp = getIconComponent(cat.icone);
                      const isSelected = categoriaId === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategoriaId(cat.id)}
                          className="flex items-center gap-2 p-3 rounded-xl border-2 text-left transition-all"
                          style={{
                            borderColor: isSelected
                              ? 'var(--gabinete-primary, #1A3C6B)'
                              : '#E2E8F0',
                            background: isSelected ? '#EFF6FF' : 'white',
                          }}
                        >
                          <div
                            className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{
                              background: isSelected ? '#1A3C6B' : '#F1F5F9',
                            }}
                          >
                            {IconComp ? (
                              <IconComp
                                className="w-4 h-4"
                                style={{
                                  color: isSelected ? 'white' : '#64748B',
                                }}
                              />
                            ) : null}
                          </div>
                          <span
                            className="text-xs font-medium leading-tight"
                            style={{
                              color: isSelected ? '#0F172A' : '#475569',
                            }}
                          >
                            {cat.nome}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="dem-descricao"
                    className="dp-label dp-label-required mb-0"
                  >
                    Descrição / Solicitação
                  </label>
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => handleMicClick('descricao')}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                        isListening && listeningTargetRef.current === 'descricao'
                          ? 'bg-red-500 text-white animate-pulse'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isListening && listeningTargetRef.current === 'descricao' ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" />
                          <span>Ouvindo...</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          <span>Gravar Áudio</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <textarea
                  id="dem-descricao"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="dp-input dp-mobile-text"
                  rows={4}
                  placeholder="Descreva o problem ou solicitação do cidadão..."
                  style={{ resize: 'vertical', minHeight: '100px' }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="dem-providencias" className="dp-label mb-0">
                    Providências tomadas
                  </label>
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => handleMicClick('providencias')}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                        isListening && listeningTargetRef.current === 'providencias'
                          ? 'bg-red-500 text-white animate-pulse'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isListening && listeningTargetRef.current === 'providencias' ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" />
                          <span>Ouvindo...</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          <span>Gravar Áudio</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <textarea
                  id="dem-providencias"
                  value={providencias}
                  onChange={(e) => setProvidencias(e.target.value)}
                  className="dp-input"
                  rows={3}
                  placeholder="Ações já realizadas ou em curso..."
                  style={{ resize: 'vertical' }}
                />
              </div>

              {/* Photo + Location */}
              <div>
                <label className="dp-label">Foto</label>
                <div
                  className="border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors hover:border-[#1A3C6B] hover:bg-blue-50/30"
                  style={{ borderColor: '#E2E8F0' }}
                  onClick={() =>
                    document.getElementById('foto-demanda')?.click()
                  }
                >
                  {fotoPreview ? (
                    <div className="relative inline-block">
                      <img
                        src={fotoPreview}
                        alt="Foto da demanda"
                        className="max-h-48 max-w-full rounded-lg mx-auto"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFoto(null);
                          setFotoPreview(null);
                          setFotoUploadError('');
                          setCurrentLocation(null);
                          setLocationChoice(null);
                          setLocationAddress('');
                        }}
                        className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-red-500 text-white flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Camera
                        className="w-12 h-12 mx-auto mb-2"
                        style={{ color: '#CBD5E1' }}
                      />
                      <p
                        className="text-sm font-medium"
                        style={{ color: '#475569' }}
                      >
                        Tirar foto ou escolher da galeria
                      </p>
                      <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                        Toque para abrir a câmera
                      </p>
                    </>
                  )}
                </div>
                <input
                  id="foto-demanda"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => { setFotoUploadError(''); handleFoto(e); }}
                />

                {/* Erro de upload de foto */}
                {fotoUploadError && (
                  <div
                    className="mt-2 flex items-start gap-2 px-3 py-2 rounded-lg text-xs animate-fade-in"
                    style={{ background: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A' }}
                  >
                    <span className="flex-shrink-0 mt-0.5">⚠️</span>
                    <span>{fotoUploadError}</span>
                  </div>
                )}

                {/* Location info badge */}
                {locationChoice === 'current' && currentLocation && (
                  <div
                    className="mt-2 flex items-center gap-2 px-3 py-2 rounded-lg text-xs animate-fade-in"
                    style={{ background: '#D1FAE5', color: '#047857' }}
                  >
                    <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>
                      📍 Localização capturada
                      {locationAddress && ` — ${locationAddress}`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div
            className="p-3 rounded-lg text-sm animate-fade-in"
            style={{
              background: '#FEE2E2',
              color: '#DC2626',
              border: '1px solid #FECACA',
            }}
          >
            {error}
          </div>
        )}

        {/* Submit button — fixed at bottom */}
        <div
          className="fixed bottom-16 left-0 right-0 p-4 z-10"
          style={{
            background:
              'linear-gradient(transparent, #F8FAFC 30%)',
          }}
        >
          <div className="max-w-lg mx-auto">
            <button
              type="submit"
              className="dp-btn dp-btn-primary dp-btn-lg w-full"
              disabled={saving}
              style={{
                background: saving
                  ? '#94A3B8'
                  : 'linear-gradient(135deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))',
                boxShadow: saving
                  ? 'none'
                  : '0 4px 14px rgba(26, 60, 107, 0.4)',
                minHeight: '56px',
                fontSize: '16px',
              }}
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <FilePlus className="w-5 h-5" />
                  Salvar Demanda
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* ============================================ */}
      {/* Location Modal */}
      {/* ============================================ */}
      {showLocationModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          onClick={() => {
            setShowLocationModal(false);
            setLocationChoice('none');
          }}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/40 animate-fade-in" />

          {/* Modal */}
          <div
            className="relative bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-6 animate-fade-in-up z-10"
            onClick={(e) => e.stopPropagation()}
            style={{ boxShadow: '0 -10px 40px rgba(0,0,0,0.15)' }}
          >
            <div className="w-10 h-1 rounded-full mx-auto mb-4 sm:hidden" style={{ background: '#E2E8F0' }} />

            <div className="text-center mb-5">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3"
                style={{ background: '#DBEAFE' }}
              >
                <MapPin className="w-7 h-7" style={{ color: '#2563EB' }} />
              </div>
              <h3 className="text-lg font-bold" style={{ color: '#0F172A' }}>
                Incluir localização?
              </h3>
              <p className="text-sm mt-1" style={{ color: '#64748B' }}>
                Deseja registrar a localização atual junto com esta foto?
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={requestCurrentLocation}
                disabled={locationLoading}
                className="w-full flex items-center gap-3 p-4 rounded-xl border-2 transition-all hover:border-blue-400 hover:bg-blue-50"
                style={{ borderColor: '#E2E8F0' }}
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: '#DBEAFE' }}
                >
                  {locationLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" style={{ color: '#2563EB' }} />
                  ) : (
                    <Navigation className="w-5 h-5" style={{ color: '#2563EB' }} />
                  )}
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold" style={{ color: '#0F172A' }}>
                    {locationLoading ? 'Obtendo localização...' : 'Usar minha localização atual'}
                  </p>
                  <p className="text-xs" style={{ color: '#94A3B8' }}>
                    Preenche o endereço automaticamente via GPS
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowLocationModal(false);
                  setLocationChoice('none');
                }}
                className="w-full flex items-center gap-3 p-4 rounded-xl border-2 transition-all hover:border-gray-300 hover:bg-gray-50"
                style={{ borderColor: '#E2E8F0' }}
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: '#F1F5F9' }}
                >
                  <ImageIcon className="w-5 h-5" style={{ color: '#64748B' }} />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold" style={{ color: '#0F172A' }}>
                    Não, apenas a foto
                  </p>
                  <p className="text-xs" style={{ color: '#94A3B8' }}>
                    Registrar somente a imagem sem localização
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
