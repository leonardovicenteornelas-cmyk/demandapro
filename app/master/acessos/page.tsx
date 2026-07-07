'use client';

import { ShieldCheck, CheckCircle2, MinusCircle, AlertTriangle } from 'lucide-react';

// ─── Permission matrix definition ────────────────────────────────────────────

type AccessLevel = 'full' | 'partial' | 'none';

interface Permission {
  level: AccessLevel;
  note?: string;
}

interface ProfileRow {
  id: string;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

interface Section {
  id: string;
  label: string;
  icon: string;
}

const profiles: ProfileRow[] = [
  { id: 'master',         label: 'Master',            color: '#F5A623', bgColor: 'rgba(245,166,35,0.15)',   borderColor: '#F5A623' },
  { id: 'chefe',          label: 'Chefe de Gabinete', color: '#8B5CF6', bgColor: 'rgba(139,92,246,0.15)',   borderColor: '#8B5CF6' },
  { id: 'assessor_int',  label: 'Assessor Interno',  color: '#10B981', bgColor: 'rgba(16,185,129,0.15)',   borderColor: '#10B981' },
  { id: 'assessor_ext',  label: 'Assessor de Campo',  color: '#6B7280', bgColor: 'rgba(107,114,128,0.15)',  borderColor: '#6B7280' },
];

const sections: Section[] = [
  { id: 'painel',         label: 'Painel',             icon: '📊' },
  { id: 'demandas',       label: 'Demandas',           icon: '📋' },
  { id: 'cidadaos',       label: 'Cidadãos',           icon: '👥' },
  { id: 'assessores',     label: 'Assessores',         icon: '🧑‍💼' },
  { id: 'categorias',     label: 'Categorias',         icon: '🏷️' },
  { id: 'relatorios',     label: 'Relatórios',         icon: '📈' },
  { id: 'configuracoes',  label: 'Config.',            icon: '⚙️' },
  { id: 'camaras',        label: 'Câmaras',            icon: '🏛️' },
  { id: 'gabinetes',      label: 'Gabinetes',          icon: '🏠' },
  { id: 'usuarios',       label: 'Usuários',           icon: '🔑' },
  { id: 'aprovacoes',     label: 'Aprovações',         icon: '✅' },
];

// Matrix: permissions[profileId][sectionId]
const permissions: Record<string, Record<string, Permission>> = {
  master: {
    painel:        { level: 'full' },
    demandas:      { level: 'full' },
    cidadaos:      { level: 'full' },
    assessores:    { level: 'full' },
    categorias:    { level: 'full' },
    relatorios:    { level: 'full' },
    configuracoes: { level: 'full' },
    camaras:       { level: 'full' },
    gabinetes:     { level: 'full' },
    usuarios:      { level: 'full' },
    aprovacoes:    { level: 'full' },
  },
  chefe: {
    painel:        { level: 'full' },
    demandas:      { level: 'full' },
    cidadaos:      { level: 'full' },
    assessores:    { level: 'full' },
    categorias:    { level: 'full', note: 'Só do gabinete' },
    relatorios:    { level: 'full' },
    configuracoes: { level: 'full', note: 'Só do gabinete' },
    camaras:       { level: 'none' },
    gabinetes:     { level: 'partial', note: 'Só o próprio' },
    usuarios:      { level: 'full', note: 'Só do gabinete' },
    aprovacoes:    { level: 'full', note: 'Aprova assessores' },
  },
  assessor_int: {
    painel:        { level: 'full', note: 'Dashboard do gabinete' },
    demandas:      { level: 'full', note: 'Cria e vê todas do gabinete' },
    cidadaos:      { level: 'full', note: 'Cria e consulta' },
    assessores:    { level: 'none' },
    categorias:    { level: 'partial', note: 'Só consulta' },
    relatorios:    { level: 'full' },
    configuracoes: { level: 'none' },
    camaras:       { level: 'none' },
    gabinetes:     { level: 'none' },
    usuarios:      { level: 'none' },
    aprovacoes:    { level: 'none' },
  },
  assessor_ext: {
    painel:        { level: 'none' },
    demandas:      { level: 'partial', note: 'Só cria e vê próprias' },
    cidadaos:      { level: 'partial', note: 'Só cria' },
    assessores:    { level: 'none' },
    categorias:    { level: 'none' },
    relatorios:    { level: 'none' },
    configuracoes: { level: 'none' },
    camaras:       { level: 'none' },
    gabinetes:     { level: 'none' },
    usuarios:      { level: 'none' },
    aprovacoes:    { level: 'none' },
  },
};


function AccessIcon({ level, note }: { level: AccessLevel; note?: string }) {
  if (level === 'full') {
    return (
      <div className="group relative flex items-center justify-center" title={note || 'Acesso total'}>
        <CheckCircle2
          className="w-5 h-5"
          style={{ color: '#10B981' }}
        />
        {note && (
          <span className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:block text-xs bg-gray-900 text-white px-2 py-1 rounded whitespace-nowrap z-50">
            {note}
          </span>
        )}
      </div>
    );
  }
  if (level === 'partial') {
    return (
      <div className="group relative flex items-center justify-center" title={note || 'Acesso parcial'}>
        <AlertTriangle
          className="w-4 h-4"
          style={{ color: '#F59E0B' }}
        />
        {note && (
          <span className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:block text-xs bg-gray-900 text-white px-2 py-1 rounded whitespace-nowrap z-50">
            {note}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center">
      <MinusCircle className="w-4 h-4" style={{ color: '#334155' }} />
    </div>
  );
}

export default function AcessosPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-1">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #1A3C6B, #3B82F6)' }}
          >
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
              Acessos & Perfis
            </h1>
            <p className="text-sm" style={{ color: '#64748B' }}>
              Matriz de permissões por perfil de acesso
            </p>
          </div>
        </div>
      </div>

      {/* Permission Matrix */}
      <div
        className="rounded-2xl overflow-hidden animate-fade-in-up"
        style={{
          background: '#0F172A',
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full" style={{ minWidth: '700px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {/* Empty top-left cell */}
                <th
                  className="py-4 px-4 text-left"
                  style={{ color: '#64748B', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', width: '160px' }}
                >
                  Perfil
                </th>
                {sections.map((s) => (
                  <th
                    key={s.id}
                    className="py-4 px-2 text-center"
                    style={{ color: '#64748B', fontSize: '11px', fontWeight: 600, minWidth: '72px' }}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span style={{ fontSize: '16px' }}>{s.icon}</span>
                      <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {profiles.map((profile, idx) => (
                <tr
                  key={profile.id}
                  style={{
                    borderBottom: idx < profiles.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                  }}
                >
                  {/* Profile label */}
                  <td className="py-4 px-4">
                    <span
                      className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold"
                      style={{
                        background: profile.bgColor,
                        color: profile.color,
                        border: `1px solid ${profile.borderColor}40`,
                      }}
                    >
                      {profile.label}
                    </span>
                  </td>

                  {/* Permission cells */}
                  {sections.map((s) => {
                    const perm = permissions[profile.id]?.[s.id] ?? { level: 'none' as AccessLevel };
                    return (
                      <td key={s.id} className="py-4 px-2">
                        <AccessIcon level={perm.level} note={perm.note} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Legend */}
        <div
          className="flex flex-wrap items-center gap-6 px-6 py-4"
          style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
        >
          <span className="text-xs font-medium" style={{ color: '#475569' }}>Legenda:</span>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" style={{ color: '#10B981' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Acesso total</span>
          </div>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" style={{ color: '#F59E0B' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Acesso parcial — passe o mouse para detalhes</span>
          </div>
          <div className="flex items-center gap-2">
            <MinusCircle className="w-4 h-4" style={{ color: '#334155' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Sem acesso</span>
          </div>
        </div>
      </div>

      {/* Profile details cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-in-up">
        {profiles.map((profile) => {
          const profilePerms = permissions[profile.id] ?? {};
          const totalSections = sections.length;
          const fullCount = sections.filter(s => profilePerms[s.id]?.level === 'full').length;
          const partialCount = sections.filter(s => profilePerms[s.id]?.level === 'partial').length;
          const noneCount = sections.filter(s => profilePerms[s.id]?.level === 'none').length;

          return (
            <div
              key={profile.id}
              className="rounded-xl p-5"
              style={{
                background: 'white',
                border: '1px solid #E2E8F0',
                boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
              }}
            >
              <div className="flex items-center gap-3 mb-4">
                <span
                  className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold"
                  style={{
                    background: profile.bgColor,
                    color: profile.color,
                    border: `1px solid ${profile.borderColor}40`,
                  }}
                >
                  {profile.label}
                </span>
                <span className="text-xs ml-auto" style={{ color: '#94A3B8' }}>
                  {totalSections} módulos
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: '#10B981' }} />
                    <span className="text-xs" style={{ color: '#475569' }}>Acesso total</span>
                  </div>
                  <span className="text-xs font-semibold" style={{ color: '#0F172A' }}>{fullCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
                    <span className="text-xs" style={{ color: '#475569' }}>Acesso parcial</span>
                  </div>
                  <span className="text-xs font-semibold" style={{ color: '#0F172A' }}>{partialCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MinusCircle className="w-3.5 h-3.5" style={{ color: '#9CA3AF' }} />
                    <span className="text-xs" style={{ color: '#475569' }}>Sem acesso</span>
                  </div>
                  <span className="text-xs font-semibold" style={{ color: '#0F172A' }}>{noneCount}</span>
                </div>
              </div>

              {/* Access bar */}
              <div className="mt-4 h-2 rounded-full overflow-hidden" style={{ background: '#F1F5F9' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${((fullCount + partialCount * 0.5) / totalSections) * 100}%`,
                    background: `linear-gradient(90deg, ${profile.color}cc, ${profile.color})`,
                    transition: 'width 0.5s ease',
                  }}
                />
              </div>
              <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                {Math.round(((fullCount + partialCount * 0.5) / totalSections) * 100)}% de acesso
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
