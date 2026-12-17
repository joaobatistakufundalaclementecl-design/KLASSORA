import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Calculator,
  CheckCircle2,
  Lock,
  Shield,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  OFFICIAL_BANK_ACCOUNTS,
  OFFICIAL_PLATFORM_PHONE,
  OFFICIAL_PLATFORM_PHONE_RAW,
  WITHDRAWAL_ADMIN_FEE_RATE,
} from '../data/seedData';
import { WithdrawalRecord } from '../types';
import { formatDateTimePt, formatKz } from '../utils/format';

interface WalletPhase2CardProps {
  availableBalanceKz?: number;
}

export const WalletPhase2Card: React.FC<WalletPhase2CardProps> = ({
  availableBalanceKz = 0,
}) => {
  const {
    state,
    currentUser,
    updateSecondPassword,
    verifyUserPasswordWithStrike,
    requestWithdrawal,
  } = usePlatform();

  // Withdrawal flow state
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<WithdrawalRecord['method']>('Multicaixa Express');
  const [destination, setDestination] = useState(currentUser?.phone || '');
  const [reviewing, setReviewing] = useState(false);
  const [withdrawPin, setWithdrawPin] = useState('');
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawMsg, setWithdrawMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Security PIN form state
  const [currentPin, setCurrentPin] = useState('');
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  if (!currentUser) return null;

  const hasExistingPin = Boolean(currentUser.secondPassword);
  const balanceBeforeKz = Math.max(0, Math.round(availableBalanceKz));
  const parsedGrossKz = Math.max(0, Math.round(Number(amountInput) || 0));
  const isAmountValid = parsedGrossKz >= 100 && parsedGrossKz <= balanceBeforeKz;

  const previewAdminFeeKz =
    parsedGrossKz > 0 ? Math.round(parsedGrossKz * WITHDRAWAL_ADMIN_FEE_RATE) : 0;
  const previewNetKz = Math.max(0, parsedGrossKz - previewAdminFeeKz);
  const previewRemainingKz = Math.max(0, balanceBeforeKz - parsedGrossKz);

  const myWithdrawals = state.withdrawals.filter((w) => w.userId === currentUser.id);

  const applyQuickPercent = (pct: number) => {
    if (balanceBeforeKz < 100) return;
    const computed = pct === 1 ? balanceBeforeKz : Math.round(balanceBeforeKz * pct);
    setAmountInput(String(Math.max(100, Math.min(balanceBeforeKz, computed))));
    setReviewing(false);
    setWithdrawMsg(null);
  };

  const handleProceedToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawMsg(null);
    if (balanceBeforeKz < 100) {
      setWithdrawMsg({
        ok: false,
        text: 'Não possui saldo disponível suficiente na plataforma (mínimo 100 Kz) para efetuar levantamento.',
      });
      return;
    }
    if (parsedGrossKz < 100) {
      setWithdrawMsg({
        ok: false,
        text: 'Introduza um valor igual ou superior a 100 Kz para levantar.',
      });
      return;
    }
    if (parsedGrossKz > balanceBeforeKz) {
      setWithdrawMsg({
        ok: false,
        text: `O valor pedido (${formatKz(parsedGrossKz)}) ultrapassa o seu saldo disponível (${formatKz(balanceBeforeKz)}).`,
      });
      return;
    }
    if (destination.trim().length < 4) {
      setWithdrawMsg({
        ok: false,
        text: 'Indique o número Multicaixa Express ou o IBAN de destino.',
      });
      return;
    }
    setWithdrawPin('');
    setReviewing(true);
  };

  const handleConfirmWithdrawal = async () => {
    setWithdrawMsg(null);
    setWithdrawBusy(true);

    if (hasExistingPin) {
      const check = await verifyUserPasswordWithStrike(
        withdrawPin,
        `Confirmação de levantamento de ${formatKz(parsedGrossKz)}`
      );
      if (!check.ok) {
        setWithdrawBusy(false);
        setWithdrawPin('');
        setWithdrawMsg({ ok: false, text: check.message });
        return;
      }
    }

    const res = await requestWithdrawal({
      amountKz: parsedGrossKz,
      method,
      destination: destination.trim(),
    });
    setWithdrawBusy(false);
    setWithdrawMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setReviewing(false);
      setAmountInput('');
      setWithdrawPin('');
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    if (hasExistingPin) {
      const check = await verifyUserPasswordWithStrike(
        currentPin,
        'Alteração da palavra-passe de segurança na carteira/perfil'
      );
      if (!check.ok) {
        setSaving(false);
        setCurrentPin('');
        setMsg({ ok: false, text: check.message });
        return;
      }
    }
    const res = await updateSecondPassword(pin, hasExistingPin ? currentPin : undefined);
    setSaving(false);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCurrentPin('');
      setPin('');
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Wallet className="w-5 h-5 text-[#0F766E]" />
            <span>Carteira Digital e Levantamentos KLASSORA</span>
          </div>
          <p className="text-xs text-slate-600">
            Consulte o seu saldo disponível, veja o cálculo automático da taxa administrativa de 20% e do valor restante antes de confirmar o levantamento.
          </p>
        </div>
        <span className="text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg self-start sm:self-auto">
          Taxa Adm. Automática: 20%
        </span>
      </div>

      {/* Wallet KPI Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Saldo Atual Disponível na Conta</p>
          <p className="text-xl font-bold text-[#0F766E] tabular-nums">
            {formatKz(balanceBeforeKz)}
          </p>
          <p className="text-xs text-slate-500">Disponível para levantamento imediato</p>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Regra Automática de Levantamento</p>
          <p className="text-sm font-semibold text-slate-900 tabular-nums">
            Taxa administrativa automática: 20%
          </p>
          <p className="text-xs text-slate-500">
            Mín: 100 Kz · O saldo restante é mostrado antes da confirmação
          </p>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Canais de Receção</p>
          <p className="text-sm font-semibold text-slate-900">Multicaixa Express & IBAN</p>
          <p className="text-xs text-slate-500">
            {myWithdrawals.length} levantamento(s) efetuado(s)
          </p>
        </div>
      </div>

      {/* Automatic Withdrawal Calculator & Confirmation Flow */}
      <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowDownToLine className="w-5 h-5 text-[#0F766E]" />
            <h3 className="text-sm font-bold text-slate-900">
              Solicitar Levantamento com Cálculo Automático
            </h3>
          </div>
          {balanceBeforeKz >= 100 && !reviewing && (
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '25%', pct: 0.25 },
                { label: '50%', pct: 0.5 },
                { label: '75%', pct: 0.75 },
                { label: 'Tudo (100%)', pct: 1 },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => applyQuickPercent(btn.pct)}
                  className="px-2.5 py-1 text-xs font-semibold text-[#0F766E] bg-white hover:bg-emerald-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {!reviewing ? (
          <form onSubmit={handleProceedToReview} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Valor a Levantar (Kz)
                </label>
                <input
                  type="number"
                  min={100}
                  max={Math.max(100, balanceBeforeKz)}
                  step={1}
                  disabled={balanceBeforeKz < 100}
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setWithdrawMsg(null);
                  }}
                  placeholder={balanceBeforeKz >= 100 ? `Ex: ${Math.min(5000, balanceBeforeKz)}` : 'Sem saldo disponível'}
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E] disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Método de Receção
                </label>
                <select
                  value={method}
                  disabled={balanceBeforeKz < 100}
                  onChange={(e) => {
                    const next = e.target.value as WithdrawalRecord['method'];
                    setMethod(next);
                    if (next === 'Multicaixa Express' && !destination && currentUser.phone) {
                      setDestination(currentUser.phone);
                    }
                  }}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E] disabled:bg-slate-100"
                >
                  <option value="Multicaixa Express">Multicaixa Express</option>
                  <option value="Transferência Bancária IBAN">Transferência Bancária IBAN</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {method === 'Multicaixa Express' ? 'Número Multicaixa Express' : 'IBAN de Destino'}
                </label>
                <input
                  type="text"
                  required
                  disabled={balanceBeforeKz < 100}
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder={
                    method === 'Multicaixa Express' ? '+244 9XX XXX XXX' : 'AO06 0000 ...'
                  }
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E] disabled:bg-slate-100"
                />
              </div>
            </div>

            {/* Automatic Real-Time Breakdown */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Calculator className="w-4 h-4 text-[#0F766E]" />
                <span>Simulação Automática Antes da Confirmação</span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-slate-500">Valor Solicitado</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                    {formatKz(parsedGrossKz)}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-amber-800">Taxa Adm. Automática (20%)</p>
                  <p className="text-sm font-bold text-amber-900 tabular-nums mt-0.5">
                    -{formatKz(previewAdminFeeKz)}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="text-emerald-800">Valor Líquido a Receber (80%)</p>
                  <p className="text-sm font-bold text-[#0F766E] tabular-nums mt-0.5">
                    {formatKz(previewNetKz)}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-slate-500">Valor que Restará na Conta</p>
                  <p
                    className={`text-sm font-bold tabular-nums mt-0.5 ${
                      parsedGrossKz > balanceBeforeKz ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {parsedGrossKz > balanceBeforeKz
                      ? 'Saldo insuficiente'
                      : formatKz(previewRemainingKz)}
                  </p>
                </div>
              </div>
            </div>

            {balanceBeforeKz < 100 && (
              <p className="text-xs text-slate-500">
                Quando tiver saldo disponível na sua conta (a partir de 100 Kz), poderá levantar aqui com cálculo automático da taxa administrativa de 20% e do saldo restante.
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!isAmountValid || destination.trim().length < 4}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>Rever Resumo e Confirmar Levantamento</span>
              </button>
            </div>
          </form>
        ) : (
          /* Mandatory Pre-Confirmation Review Summary */
          <div className="bg-white border-2 border-[#0F766E] rounded-xl p-5 space-y-4">
            <div className="flex items-start gap-3 border-b border-slate-200 pb-3">
              <ShieldAlert className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-slate-900">
                  Confirmação Obrigatória de Levantamento
                </h4>
                <p className="text-xs text-slate-600">
                  Verifique atentamente a taxa administrativa automática de 20% descontada e o valor que restará na sua conta antes de confirmar.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600">Saldo atual antes do levantamento:</span>
                <strong className="text-slate-900 tabular-nums">{formatKz(balanceBeforeKz)}</strong>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600">Valor solicitado do levantamento:</span>
                <strong className="text-slate-900 tabular-nums">{formatKz(parsedGrossKz)}</strong>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between">
                <span className="text-amber-900 font-medium">
                  Taxa administrativa automática (20%):
                </span>
                <strong className="text-amber-950 tabular-nums">-{formatKz(previewAdminFeeKz)}</strong>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <span className="text-emerald-900 font-medium">Valor líquido que irá receber:</span>
                <strong className="text-[#0F766E] text-sm tabular-nums">{formatKz(previewNetKz)}</strong>
              </div>
              <div className="sm:col-span-2 p-3.5 rounded-lg bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="font-medium">Valor que restou na sua conta após este levantamento:</span>
                <strong className="text-base text-emerald-300 tabular-nums">
                  {formatKz(previewRemainingKz)}
                </strong>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
              Destino de receção: <strong className="text-slate-900">{method}</strong> ·{' '}
              <span className="font-mono text-slate-900">{destination}</span>
            </div>

            {hasExistingPin && (
              <div className="pt-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Confirme com a sua Palavra-Passe de Segurança
                </label>
                <input
                  type="password"
                  value={withdrawPin}
                  onChange={(e) => setWithdrawPin(e.target.value)}
                  placeholder="Introduza o seu PIN de proteção"
                  className="w-full sm:max-w-xs px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={withdrawBusy}
                onClick={() => {
                  setReviewing(false);
                  setWithdrawPin('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Voltar e Alterar Valor
              </button>
              <button
                type="button"
                disabled={withdrawBusy || (hasExistingPin && !withdrawPin.trim())}
                onClick={handleConfirmWithdrawal}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {withdrawBusy ? 'A processar...' : 'Confirmar Levantamento Agora'}
                </span>
              </button>
            </div>
          </div>
        )}

        {withdrawMsg && (
          <div
            className={`p-3.5 rounded-lg text-xs border ${
              withdrawMsg.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {withdrawMsg.text}
          </div>
        )}
      </div>

      {/* Personal Withdrawal History */}
      {myWithdrawals.length > 0 && (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900">
              Meus Levantamentos e Taxas Aplicadas ({myWithdrawals.length})
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Referência</th>
                  <th className="py-2.5 px-3">Método / Destino</th>
                  <th className="py-2.5 px-3">Data</th>
                  <th className="py-2.5 px-3 text-right">Pedido</th>
                  <th className="py-2.5 px-3 text-right">Taxa Adm. (20%)</th>
                  <th className="py-2.5 px-3 text-right">Recebido (80%)</th>
                  <th className="py-2.5 px-3 text-right">Saldo Restante</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {myWithdrawals.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {w.reference}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      <span className="font-medium text-slate-900">{w.method}</span>
                      <span className="block text-[11px] font-mono text-slate-500">
                        {w.destination}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTimePt(w.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-900 tabular-nums">
                      {formatKz(w.grossAmountKz)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-amber-800 tabular-nums">
                      -{formatKz(w.adminFeeKz)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#0F766E] tabular-nums">
                      {formatKz(w.netAmountKz)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-800 tabular-nums">
                      {formatKz(w.remainingBalanceKz)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
        <p className="font-semibold text-slate-900">
          Contas Bancárias Oficiais da Plataforma · Titular: {OFFICIAL_BANK_ACCOUNTS.accountHolder}
        </p>
        <p className="font-mono">
          BFA: {OFFICIAL_BANK_ACCOUNTS.accounts[0].accountNumber} (IBAN {OFFICIAL_BANK_ACCOUNTS.accounts[0].iban}) · BIC:{' '}
          {OFFICIAL_BANK_ACCOUNTS.accounts[1].accountNumber} (IBAN {OFFICIAL_BANK_ACCOUNTS.accounts[1].iban})
        </p>
        <p>
          Suporte financeiro / WhatsApp oficial:{' '}
          <a
            href={`https://wa.me/${OFFICIAL_PLATFORM_PHONE_RAW}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#0F766E] hover:underline"
          >
            {OFFICIAL_PLATFORM_PHONE}
          </a>
        </p>
      </div>

      {/* Second Password Setup */}
      <form
        onSubmit={handleSavePin}
        className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className={hasExistingPin ? 'md:col-span-4 space-y-1' : 'md:col-span-7 space-y-1'}>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Shield className="w-4 h-4 text-[#0F766E]" />
            <span>Palavra-Passe de Segurança e Proteção</span>
          </div>
          <p className="text-xs text-slate-600">
            Protege o acesso à conta e levantamentos (2 erros consecutivos suspendem automaticamente por tentativa de golpe). Estado:{' '}
            <strong>{hasExistingPin ? 'Ativa' : 'Ainda não definida'}</strong>.
          </p>
        </div>

        {hasExistingPin && (
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Palavra-Passe Atual
            </label>
            <input
              type="password"
              required
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              placeholder="PIN atual"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </div>
        )}

        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            {hasExistingPin ? 'Nova Palavra-Passe' : 'Definir Palavra-Passe'}
          </label>
          <input
            type="password"
            minLength={4}
            required
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Mín. 4 dígitos/caract."
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
          />
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{saving ? 'A guardar...' : 'Guardar'}</span>
          </button>
        </div>
      </form>

      {msg && (
        <div
          className={`p-3 rounded-lg text-xs border ${
            msg.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
};
