import React, { useState } from 'react';
import { agendaOrders, financialSummary as summaryOf, type AgendaFilter } from '../../domain/insights';
import { todayDate } from '../../utils/dates';

const AGENDA_FILTER_LABEL: Record<AgendaFilter, string> = { hoje: 'Hoje', semana: '7 dias', todos: 'Todas' };
import { portalUrl } from '../../config/workshop';
import { formatBRL, formatDateTime, shortMonth } from '../../utils/format';
import { PAYMENT_METHOD_LABEL } from '../../domain/orderStatus';
import { StatusBadge } from '../ui/StatusBadge';
import { SelectField } from '../ui/Field';
import { useApp } from '../../context/AppContext';
import { usePermissions } from '../../hooks/usePermissions';
import { openWhatsApp } from '../../utils/whatsapp';
import { useConfirmedReset } from '../../hooks/useConfirmedReset';
import {
  Calendar,
  DollarSign,
  MessageCircle,
  Settings,
  Share2,
  Clock,
  CheckCircle2,
  Phone,
  FileText,
  RotateCcw,
  Sparkles,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

export const MoreModule: React.FC = () => {
  const {
    orders,
    payments,
    clients,
    instruments,
    currentRole,
    setActiveOrderId,
    triggerHaptic,
    showToast,
  } = useApp();
  const permissions = usePermissions();
  const confirmAndReset = useConfirmedReset();

  const [subSection, setSubSection] = useState<'agenda' | 'financeiro' | 'mensagens' | 'config'>(
    'agenda'
  );

  // Seções restritas caem na agenda quando o papel não tem acesso
  const isSubSectionAllowed =
    (subSection !== 'financeiro' || permissions.canAccessFinancials) &&
    (subSection !== 'config' || permissions.canAccessConfig);
  const activeSubSection = isSubSectionAllowed ? subSection : 'agenda';

  // Agenda Filter
  const [agendaFilter, setAgendaFilter] = useState<'hoje' | 'semana' | 'todos'>('semana');

  // WhatsApp Message Templates
  const [selectedTemplateOrder, setSelectedTemplateOrder] = useState<string>(orders[0]?.id || '');
  const activeOrder = orders.find((o) => o.id === selectedTemplateOrder) || orders[0];
  const orderClient = clients.find((c) => c.id === activeOrder?.clientId);
  const orderInst = instruments.find((i) => i.id === activeOrder?.instrumentId);

  // Mês corrente (AAAA-MM) e agenda calculados dos dados, sem números fixos.
  const today = todayDate();
  const month = summaryOf(payments, today.slice(0, 7));
  const agenda = agendaOrders(orders, agendaFilter, today);

  const getTemplateMessage = (type: 'entrada' | 'orcamento' | 'pronto') => {
    if (!activeOrder) return '';
    const name = orderClient?.name || 'Cliente';
    const instName = `${orderInst?.brand || ''} ${orderInst?.model || 'Instrumento'}`;
    const token = activeOrder.clientTrackingToken;

    switch (type) {
      case 'entrada':
        return `Olá ${name}! Seu instrumento (${instName}) deu entrada na Oficina Luthier com a OS #${activeOrder.orderNumber}. Você pode acompanhar o andamento e fotos pelo link:\n${portalUrl(token)}`;
      case 'orcamento':
        return `Olá ${name}! O orçamento técnico da OS #${activeOrder.orderNumber} (${instName}) está pronto para sua aprovação.${
          permissions.canViewFinancialTotals ? ` Total: ${formatBRL(activeOrder.totalAmount)}.` : ''
        } Acesse para aprovar em 1 toque:\n${portalUrl(token)}`;
      case 'pronto':
        return `Boas notícias, ${name}! Seu ${instName} (OS #${activeOrder.orderNumber}) está pronto, regulado e higienizado para retirada na bancada! Aguardamos sua visita.`;
    }
  };

  const handleSendWhatsApp = (text: string) => {
    triggerHaptic();
    if (!openWhatsApp(orderClient?.phone, text)) {
      showToast({ title: 'Cliente sem telefone cadastrado', type: 'warning' });
    }
  };

  const handleCopyText = (text: string) => {
    triggerHaptic();
    navigator.clipboard?.writeText(text);
    showToast({
      title: 'Mensagem copiada!',
      description: 'Pronta para colar em qualquer canal.',
      type: 'success',
    });
  };

  const navItems = [
    { id: 'agenda' as const, label: 'Agenda', icon: Calendar },
    ...(permissions.canAccessFinancials
      ? [{ id: 'financeiro' as const, label: 'Financeiro', icon: DollarSign }]
      : []),
    { id: 'mensagens' as const, label: 'Mensagens', icon: MessageCircle },
    ...(permissions.canAccessConfig
      ? [{ id: 'config' as const, label: 'Config', icon: Settings }]
      : []),
  ];

  return (
    <div className="space-y-4 pb-24 max-w-4xl mx-auto">
      {/* Section Header with role context */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-bold text-white">
            {currentRole === 'luthier' ? 'Central de Gestão & Oficina (Admin)' : 'Recepção · Prazos & Mensagens'}
          </h2>
          <p className="text-[11px] text-stone-400">
            {currentRole === 'luthier'
              ? 'Acesso total a relatórios financeiros, agenda, avisos e configurações'
              : 'Agenda de entregas e modelos de notificação para o balcão'}
          </p>
        </div>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
          currentRole === 'luthier'
            ? 'bg-amber-950 text-amber-300 border border-amber-800'
            : 'bg-sky-950 text-sky-300 border border-sky-800'
        }`}>
          {currentRole === 'luthier' ? 'Admin' : 'Balcão'}
        </span>
      </div>

      {/* Sub-navigation tabs */}
      <div role="tablist" aria-label="Seções de Mais" className={`grid gap-1.5 bg-stone-900 p-1 rounded-2xl border border-stone-800 ${
        navItems.length === 2 ? 'grid-cols-2' : 'grid-cols-4'
      }`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSubSection === item.id;
          return (
            <button role="tab"
 aria-selected={isActive}
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic();
                setSubSection(item.id);
              }}
              className={`py-2 px-1 rounded-xl text-xs font-semibold flex flex-col items-center gap-1 transition-all ${
                isActive
                  ? 'bg-amber-950 text-amber-200 border border-amber-800/80 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. AGENDA MODULE */}
      {activeSubSection === 'agenda' && (
        <div className="space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
              Prazos de Entrega e Retiradas
            </span>
            <div className="flex gap-1">
              {(['hoje', 'semana', 'todos'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={agendaFilter === f}
                  onClick={() => setAgendaFilter(f)}
                  className={`min-h-11 px-3 rounded-lg text-xs font-semibold capitalize border ${
                    agendaFilter === f
                      ? 'bg-amber-600 text-stone-950 border-amber-500'
                      : 'bg-stone-900 border-stone-800 text-stone-400'
                  }`}
                >
                  {AGENDA_FILTER_LABEL[f]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {agenda.length === 0 && (
              <p className="p-4 text-center text-sm text-stone-400">Nenhuma OS com prazo nesse período.</p>
            )}
            {agenda.map((ord) => {
              const isOverdue = ord.estimatedDeliveryDate < today;
              const inst = instruments.find((i) => i.id === ord.instrumentId);
              const client = clients.find((c) => c.id === ord.clientId);
              return (
                <button type="button"
                  key={ord.id}
                  onClick={() => {
                    triggerHaptic();
                    setActiveOrderId(ord.id);
                  }}
                  className="w-full text-left p-3.5 rounded-2xl bg-stone-900 border border-stone-800 hover:border-amber-600/60 cursor-pointer flex items-center justify-between gap-3 shadow-md transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-950 text-amber-400 border border-amber-800 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold uppercase leading-none">
                        {shortMonth(ord.estimatedDeliveryDate)}
                      </span>
                      <span className="text-sm font-black font-mono leading-tight">
                        {Number(ord.estimatedDeliveryDate.slice(8, 10))}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-white truncate">
                          {inst?.brand} {inst?.model}
                        </span>
                        <span className="font-mono text-[10px] text-amber-400">
                          OS #{ord.orderNumber}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400 truncate mt-0.5">
                        {client?.name} · {ord.reportedIssue}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <StatusBadge status={ord.status} />
                    {isOverdue && (
                      <span className="text-[11px] font-bold text-rose-300">Atrasada</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. FINANCEIRO MODULE (Exclusive for Luthier/Dono) */}
      {activeSubSection === 'financeiro' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Revenue Card */}
          <div className="p-4 rounded-3xl bg-stone-900 border border-stone-800 shadow-xl space-y-3">
            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
              Receitas Realizadas (Mês Atual)
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black font-mono text-white">
                {formatBRL(month.total)}
              </span>
              <span className="text-xs text-stone-400">
                {month.count} pagamento{month.count === 1 ? '' : 's'} no mês
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-800 text-xs">
              <div>
                <span className="text-[10px] text-stone-400 block">Ticket médio por pagamento</span>
                <span className="font-mono font-bold text-stone-200">
                  {month.count ? formatBRL(month.averageTicket) : '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-stone-400 block">Forma Mais Usada</span>
                <span className="font-bold text-amber-400">
                  {month.topMethod
                    ? `${PAYMENT_METHOD_LABEL[month.topMethod.method]} (${month.topMethod.share}%)`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Payments List */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">
              Últimos Pagamentos Recebidos
            </span>
            <div className="space-y-2">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-stone-900 border border-stone-800 flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">{p.clientName}</span>
                      <span className="font-mono text-[10px] text-stone-400">
                        {p.receiptNumber}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      {p.instrumentDescription} · OS #{p.orderNumber}
                    </p>
                    <span className="text-[10px] text-stone-400">{formatDateTime(p.date)}</span>
                  </div>

                  <div className="text-right">
                    <span className="font-mono text-sm font-black text-emerald-400">
                      {formatBRL(p.amount)}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-stone-400 block mt-0.5">
                      {PAYMENT_METHOD_LABEL[p.method]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. MENSAGENS WHATSAPP MODULE */}
      {activeSubSection === 'mensagens' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Pick Order */}
          <div className="space-y-1.5">
            <SelectField label="Selecione a Ordem de Serviço para Notificar:"
              value={selectedTemplateOrder}
              onChange={(e) => setSelectedTemplateOrder(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white"
            >
              {orders.map((ord) => {
                const c = clients.find((cl) => cl.id === ord.clientId);
                const i = instruments.find((it) => it.id === ord.instrumentId);
                return (
                  <option key={ord.id} value={ord.id}>
                    OS #{ord.orderNumber} - {c?.name} ({i?.brand} {i?.model})
                  </option>
                );
              })}
            </SelectField>
          </div>

          {/* Pre-made Templates */}
          <div className="space-y-3">
            {[
              {
                id: 'entrada' as const,
                title: '1. Aviso de Entrada do Instrumento',
                desc: 'Com link do portal de acompanhamento para o músico.',
              },
              {
                id: 'orcamento' as const,
                title: '2. Envio de Orçamento Pronto',
                desc: 'Com link para aprovação em 1 toque no celular.',
              },
              {
                id: 'pronto' as const,
                title: '3. Instrumento Pronto para Retirada',
                desc: 'Avisa que a regulagem terminou e pode buscar na bancada.',
              },
            ].map((tmpl) => {
              const text = getTemplateMessage(tmpl.id);
              return (
                <div
                  key={tmpl.id}
                  className="p-3.5 rounded-2xl bg-stone-900 border border-stone-800 space-y-2.5"
                >
                  <div>
                    <h4 className="text-xs font-bold text-white">{tmpl.title}</h4>
                    <p className="text-[11px] text-stone-400">{tmpl.desc}</p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-stone-950 border border-stone-800 font-mono text-[11px] text-stone-300 whitespace-pre-line">
                    {text}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText(text)}
                      className="flex-1 py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold"
                    >
                      Copiar Texto
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendWhatsApp(text)}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Enviar no WhatsApp
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. CONFIGURAÇÕES MODULE */}
      {activeSubSection === 'config' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="p-4 rounded-3xl bg-stone-900 border border-stone-800 space-y-3">
            <h3 className="font-bold text-sm text-white">Dados da Oficina</h3>
            <div className="space-y-2 text-xs text-stone-300">
              <p>
                <strong className="text-stone-400">Nome:</strong> Luthieria Artesanal & Oficina de Cordas
              </p>
              <p>
                <strong className="text-stone-400">Responsável Técnico:</strong> Armando Luthier (20 anos de bancada)
              </p>
              <p>
                <strong className="text-stone-400">Endereço:</strong> Rua Harmonia, Pinheiros - São Paulo, SP
              </p>
              <p>
                <strong className="text-stone-400">Armazenamento:</strong> Neste aparelho (localStorage); sincronização com servidor ainda não implementada
              </p>
            </div>
          </div>

          <div className="p-4 rounded-3xl bg-stone-900 border border-stone-800 space-y-2">
            <h3 className="font-bold text-sm text-white">Demonstração & Testes</h3>
            <p className="text-xs text-stone-400">
              Caso queira reiniciar o banco de dados com os dados padrão originais:
            </p>
            {permissions.canResetDemoData && (
            <button
              type="button"
              onClick={() => void confirmAndReset()}
              className="py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-400 text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Restaurar Dados Iniciais
            </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
