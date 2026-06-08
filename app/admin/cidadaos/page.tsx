'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  Search,
  Loader2,
  UserSearch,
  MapPin,
  Phone,
  FileText,
} from 'lucide-react';
import Link from 'next/link';

interface CidadaoRow {
  id: string;
  nome: string;
  bairro: string;
  telefone_celular: string | null;
  email: string | null;
  created_at: string;
  demandas: { id: string }[];
}

export default function CidadaosPage() {
  const [cidadaos, setCidadaos] = useState<CidadaoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const supabase = useSupabase();

  const loadCidadaos = useCallback(async () => {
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
        .from('cidadaos')
        .select('id, nome, bairro, telefone_celular, email, created_at, demandas:demandas(id)')
        .eq('gabinete_id', userData.gabinete_id)
        .order('nome');

      setCidadaos((data as unknown as CidadaoRow[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadCidadaos();
  }, [loadCidadaos]);

  const filtered = cidadaos.filter((c) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      c.nome.toLowerCase().includes(term) ||
      c.bairro?.toLowerCase().includes(term) ||
      c.telefone_celular?.includes(search.replace(/\D/g, '')) ||
      c.email?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
          CRM de Cidadãos
        </h1>
        <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
          {cidadaos.length} cidadão{cidadaos.length !== 1 ? 's' : ''} atendido{cidadaos.length !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Search */}
      <div className="relative animate-fade-in">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#94A3B8' }} />
        <input
          type="text"
          placeholder="Buscar por nome, telefone, bairro ou e-mail..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="dp-input pl-10"
        />
      </div>

      {/* List */}
      <div className="animate-fade-in-up">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="dp-card p-12 text-center">
            <UserSearch className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              {search ? 'Nenhum cidadão encontrado.' : 'Nenhum cidadão cadastrado.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <Link
                key={c.id}
                href={`/admin/cidadaos/${c.id}`}
                className="dp-card dp-card-interactive p-4 flex items-center gap-4 block"
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 text-lg font-bold"
                  style={{
                    background: 'linear-gradient(135deg, #DBEAFE, #EDE9FE)',
                    color: '#4338CA',
                  }}
                >
                  {c.nome.charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-medium truncate" style={{ color: '#0F172A' }}>
                    {c.nome}
                  </h3>
                  <div className="flex items-center gap-3 text-xs mt-0.5" style={{ color: '#94A3B8' }}>
                    {c.bairro && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {c.bairro}
                      </span>
                    )}
                    {c.telefone_celular && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {c.telefone_celular}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0 px-3 py-1.5 rounded-lg"
                  style={{ background: '#F1F5F9' }}>
                  <FileText className="w-3.5 h-3.5" style={{ color: '#64748B' }} />
                  <span className="text-sm font-semibold" style={{ color: '#0F172A' }}>
                    {c.demandas?.length || 0}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
