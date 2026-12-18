import React, { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Landmark,
  Lock,
  PlusCircle,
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
import { DepositRecord, WithdrawalRecord } from '../types';
import { formatDateTimePt, formatKz } from '../utils/format';
import { ReceiptProofUploader } from './ReceiptProofUploader';

interface WalletPhase2CardProps {
  availableBalanceKz?: number;
  initialSection?: 'deposit' | 'withdraw';
}

export const WalletPhase2Card: React.FC<WalletPhase2CardProps> = ({
  availableBalanceKz = 0,
  initialSection = 'deposit',
}) => {
  const {
    state,
    currentUser,
    updateSecondPassword,
    verifyUserPasswordWithStrike,
    requestWithdrawal,
    createDeposit,
    getCreatorFinancials,
  } = usePlatform();

  const [activeSection, setActiveSection] = useState<'deposit' | 'withdraw'>(initialSection);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Deposit flow state
  const [depositAmountInput, setDepositAmountInput] = useState('');
  const [depositMethod, setDepositMethod] =
    useState<DepositRecord['method']>('Multicaixa Express');
  const [depositRef, setDepositRef] = useState(
    () => `DEP-${Math.floor(100000 + Math.random() * 899999)}`
  );
  const [depositNotes, setDepositNotes] = useState('');
  const [depositProofUrl, setDepositProofUrl] = useState('');
  const [depositProofFileName, setDepositProofFileName] = useState('');
  const [depositBusy, setDepositBusy] = useState(false);
  const [depositMsg, setDepositMsg] = useState<{ ok: boolean; text: string } | null>(null);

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
  const financials = getCreatorFinancials(currentUser.id);
  const balanceBeforeKz = Math.max(0, Math.round(availableBalanceKz ?? financials.availableBalanceKz));

  // Deposit parsed figures
  const depositDigits = depositAmountInput.replace(/[^\d]/g, '');
  const parsedDepositKz = depositDigits
    ? Math.min(100_000_000, Math.max(0, Number(depositDigits) || 0))
    : 0;
  const previewBalanceAfterDepositKz = balanceBeforeKz + parsedDepositKz;

  // Withdrawal parsed figures
  const sanitizedDigits = amountInput.replace(/[^\d]/g, '');
  const parsedGrossKz = sanitizedDigits
    ? Math.min(100_000_000, Math.max(0, Number(sanitizedDigits) || 0))
    : 0;

  const previewAdminFeeKz =
    parsedGrossKz > 0 ? Math.round(parsedGrossKz * WITHDRAWAL_ADMIN_FEE_RATE) : 0;
  const previewNetKz = Math.max(0, parsedGrossKz - previewAdminFeeKz);
  const previewRemainingKz = Math.max(0, balanceBeforeKz - parsedGrossKz);
  const exceedsBalance = parsedGrossKz > balanceBeforeKz;

  const myWithdrawals = state.withdrawals.filter((w) => w.userId === currentUser.id);
  const myDeposits = state.deposits.filter((d) => d.userId === currentUser.id);

  const handleCopy = async (value: string, key: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error('Clipboard indisponível');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const handleSubmitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDepositMsg(null);

    if (parsedDepositKz < 100) {
      setDepositMsg({
        ok: false,
        text: 'Introduza um valor de depósito igual ou superior a 100 Kz.',
      });
      return;
    }
    if (depositRef.trim().length < 4) {
      setDepositMsg({
        ok: false,
        text: 'Indique o número de referência do depósito (mínimo 4 caracteres).',
      });
      return;
    }
    if (!depositProofUrl) {
      setDepositMsg({
        ok: false,
        text: 'É obrigatório anexar o comprovativo de transferência bancária ou Multicaixa para análise do Administrador Principal.',
      });
      return;
    }

    setDepositBusy(true);
    try {
      const res = await createDeposit({
        amountKz: parsedDepositKz,
        method: depositMethod,
        reference: depositRef.trim(),
        proofUrl: depositProofUrl,
        proofFileName: depositProofFileName,
        notes: depositNotes.trim() || undefined,
      });
      setDepositMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setDepositAmountInput('');
        setDepositNotes('');
        setDepositProofUrl('');
        setDepositProofFileName('');
        setDepositRef(`DEP-${Math.floor(100000 + Math.random() * 899999)}`);
      }
    } catch (err) {
      setDepositMsg({
        ok: false,
        text:
          err instanceof Error && err.message
            ? 'Não foi possível registar o depósito neste momento. Tente novamente.'
            : 'Erro ao registar o depósito.',
      });
    } finally {
      setDepositBusy(false);
    }
  };

  const applyQuickPercent = (pct: number) => {
    if (balanceBeforeKz < 100) return;
    const computed = pct === 1 ? balanceBeforeKz : Math.round(balanceBeforeKz * pct);
    setAmountInput(String(Math.max(100, Math.min(balanceBeforeKz, computed))));
    setReviewing(false);
    setWithdrawMsg(null);
  };

  const applySimulationAmount = (amount: number) => {
    setAmountInput(String(amount));
    setReviewing(false);
    setWithdrawMsg(null);
  };

  const handleProceedToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawMsg(null);
    if (balanceBeforeKz < 100) {
      setWithdrawMsg({
        ok: false,
        text: `O cálculo automático da taxa administrativa de 20% funciona para simulação, mas o seu saldo disponível atual é ${formatKz(balanceBeforeKz)} (mínimo de 100 Kz para efetuar levantamento real). Assim que tiver vendas confirmadas ou saldo disponível, poderá concluir o levantamento.`,
      });
      return;
    }
    if (parsedGrossKz < 100) {
      setWithdrawMsg({
        ok: false,
        text: 'Introduza um valor igual ou superior a 100 Kz no espaço de levantamento.',
      });
      return;
    }
    if (parsedGrossKz > balanceBeforeKz) {
      setWithdrawMsg({
        ok: false,
        text: `O valor pedido (${formatKz(parsedGrossKz)}) ultrapassa o seu saldo disponível (${formatKz(balanceBeforeKz)}). Reduza o valor ou clique em "Tudo (100%)".`,
      });
      return;
    }
    if (destination.trim().length < 4) {
      setWithdrawMsg({
        ok: false,
        text: 'Indique o número Multicaixa Express ou o IBAN de destino antes de avançar.',
      });
      return;
    }
    setWithdrawPin('');
    setReviewing(true);
  };

  const handleConfirmWithdrawal = async () => {
    setWithdrawMsg(null);
    setWithdrawBusy(true);

    try {
      if (hasExistingPin) {
        const check = await verifyUserPasswordWithStrike(
          withdrawPin,
          `Confirmação de levantamento de ${formatKz(parsedGrossKz)}`
        );
        if (!check.ok) {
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
      setWithdrawMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setReviewing(false);
        setAmountInput('');
        setWithdrawPin('');
      }
    } catch (err) {
      setWithdrawMsg({
        ok: false,
        text:
          err instanceof Error && err.message
            ? 'Não foi possível concluir o levantamento neste momento. Verifique a sua ligação e tente novamente.'
            : 'Erro ao processar o pedido de levantamento.',
      });
    } finally {
      setWithdrawBusy(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      if (hasExistingPin) {
        const check = await verifyUserPasswordWithStrike(
          currentPin,
          'Alteração da palavra-passe de segurança na carteira/perfil'
        );
        if (!check.ok) {
          setCurrentPin('');
          setMsg({ ok: false, text: check.message });
          return;
        }
      }
      const res = await updateSecondPassword(pin, hasExistingPin ? currentPin : undefined);
      setMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        setCurrentPin('');
        setPin('');
      }
    } catch {
      setMsg({
        ok: false,
        text: 'Não foi possível guardar a palavra-passe de segurança. Tente novamente.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Wallet className="w-5 h-5 text-[#0F766E]" />
            <span>Carteira KLASSORA · Depósito e Levantamento</span>
          </div>
          <p className="text-xs text-slate-600">
            Faça depósitos para carregar a sua carteira e comprar cursos ou livros na plataforma, ou efetue levantamentos com cálculo automático da taxa administrativa (20%).
          </p>
        </div>
        <span className="text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg self-start sm:self-auto">
          Saldo: {formatKz(balanceBeforeKz)}
        </span>
      </div>

      {/* Wallet KPI Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-lg bg-emerald-50/60 border border-emerald-200 space-y-1">
          <p className="text-xs text-emerald-900 font-medium">Saldo Disponível na Carteira</p>
          <p className="text-xl font-bold text-[#0F766E] tabular-nums">
            {formatKz(balanceBeforeKz)}
          </p>
          <p className="text-xs text-slate-600">
            Pronto para comprar cursos/livros ou levantar
          </p>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Total Depositado na Conta</p>
          <p className="text-xl font-bold text-slate-900 tabular-nums">
            {formatKz(financials.depositedKz)}
          </p>
          <p className="text-xs text-slate-500">
            {myDeposits.length} depósito(s) · Usado em compras: {formatKz(financials.walletSpentKz)}
          </p>
        </div>

        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-xs text-slate-500">Regra de Levantamentos</p>
          <p className="text-sm font-semibold text-slate-900 tabular-nums">
            Taxa administrativa automática: 20%
          </p>
          <p className="text-xs text-slate-500">
            {myWithdrawals.length} levantamento(s) · Sem taxa em depósitos/compras
          </p>
        </div>
      </div>

      {/* Mode Switcher: Depósito vs Levantamento */}
      <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveSection('deposit')}
          className={`inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer ${
            activeSection === 'deposit'
              ? 'bg-[#0F766E] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white/70'
          }`}
        >
          <PlusCircle className="w-4 h-4" />
          <span>Depósito</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('withdraw')}
          className={`inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer ${
            activeSection === 'withdraw'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-700 hover:bg-white/70'
          }`}
        >
          <ArrowDownToLine className="w-4 h-4" />
          <span>Levantamento</span>
        </button>
      </div>

      {/* AREA: DEPÓSITO */}
      {activeSection === 'deposit' && (
        <div className="space-y-5">
          <div className="p-5 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ArrowUpFromLine className="w-5 h-5 text-[#0F766E]" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Depósito na Carteira KLASSORA
                  </h3>
                  <p className="text-xs text-slate-600">
                    Adicione saldo à sua conta para comprar qualquer curso ou livro diretamente na plataforma.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[2500, 5000, 10000, 25000, 50000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setDepositAmountInput(String(val));
                      setDepositMsg(null);
                    }}
                    className="px-2.5 py-1 text-xs font-semibold text-[#0F766E] bg-white hover:bg-emerald-50 border border-emerald-300 rounded-md cursor-pointer"
                  >
                    +{formatKz(val)}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmitDeposit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="wallet-deposit-amount"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Valor a Depositar (Kz)
                    </label>
                    {parsedDepositKz > 0 && (
                      <span className="text-[11px] font-mono font-semibold text-[#0F766E] tabular-nums">
                        {formatKz(parsedDepositKz)}
                      </span>
                    )}
                  </div>
                  <input
                    id="wallet-deposit-amount"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={depositAmountInput}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/[^\d]/g, '').slice(0, 9);
                      setDepositAmountInput(digitsOnly);
                      setDepositMsg(null);
                    }}
                    placeholder="Ex: 15000"
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wallet-deposit-method"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Método de Depósito
                  </label>
                  <select
                    id="wallet-deposit-method"
                    value={depositMethod}
                    onChange={(e) =>
                      setDepositMethod(e.target.value as DepositRecord['method'])
                    }
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  >
                    <option value="Multicaixa Express">Multicaixa Express</option>
                    <option value="Transferência Bancária IBAN">Transferência Bancária IBAN</option>
                    <option value="Depósito Presencial / Comprovativo">
                      Depósito Presencial / Comprovativo
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="wallet-deposit-ref"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Referência / Comprovativo
                  </label>
                  <input
                    id="wallet-deposit-ref"
                    type="text"
                    value={depositRef}
                    onChange={(e) => {
                      setDepositRef(e.target.value);
                      setDepositMsg(null);
                    }}
                    placeholder="Ex: DEP-2026-10492"
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="wallet-deposit-notes"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Observação / Banco de Origem (opcional)
                </label>
                <input
                  id="wallet-deposit-notes"
                  type="text"
                  maxLength={250}
                  value={depositNotes}
                  onChange={(e) => setDepositNotes(e.target.value)}
                  placeholder="Ex: Transferência BFA para compra de cursos e livros"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              {/* Deposit Preview */}
              <div className="bg-white border border-emerald-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-slate-500">Saldo Atual na Carteira</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                    {formatKz(balanceBeforeKz)}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="text-emerald-800">Valor do Depósito (Sem Taxa)</p>
                  <p className="text-sm font-bold text-[#0F766E] tabular-nums mt-0.5">
                    +{formatKz(parsedDepositKz)}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-900 text-white">
                  <p className="text-slate-300">Saldo Previsto Após Aprovação</p>
                  <p className="text-sm font-bold text-emerald-300 tabular-nums mt-0.5">
                    {formatKz(previewBalanceAfterDepositKz)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <ReceiptProofUploader
                  ownerId={currentUser.id}
                  proofUrl={depositProofUrl}
                  proofFileName={depositProofFileName}
                  onChange={({ proofUrl: nextUrl, proofFileName: nextName }) => {
                    setDepositProofUrl(nextUrl);
                    setDepositProofFileName(nextName);
                    setDepositMsg(null);
                  }}
                  label="Comprovativo de Transferência / Depósito (Obrigatório)"
                  helperText="Envie a foto ou PDF do talão de transferência. O comprovativo cai diretamente no painel do Administrador Principal para aprovação antes do saldo ficar disponível."
                />
              </div>

              {/* Official Bank Details for Transfer */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Landmark className="w-4 h-4 text-[#0F766E]" />
                  <span>
                    Contas Bancárias Oficiais para Depósito · Titular:{' '}
                    {OFFICIAL_BANK_ACCOUNTS.accountHolder}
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
                        <span className="text-slate-600 font-mono truncate">
                          Conta: {acc.accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(acc.accountNumber, `dep-acc-${acc.shortName}`)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline shrink-0 cursor-pointer"
                        >
                          {copiedKey === `dep-acc-${acc.shortName}` ? (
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
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600 font-mono truncate">IBAN: {acc.iban}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(acc.iban, `dep-iban-${acc.shortName}`)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline shrink-0 cursor-pointer"
                        >
                          {copiedKey === `dep-iban-${acc.shortName}` ? (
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

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={depositBusy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>
                    {depositBusy
                      ? 'A enviar comprovativo...'
                      : 'Enviar Depósito e Comprovativo para Aprovação'}
                  </span>
                </button>
              </div>
            </form>

            {depositMsg && (
              <div
                className={`p-3.5 rounded-lg text-xs border ${
                  depositMsg.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {depositMsg.text}
              </div>
            )}
          </div>

          {myDeposits.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                <h4 className="text-xs font-bold text-slate-900">
                  Meus Depósitos Submetidos ({myDeposits.length})
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <th className="py-2.5 px-3">Referência</th>
                      <th className="py-2.5 px-3">Método</th>
                      <th className="py-2.5 px-3">Data</th>
                      <th className="py-2.5 px-3">Estado</th>
                      <th className="py-2.5 px-3 text-right">Depositado</th>
                      <th className="py-2.5 px-3 text-right">Saldo Após</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {myDeposits.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {d.reference}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {d.method}
                          {d.proofFileName && (
                            <span className="block text-[11px] text-slate-500">
                              Anexo: {d.proofFileName}
                            </span>
                          )}
                          {d.notes && (
                            <span className="block text-[11px] text-slate-500">{d.notes}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTimePt(d.createdAt)}
                        </td>
                        <td className="py-2.5 px-3">
                          {d.status === 'confirmed' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-[#0F766E] border border-emerald-200">
                              Confirmado
                            </span>
                          ) : d.status === 'rejected' ? (
                            <div>
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                                Rejeitado
                              </span>
                              {d.rejectionReason && (
                                <span className="block text-[11px] text-red-700 mt-0.5">
                                  {d.rejectionReason}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              Aguarda Admin
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#0F766E] tabular-nums">
                          +{formatKz(d.amountKz)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-800 tabular-nums">
                          {d.status === 'confirmed' ? formatKz(d.balanceAfterKz) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AREA: LEVANTAMENTO */}
      {activeSection === 'withdraw' && (
        <div className="space-y-5">
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ArrowDownToLine className="w-5 h-5 text-[#0F766E]" />
                <h3 className="text-sm font-bold text-slate-900">
                  Solicitar Levantamento com Cálculo Automático
                </h3>
              </div>
              {!reviewing && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {balanceBeforeKz >= 100
                    ? [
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
                      ))
                    : [5000, 10000, 25000].map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => applySimulationAmount(sample)}
                          className="px-2.5 py-1 text-xs font-semibold text-[#0F766E] bg-white hover:bg-emerald-50 border border-slate-300 rounded-md cursor-pointer"
                        >
                          Simular {formatKz(sample)}
                        </button>
                      ))}
                </div>
              )}
            </div>

            {!reviewing ? (
              <form onSubmit={handleProceedToReview} noValidate className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label
                        htmlFor="wallet-withdraw-amount"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Valor a Levantar (Kz)
                      </label>
                      {parsedGrossKz > 0 && (
                        <span className="text-[11px] font-mono font-semibold text-[#0F766E] tabular-nums">
                          {formatKz(parsedGrossKz)}
                        </span>
                      )}
                    </div>
                    <input
                      id="wallet-withdraw-amount"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={amountInput}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/[^\d]/g, '').slice(0, 9);
                        setAmountInput(digitsOnly);
                        setWithdrawMsg(null);
                      }}
                      placeholder={
                        balanceBeforeKz >= 100 ? `Ex: ${Math.min(5000, balanceBeforeKz)}` : 'Ex: 10000'
                      }
                      className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="wallet-withdraw-method"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Método de Receção
                    </label>
                    <select
                      id="wallet-withdraw-method"
                      value={method}
                      onChange={(e) => {
                        const next = e.target.value as WithdrawalRecord['method'];
                        setMethod(next);
                        if (next === 'Multicaixa Express' && !destination && currentUser.phone) {
                          setDestination(currentUser.phone);
                        }
                      }}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                    >
                      <option value="Multicaixa Express">Multicaixa Express</option>
                      <option value="Transferência Bancária IBAN">Transferência Bancária IBAN</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="wallet-withdraw-dest"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {method === 'Multicaixa Express' ? 'Número Multicaixa Express' : 'IBAN de Destino'}
                    </label>
                    <input
                      id="wallet-withdraw-dest"
                      type="text"
                      value={destination}
                      onChange={(e) => {
                        setDestination(e.target.value);
                        setWithdrawMsg(null);
                      }}
                      placeholder={
                        method === 'Multicaixa Express' ? '+244 9XX XXX XXX' : 'AO06 0000 ...'
                      }
                      className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                </div>

                {/* Automatic Real-Time Breakdown */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      <Calculator className="w-4 h-4 text-[#0F766E]" />
                      <span>Cálculo Automático da Taxa Administrativa (20%) Antes da Confirmação</span>
                    </div>
                    {parsedGrossKz > 0 && exceedsBalance && (
                      <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                        Modo simulação (saldo disponível: {formatKz(balanceBeforeKz)})
                      </span>
                    )}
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
                          exceedsBalance ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {exceedsBalance
                          ? `Faltam ${formatKz(parsedGrossKz - balanceBeforeKz)}`
                          : formatKz(previewRemainingKz)}
                      </p>
                    </div>
                  </div>
                </div>

                {balanceBeforeKz < 100 && (
                  <p className="text-xs text-slate-500">
                    Pode escrever qualquer valor acima ou clicar nos botões de simulação para calcular a taxa administrativa de 20%. O levantamento real fica disponível assim que o seu saldo atingir 100 Kz.
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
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
