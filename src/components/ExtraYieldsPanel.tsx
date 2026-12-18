import React, { useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Landmark,
  Lock,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  EXTRA_YIELD_MIN_BALANCE_KZ,
  EXTRA_YIELD_PLANS,
  OFFICIAL_BANK_ACCOUNTS,
} from '../data/seedData';
import { ExtraYieldPlanId, ExtraYieldRecord } from '../types';
import { formatDatePt, formatDateTimePt, formatKz } from '../utils/format';
import { ReceiptProofUploader } from './ReceiptProofUploader';

export const ExtraYieldsPanel: React.FC = () => {
  const {
    state,
    currentUser,
    platformStatus,
    getCreatorFinancials,
    createExtraYield,
    settleExtraYield,
  } = usePlatform();

  const [selectedPlanId, setSelectedPlanId] = useState<ExtraYieldPlanId>('plano_15d');
  const [amountInput, setAmountInput] = useState('2000');
  const [fundingMethod, setFundingMethod] =
    useState<ExtraYieldRecord['fundingMethod']>('Saldo da Carteira KLASSORA');
  const [reference, setReference] = useState(
    () => `RND-${Math.floor(100000 + Math.random() * 899999)}`
  );
  const [proofUrl, setProofUrl] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!currentUser) return null;

  const extraYieldsEnabled = platformStatus.extraYieldsEnabled !== false;

  const financials = getCreatorFinancials(currentUser.id);
  const walletBalanceKz = Math.max(0, Math.round(financials.availableBalanceKz));
  const meetsMinBalance = walletBalanceKz >= EXTRA_YIELD_MIN_BALANCE_KZ;
  const selectedPlan =
    EXTRA_YIELD_PLANS.find((p) => p.id === selectedPlanId) || EXTRA_YIELD_PLANS[0];

  const sanitizedDigits = amountInput.replace(/[^\d]/g, '');
  const parsedPrincipalKz = sanitizedDigits
    ? Math.min(100_000_000, Math.max(0, Number(sanitizedDigits) || 0))
    : 0;
  const previewBonusKz =
    parsedPrincipalKz > 0 ? Math.round(parsedPrincipalKz * selectedPlan.bonusRate) : 0;
  const previewTotalReturnKz = parsedPrincipalKz + previewBonusKz;
  const previewMaturityIso = new Date(
    Date.now() + selectedPlan.termDays * 86_400_000
  ).toISOString();

  const myYields = state.extraYields.filter((y) => y.userId === currentUser.id);
  const activeYields = myYields.filter((y) => y.status === 'active' || y.status === 'paused');
  const pendingTotalReturnKz = activeYields.reduce((acc, y) => acc + y.totalReturnKz, 0);

  const handleCopy = async (value: string, key: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(value);
      }
    } catch {
      // Fallback ignored if clipboard denied
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!extraYieldsEnabled && currentUser.role !== 'main_admin') {
      setFeedback({
        ok: false,
        text:
          platformStatus.extraYieldsPausedReason ||
          'Os novos pedidos de Rendimentos Extras estão temporariamente suspensos pelo Administrador Principal.',
      });
      return;
    }

    if (!meetsMinBalance) {
      setFeedback({
        ok: false,
        text: `Para ativar Rendimentos Extras é obrigatório ter saldo disponível mínimo de ${formatKz(EXTRA_YIELD_MIN_BALANCE_KZ)} na sua carteira (saldo atual: ${formatKz(walletBalanceKz)}). Faça um depósito primeiro.`,
      });
      return;
    }

    if (parsedPrincipalKz < EXTRA_YIELD_MIN_BALANCE_KZ) {
      setFeedback({
        ok: false,
        text: `O valor mínimo para ativar em Rendimentos Extras é de ${formatKz(EXTRA_YIELD_MIN_BALANCE_KZ)}.`,
      });
      return;
    }

    if (
      fundingMethod === 'Saldo da Carteira KLASSORA' &&
      walletBalanceKz < parsedPrincipalKz
    ) {
      setFeedback({
        ok: false,
        text: `Saldo insuficiente na carteira (${formatKz(walletBalanceKz)}). Reduza o valor ou selecione transferência bancária com comprovativo.`,
      });
      return;
    }

    if (fundingMethod !== 'Saldo da Carteira KLASSORA' && !proofUrl) {
      setFeedback({
        ok: false,
        text: 'Anexe o comprovativo da transferência bancária antes de submeter o pedido ao Administrador Principal.',
      });
      return;
    }

    setBusy(true);
    try {
      const res = await createExtraYield({
        planId: selectedPlan.id,
        principalKz: parsedPrincipalKz,
        fundingMethod,
        reference:
          fundingMethod === 'Saldo da Carteira KLASSORA'
            ? `CART-RND-${Math.floor(10000 + Math.random() * 89999)}`
            : reference.trim(),
        proofUrl: fundingMethod === 'Saldo da Carteira KLASSORA' ? undefined : proofUrl,
        proofFileName:
          fundingMethod === 'Saldo da Carteira KLASSORA' ? undefined : proofFileName,
        notes: notes.trim() || undefined,
      });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setNotes('');
        setProofUrl('');
        setProofFileName('');
        setReference(`RND-${Math.floor(100000 + Math.random() * 899999)}`);
      }
    } catch {
      setFeedback({
        ok: false,
        text: 'Não foi possível submeter o pedido de Rendimento Extra neste momento. Tente novamente.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleManualClaim = async (yieldId: string) => {
    setSettlingId(yieldId);
    setFeedback(null);
    try {
      const res = await settleExtraYield(yieldId);
      setFeedback({ ok: res.ok, text: res.message });
    } finally {
      setSettlingId(null);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <TrendingUp className="w-5 h-5 text-[#0F766E]" />
            <span>Rendimentos Extras · Ativação Mediante Aprovação</span>
          </div>
          <p className="text-xs text-slate-600 max-w-3xl">
            Disponível para contas com <strong>saldo mínimo de 2.000 Kz</strong>. O seu pedido é analisado e aprovado pelo{' '}
            <strong>Administrador Principal</strong> antes de ficar cativo: 2.000 Kz em{' '}
            <strong>15 dias aumenta +500 Kz (2.500 Kz)</strong> e em{' '}
            <strong>30 dias aumenta +1.000 Kz (3.000 Kz)</strong>.
          </p>
        </div>
        <span className="text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg self-start sm:self-auto whitespace-nowrap">
          Carteira Digital: {formatKz(walletBalanceKz)}
        </span>
      </div>

      {!extraYieldsEnabled && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
          <strong>Rendimentos Extras em Pausa Administrativa:</strong>{' '}
          {platformStatus.extraYieldsPausedReason ||
            'O Administrador Principal suspendeu temporariamente novas ativações de Rendimentos Extras.'}
        </div>
      )}

      {!meetsMinBalance && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
          <p className="font-bold">
            Requisito mínimo não atingido: saldo mínimo de {formatKz(EXTRA_YIELD_MIN_BALANCE_KZ)} na carteira
          </p>
          <p>
            O seu saldo disponível atual é <strong>{formatKz(walletBalanceKz)}</strong>. Faça primeiro um depósito na área{' '}
            <strong>Depósito</strong> do seu perfil para atingir pelo menos {formatKz(EXTRA_YIELD_MIN_BALANCE_KZ)} e poder solicitar Rendimento Extra.
          </p>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
            <Lock className="w-3.5 h-3.5" />
            <span>Valor Atualmente Cativo</span>
          </div>
          <p className="text-xl font-bold text-amber-950 tabular-nums">
            {formatKz(financials.lockedYieldKz)}
          </p>
          <p className="text-[11px] text-amber-800">
            {activeYields.length} plano(s) ativo(s) ou em curso
          </p>
        </div>

        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Previsão a Receber (Ativos)</span>
          </div>
          <p className="text-xl font-bold text-[#0F766E] tabular-nums">
            {formatKz(pendingTotalReturnKz)}
          </p>
          <p className="text-[11px] text-emerald-800">
            Entrada automática na carteira digital ao vencer
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Coins className="w-3.5 h-3.5" />
            <span>Total Já Creditado</span>
          </div>
          <p className="text-xl font-bold text-slate-900 tabular-nums">
            {formatKz(financials.maturedYieldReturnKz)}
          </p>
          <p className="text-[11px] text-slate-500">
            Acréscimos ganhos: +{formatKz(financials.maturedYieldBonusKz)}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 text-white space-y-1">
          <p className="text-xs text-slate-300">Exemplo com 2.000 Kz</p>
          <p className="text-lg font-bold text-emerald-300 tabular-nums">
            15d: +500 · 30d: +1.000 Kz
          </p>
          <p className="text-[11px] text-slate-300">
            Ativado apenas após aprovação do Admin Principal
          </p>
        </div>
      </div>

      {/* Plan Selection */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
          1. Escolha o Prazo Combinado de Rendimento Extra
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {EXTRA_YIELD_PLANS.map((plan) => {
            const active = selectedPlanId === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => {
                  setSelectedPlanId(plan.id);
                  setFeedback(null);
                }}
                className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'border-[#0F766E] bg-emerald-50/60 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{plan.name}</span>
                    {plan.id === 'plano_30d' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0F766E] text-white">
                        Popular
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[#0F766E]">{plan.multiplierLabel}</p>
                </div>
                <div className="pt-2 border-t border-slate-200/80 space-y-1">
                  <p className="text-[11px] text-slate-600 leading-relaxed">{plan.description}</p>
                  <p className="text-xs font-semibold text-slate-900 tabular-nums">
                    Ex: {formatKz(plan.examplePrincipalKz)} → {formatKz(plan.exampleTotalKz)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Application Form */}
      <form
        onSubmit={handleCreate}
        noValidate
        className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#0F766E]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                2. Solicitar Ativação no {selectedPlan.name}
              </h3>
              <p className="text-xs text-slate-600">
                Saldo e aplicação mínimos: 2.000 Kz · O plano entra em curso após aprovação do Administrador Principal.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[2000, 5000, 10000, 25000, 50000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setAmountInput(String(val));
                  setFeedback(null);
                }}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                  parsedPrincipalKz === val
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'text-[#0F766E] bg-white hover:bg-emerald-50 border-slate-300'
                }`}
              >
                {formatKz(val)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="extra-yield-amount"
                className="block text-xs font-medium text-slate-700"
              >
                Valor a Pagar / Cativar (Kz)
              </label>
              {parsedPrincipalKz > 0 && (
                <span className="text-[11px] font-mono font-semibold text-[#0F766E] tabular-nums">
                  {formatKz(parsedPrincipalKz)}
                </span>
              )}
            </div>
            <input
              id="extra-yield-amount"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={amountInput}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/[^\d]/g, '').slice(0, 9);
                setAmountInput(digitsOnly);
                setFeedback(null);
              }}
              placeholder="Ex: 2000"
              className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </div>

          <div>
            <label
              htmlFor="extra-yield-method"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Forma de Pagamento
            </label>
            <select
              id="extra-yield-method"
              value={fundingMethod}
              onChange={(e) =>
                setFundingMethod(e.target.value as ExtraYieldRecord['fundingMethod'])
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
            >
              <option value="Multicaixa Express">Multicaixa Express</option>
              <option value="Transferência Bancária IBAN">Transferência Bancária IBAN</option>
              <option value="Saldo da Carteira KLASSORA">
                Saldo da Carteira KLASSORA ({formatKz(walletBalanceKz)})
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="extra-yield-ref"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              {fundingMethod === 'Saldo da Carteira KLASSORA'
                ? 'Origem do Valor Cativo'
                : 'Referência de Pagamento'}
            </label>
            {fundingMethod === 'Saldo da Carteira KLASSORA' ? (
              <input
                id="extra-yield-ref"
                type="text"
                disabled
                value={`Cativar da Carteira (${formatKz(parsedPrincipalKz)})`}
                className="w-full px-3 py-2.5 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-600"
              />
            ) : (
              <input
                id="extra-yield-ref"
                type="text"
                value={reference}
                onChange={(e) => {
                  setReference(e.target.value);
                  setFeedback(null);
                }}
                placeholder="Ex: RND-2026-10492"
                className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="extra-yield-notes"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Observação (opcional)
          </label>
          <input
            id="extra-yield-notes"
            type="text"
            maxLength={250}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Reserva mensal para compra de novos cursos"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
          />
        </div>

        {/* Live Calculation Summary */}
        <div className="bg-white border border-emerald-200 rounded-xl p-4 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-slate-500">Valor Cativo Agora</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
              {formatKz(parsedPrincipalKz)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
            <p className="text-amber-800">Prazo Combinado</p>
            <p className="text-sm font-bold text-amber-950 tabular-nums mt-0.5">
              {selectedPlan.termDays} dias
            </p>
            <p className="text-[11px] text-amber-800 mt-0.5">
              Vence em {formatDatePt(previewMaturityIso)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <p className="text-emerald-800">Acréscimo no Vencimento</p>
            <p className="text-sm font-bold text-[#0F766E] tabular-nums mt-0.5">
              +{formatKz(previewBonusKz)}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-900 text-white">
            <p className="text-slate-300">Recebe Automaticamente na Carteira</p>
            <p className="text-sm font-bold text-emerald-300 tabular-nums mt-0.5">
              {formatKz(previewTotalReturnKz)}
            </p>
          </div>
        </div>

        {fundingMethod !== 'Saldo da Carteira KLASSORA' && (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Landmark className="w-4 h-4 text-[#0F766E]" />
                <span>
                  Contas Oficiais para Pagamento · Titular: {OFFICIAL_BANK_ACCOUNTS.accountHolder}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {OFFICIAL_BANK_ACCOUNTS.accounts.map((acc) => (
                  <div
                    key={acc.shortName}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <p className="font-bold text-slate-900">{acc.shortName}</p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 font-mono truncate">IBAN: {acc.iban}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.iban, `yield-iban-${acc.shortName}`)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline shrink-0 cursor-pointer"
                      >
                        {copiedKey === `yield-iban-${acc.shortName}` ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <ReceiptProofUploader
                ownerId={currentUser.id}
                proofUrl={proofUrl}
                proofFileName={proofFileName}
                onChange={({ proofUrl: nextUrl, proofFileName: nextName }) => {
                  setProofUrl(nextUrl);
                  setProofFileName(nextName);
                  setFeedback(null);
                }}
                label="Comprovativo de Transferência Bancária (Obrigatório)"
                helperText="O comprovativo é analisado pelo Administrador Principal antes de ativar o Rendimento Extra."
              />
            </div>
          </>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy || !meetsMinBalance || (!extraYieldsEnabled && currentUser.role !== 'main_admin')}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>
              {busy ? 'A enviar pedido...' : 'Submeter Pedido para Aprovação Admin'}
            </span>
          </button>
        </div>

        {feedback && (
          <div
            className={`p-3.5 rounded-lg text-xs border ${
              feedback.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </form>

      {/* Personal Extra Yields History */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900">
            Meus Rendimentos Extras ({myYields.length})
          </h4>
          <span className="text-[11px] text-slate-500">
            Crédito automático na carteira digital após o vencimento
          </span>
        </div>

        {myYields.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Ainda não ativou nenhum plano de Rendimentos Extras. Escolha um plano acima para cativar
            um valor e receber com acréscimo no final do prazo combinado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Plano / Referência</th>
                  <th className="py-2.5 px-3">Pagamento</th>
                  <th className="py-2.5 px-3 text-right">Cativado</th>
                  <th className="py-2.5 px-3 text-right">Acréscimo</th>
                  <th className="py-2.5 px-3 text-right">Total a Receber</th>
                  <th className="py-2.5 px-3">Prazo / Vencimento</th>
                  <th className="py-2.5 px-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {myYields.map((y) => {
                  const nowMs = Date.now();
                  const startMs = new Date(y.approvedAt || y.createdAt).getTime();
                  const endMs = new Date(y.maturityAt).getTime();
                  const totalSpan = Math.max(1, endMs - startMs);
                  const pct =
                    y.status === 'matured'
                      ? 100
                      : y.status === 'active'
                      ? Math.min(100, Math.max(5, Math.round(((nowMs - startMs) / totalSpan) * 100)))
                      : 0;
                  const daysLeft = Math.max(0, Math.ceil((endMs - nowMs) / 86_400_000));
                  const isDue = y.status === 'active' && nowMs >= endMs;

                  return (
                    <tr key={y.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900 block">{y.planName}</span>
                        <span className="text-[11px] font-mono text-slate-500">{y.reference}</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{y.fundingMethod}</td>
                      <td className="py-2.5 px-3 text-right font-medium text-slate-900 tabular-nums">
                        {formatKz(y.principalKz)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#0F766E] tabular-nums">
                        +{formatKz(y.bonusKz)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatKz(y.totalReturnKz)}
                      </td>
                      <td className="py-2.5 px-3 min-w-[160px]">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                            <span>
                              {y.status === 'pending_approval'
                                ? `${y.termDays} dias (após aprovação)`
                                : formatDatePt(y.maturityAt)}
                            </span>
                            <span>
                              {y.status === 'matured'
                                ? 'Concluído'
                                : y.status === 'pending_approval'
                                ? 'Aguarda'
                                : y.status === 'paused'
                                ? 'Pausado'
                                : y.status === 'rejected'
                                ? 'Rejeitado'
                                : y.status === 'cancelled'
                                ? 'Cancelado'
                                : isDue
                                ? 'Vencido'
                                : `Faltam ${daysLeft}d`}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                y.status === 'matured'
                                  ? 'bg-[#0F766E]'
                                  : y.status === 'rejected' || y.status === 'cancelled'
                                  ? 'bg-red-400'
                                  : 'bg-amber-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {y.status === 'matured' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-emerald-50 text-[#0F766E] border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              Na Carteira {y.creditedAt ? `(${formatDateTimePt(y.creditedAt)})` : ''}
                            </span>
                          </span>
                        ) : y.status === 'pending_approval' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Aguarda Aprovação Admin
                          </span>
                        ) : y.status === 'paused' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-300">
                            Pausado pelo Admin
                          </span>
                        ) : y.status === 'rejected' || y.status === 'cancelled' ? (
                          <div>
                            <span className="inline-flex items-center px-2 py-1 rounded text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                              {y.status === 'rejected' ? 'Rejeitado' : 'Cancelado pelo Admin'}
                            </span>
                            {(y.rejectionReason || y.adminNotes) && (
                              <span className="block text-[11px] text-red-700 mt-0.5 max-w-[180px] whitespace-normal">
                                {y.rejectionReason || y.adminNotes}
                              </span>
                            )}
                          </div>
                        ) : isDue ? (
                          <button
                            type="button"
                            disabled={settlingId === y.id}
                            onClick={() => handleManualClaim(y.id)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded cursor-pointer"
                          >
                            {settlingId === y.id ? 'A creditar...' : 'Creditar Agora'}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            <Lock className="w-3 h-3" />
                            <span>Valor Cativo</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
