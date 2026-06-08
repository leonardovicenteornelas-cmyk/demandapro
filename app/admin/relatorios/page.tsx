'use client';

import { FileText, Download, Calendar, Users, BarChart3, Filter } from 'lucide-react';

export default function RelatoriosPage() {
  const reportTypes = [
    {
      title: 'Relatório Mensal Geral',
      description: 'Resumo completo do gabinete no mês selecionado',
      icon: Calendar,
      color: '#3B82F6',
      bgColor: '#DBEAFE',
    },
    {
      title: 'Produtividade por Assessor',
      description: 'Demandas registradas e resolvidas por cada assessor',
      icon: Users,
      color: '#10B981',
      bgColor: '#D1FAE5',
    },
    {
      title: 'Relatório por Categoria',
      description: 'Distribuição de demandas por tipo de solicitação',
      icon: BarChart3,
      color: '#F59E0B',
      bgColor: '#FEF3C7',
    },
    {
      title: 'Período Personalizado',
      description: 'Filtrar por data específica e exportar',
      icon: Filter,
      color: '#8B5CF6',
      bgColor: '#EDE9FE',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
          Relatórios
        </h1>
        <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
          Gere relatórios em PDF e Excel do gabinete
        </p>
      </div>

      {/* Report cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {reportTypes.map((report, index) => (
          <div
            key={report.title}
            className="dp-card dp-card-interactive p-6 cursor-pointer animate-fade-in-up"
            style={{ animationDelay: `${index * 0.05}s` }}
          >
            <div className="flex items-start gap-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: report.bgColor }}
              >
                <report.icon className="w-6 h-6" style={{ color: report.color }} />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-sm" style={{ color: '#0F172A' }}>
                  {report.title}
                </h3>
                <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                  {report.description}
                </p>
                <div className="flex gap-2 mt-4">
                  <button className="dp-btn dp-btn-outline dp-btn-sm text-xs">
                    <FileText className="w-3 h-3" /> PDF
                  </button>
                  <button className="dp-btn dp-btn-outline dp-btn-sm text-xs">
                    <Download className="w-3 h-3" /> Excel
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Coming soon notice */}
      <div className="dp-card p-6 text-center animate-fade-in-up stagger-3"
        style={{ background: '#F0F9FF', border: '1px solid #BAE6FD' }}>
        <p className="text-sm" style={{ color: '#0369A1' }}>
          📊 A geração completa de relatórios será ativada com a configuração do Resend (e-mail).
        </p>
      </div>
    </div>
  );
}
