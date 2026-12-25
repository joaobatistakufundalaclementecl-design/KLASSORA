import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Landmark,
  MessageCircle,
  Wallet,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  OFFICIAL_BANK_ACCOUNTS,
  OFFICIAL_PLATFORM_PHONE,
  OFFICIAL_PLATFORM_PHONE_RAW,
} from '../data/seedData';
import { formatKz } from '../utils/format';
import { ReceiptProofUploader } from './ReceiptProofUploader';

interface CheckoutModalProps {
  itemTitle: string;
  itemType: 'course' | 'book' | 'virtual_room' | 'virtual_room_fee' | 'virtual_room_class_fee';
  sellerName: string;
  priceKz: number;
  onConfirm: (
    paymentMethod: string,
    paymentReference: string,
    proof?: { proofUrl?: string; proofFileName?: string }
  ) => Promise<{ ok: boolean; message: string }>;
  onClose: () => void;
}

const WALLET_PAYMENT_METHOD = 'Saldo da Carteira KLASSORA';

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  itemTitle,
  itemType,
  sellerName,
  priceKz,
  onConfirm,
  onClose,
}) => {
  const { currentUser, getCreatorFinancials } = usePlatform();
  const walletBalanceKz = currentUser
    ? Math.max(0, Math.round(getCreatorFinancials(currentUser.id).availableBalanceKz))
    : 0;
  const canPayWithWallet = walletBalanceKz >= priceKz;

  const [method, setMethod] = useState(() =>
    canPayWithWallet ? WALLET_PAYMENT_METHOD : 'Transferência Bancária (Registo Fase 1)'
  );
  const [reference, setReference] = useState(() =>
    canPayWithWallet
      ? `CART-${Math.floor(100000 + Math.random() * 899999)}`
      : `REF-${Math.floor(100000 + Math.random() * 899999)}`
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [proofUrl, setProofUrl] = useState('');
  const [proofFileName, setProofFileName] = useState('');

  const isPlatformFee =
    itemType === 'virtual_room_fee' || itemType === 'virtual_room_class_fee';
  const commission = isPlatformFee ? priceKz : Math.round(priceKz * 0.2);
  const net = isPlatformFee ? 0 : priceKz - commission;
  const isWalletSelected = method === WALLET_PAYMENT_METHOD;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, submitting]);

  const handleCopy = async (value: string, key: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error('Clipboard API indisponível');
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

  const handleMethodChange = (nextMethod: string) => {
    setMethod(nextMethod);
    setError('');
    if (nextMethod === WALLET_PAYMENT_METHOD) {
      if (!reference.startsWith('CART-')) {
        setReference(`CART-${Math.floor(100000 + Math.random() * 899999)}`);
      }
    } else if (reference.startsWith('CART-')) {
      setReference(`REF-${Math.floor(100000 + Math.random() * 899999)}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isWalletSelected && !canPayWithWallet) {
      setError(
        `Saldo insuficiente na carteira (${formatKz(walletBalanceKz)}). Faça um depósito na sua área "Depósito" no perfil ou escolha transferência bancária.`
      );
      return;
    }
    if (!isWalletSelected && !proofUrl) {
      setError(
        'É obrigatório anexar o comprovativo da transferência bancária antes de submeter a compra para análise do Administrador Principal.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await onConfirm(
        method,
        reference,
        !isWalletSelected ? { proofUrl, proofFileName } : undefined
      );
      if (!res.ok) {
        setError(res.message);
        return;
      }
      onClose();
    } catch {
      setError('Não foi possível concluir a compra neste momento. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappReceiptText = encodeURIComponent(
    `Olá KLASSORA! Efetuei o pagamento de ${formatKz(priceKz)} (${itemTitle}) com a referência ${reference}.`
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar Compra"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="bg-white w-full max-w-lg max-h-[90vh] flex flex-col rounded-xl border border-slate-200 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              aria-label="Voltar à página anterior"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar</span>
            </button>
            <div className="flex items-center gap-2 text-sm sm:text-base font-semibold text-slate-900 truncate">
              <CreditCard className="w-4 h-4 sm:w-5 sm:h-5 text-[#0F766E] shrink-0" />
              <span className="truncate">
                {itemType === 'course'
                  ? 'Inscrição e Compra de Curso'
                  : itemType === 'virtual_room'
                  ? 'Pacote Avançado — Sala Virtual'
                  : itemType === 'virtual_room_fee'
                  ? 'Ativar Pacote da Sala Virtual (Formador)'
                  : itemType === 'virtual_room_class_fee'
                  ? 'Pagar 1 Aula Ao Vivo (Formador)'
                  : 'Compra de Livro'}
              </span>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-60 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <p className="text-xs text-slate-500">
              {itemType === 'course'
                ? 'Curso selecionado'
                : itemType === 'virtual_room'
                ? 'Lugar na Sala Virtual (Aprofundamento Ao Vivo, Áudio, Vídeo e Chat Único)'
                : itemType === 'virtual_room_fee'
                ? 'Pacote de Sala Virtual para Formador (ativa a sala para inscrições)'
                : itemType === 'virtual_room_class_fee'
                ? 'Crédito de 1 Aula Ao Vivo na Sala Virtual (debitado ao iniciar a aula)'
                : 'Livro selecionado'}{' '}
              · {sellerName}
            </p>
            <p className="text-base font-semibold text-slate-900">{itemTitle}</p>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm">
              <span className="text-slate-600">Total a pagar</span>
              <span className="text-lg font-bold text-[#0F766E] tabular-nums">{formatKz(priceKz)}</span>
            </div>
            {isPlatformFee ? (
              <p className="text-xs text-slate-500 tabular-nums">
                Taxa de serviço KLASSORA: 100% ({formatKz(priceKz)}) revertida para a plataforma para infraestrutura da Sala Virtual.
              </p>
            ) : (
              <p className="text-xs text-slate-500 tabular-nums">
                Repartição transparente: 80% ({formatKz(net)}) para o autor/formador · 20% ({formatKz(commission)}) comissão KLASSORA.
              </p>
            )}
          </div>

          {/* Wallet Balance Option Card */}
          <div
            className={`border rounded-lg p-4 space-y-2 ${
              canPayWithWallet
                ? 'bg-emerald-50/80 border-emerald-300'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Wallet className="w-4 h-4 text-[#0F766E]" />
                <span>Pagar com Saldo da Carteira (Depósito)</span>
              </div>
              <span className="text-xs font-bold text-[#0F766E] tabular-nums">
                Disponível: {formatKz(walletBalanceKz)}
              </span>
            </div>
            {canPayWithWallet ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-emerald-900">
                  Saldo restante após compra:{' '}
                  <strong className="tabular-nums">{formatKz(walletBalanceKz - priceKz)}</strong>
                </span>
                {!isWalletSelected && (
                  <button
                    type="button"
                    onClick={() => handleMethodChange(WALLET_PAYMENT_METHOD)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-md cursor-pointer self-start sm:self-auto"
                  >
                    Usar Saldo da Carteira
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Saldo insuficiente na carteira (faltam{' '}
                <strong className="tabular-nums">{formatKz(Math.max(0, priceKz - walletBalanceKz))}</strong>).
                Pode carregar saldo na área <strong>Depósito</strong> do seu perfil ou pagar por transferência bancária abaixo.
              </p>
            )}
          </div>

          {/* Payment Method Select */}
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Método de pagamento
              </label>
              <select
                value={method}
                onChange={(e) => handleMethodChange(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              >
                <option value={WALLET_PAYMENT_METHOD}>
                  Saldo da Carteira KLASSORA ({formatKz(walletBalanceKz)})
                </option>
                <option value="Transferência Bancária (Registo Fase 1)">
                  Transferência Bancária IBAN (Registo Fase 1)
                </option>
                <option value="Referência Manual (Fase 1)">
                  Referência de Pagamento Manual (Fase 1)
                </option>
                <option value="Depósito Presencial / Comprovativo">
                  Comprovativo de Depósito Direto
                </option>
              </select>
            </div>

            {!isWalletSelected && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Número de Referência / Comprovativo
                </label>
                <input
                  type="text"
                  required
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Ex: REF-BFA-10294"
                  className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
            )}
          </div>

          {/* Official Platform Bank Accounts (shown when bank transfer / manual is selected) */}
          {!isWalletSelected && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Landmark className="w-4 h-4 text-[#0F766E]" />
                <span>Contas Bancárias Oficiais da Plataforma</span>
              </div>
              <p className="text-xs text-slate-700">
                Titular: <strong>{OFFICIAL_BANK_ACCOUNTS.accountHolder}</strong>
              </p>
              <div className="space-y-2">
                {OFFICIAL_BANK_ACCOUNTS.accounts.map((acc) => (
                  <div
                    key={acc.shortName}
                    className="bg-white border border-emerald-200/80 rounded-lg p-3 space-y-1.5"
                  >
                    <p className="text-xs font-bold text-slate-900">{acc.shortName}</p>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        Conta: <strong className="font-mono text-slate-900">{acc.accountNumber}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.accountNumber, `ck-acc-${acc.shortName}`)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer shrink-0"
                      >
                        {copiedKey === `ck-acc-${acc.shortName}` ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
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
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 truncate">
                        IBAN: <strong className="font-mono text-slate-900">{acc.iban}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.iban, `ck-iban-${acc.shortName}`)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer shrink-0"
                      >
                        {copiedKey === `ck-iban-${acc.shortName}` ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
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
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-600">
                  WhatsApp oficial para suporte:
                </span>
                <a
                  href={`https://wa.me/${OFFICIAL_PLATFORM_PHONE_RAW}?text=${whatsappReceiptText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{OFFICIAL_PLATFORM_PHONE}</span>
                </a>
              </div>
            </div>
          )}

          {!isWalletSelected && currentUser && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <ReceiptProofUploader
                ownerId={currentUser.id}
                proofUrl={proofUrl}
                proofFileName={proofFileName}
                onChange={({ proofUrl: nextUrl, proofFileName: nextName }) => {
                  setProofUrl(nextUrl);
                  setProofFileName(nextName);
                  setError('');
                }}
                label="Comprovativo de Transferência Bancária (Obrigatório)"
                helperText="O comprovativo é enviado diretamente para análise do Administrador Principal. O produto só fica disponível após pagamento e aprovação."
              />
            </div>
          )}

          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
            <strong>Liberação após aprovação:</strong>{' '}
            {isPlatformFee
              ? 'O pacote ou crédito de aula ao vivo na Sala Virtual só fica ativo na sua conta após a validação do pagamento e aprovação pelo '
              : 'Qualquer vídeo-aula, curso, livro ou entrada em sala virtual comprada na plataforma só é disponibilizada na sua conta após a validação do pagamento e aprovação pelo '}
            <strong>Administrador Principal</strong>.
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar</span>
            </button>
            <button
              type="submit"
              disabled={submitting || (isWalletSelected && !canPayWithWallet)}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[40px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submitting
                  ? 'A submeter...'
                  : isWalletSelected
                  ? 'Pagar com Saldo e Submeter'
                  : 'Submeter Pagamento para Aprovação'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
