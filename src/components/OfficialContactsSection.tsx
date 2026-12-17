import React, { useState } from 'react';
import { Check, Copy, Flag, Landmark, Mail, MessageCircle, Phone, QrCode, Send } from 'lucide-react';
import {
  OFFICIAL_BANK_ACCOUNTS,
  OFFICIAL_CHANNELS,
  OFFICIAL_PLATFORM_PHONE,
  OFFICIAL_PLATFORM_PHONE_RAW,
  OFFICIAL_PLATFORM_URL,
} from '../data/seedData';
import { usePlatform } from '../context/PlatformContext';
import { PlatformQRCode } from './PlatformQRCode';

interface OfficialContactsSectionProps {
  onRequireAuth: () => void;
}

export const OfficialContactsSection: React.FC<OfficialContactsSectionProps> = ({
  onRequireAuth,
}) => {
  const { currentUser, submitComplaint } = usePlatform();
  const [targetType, setTargetType] = useState<'platform' | 'course' | 'book' | 'user'>('platform');
  const [targetTitle, setTargetTitle] = useState('');
  const [description, setDescription] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const directPlatformUrl =
    typeof window !== 'undefined' &&
    !window.location.hostname.includes('ais-dev-') &&
    !window.location.hostname.includes('ais-pre-') &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
      ? window.location.origin
      : OFFICIAL_PLATFORM_URL;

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
    }, 2200);
  };

  const handleComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const res = await submitComplaint({
      targetType,
      targetTitle: targetTitle || 'Atendimento Geral KLASSORA',
      description,
    });
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setTargetTitle('');
      setDescription('');
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-[#0F766E]">Comunicação e Apoio ao Utilizador</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Canais Oficiais e Contas Bancárias KLASSORA
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            Fale diretamente com a nossa equipa através das redes oficiais ligadas ao número{' '}
            <strong className="text-slate-900 font-mono">{OFFICIAL_PLATFORM_PHONE}</strong> ou consulte
            as contas bancárias oficiais da plataforma.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={`https://wa.me/${OFFICIAL_PLATFORM_PHONE_RAW}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp ({OFFICIAL_PLATFORM_PHONE})</span>
          </a>
          <a
            href={`tel:${OFFICIAL_PLATFORM_PHONE.replace(/\s+/g, '')}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <Phone className="w-4 h-4 text-[#0F766E]" />
            <span>Ligar Agora</span>
          </a>
          <button
            type="button"
            onClick={() => handleCopy(OFFICIAL_PLATFORM_PHONE, 'phone')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            {copiedKey === 'phone' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Número</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Official Channels Grid + Official Bank Accounts */}
        <div className="lg:col-span-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {OFFICIAL_CHANNELS.map((ch) => (
              <a
                key={ch.name}
                href={ch.href}
                target={ch.kind === 'social' ? '_blank' : undefined}
                rel={ch.kind === 'social' ? 'noopener noreferrer' : undefined}
                className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-xl hover:border-[#0F766E] transition-colors group"
              >
                <div className="min-w-0 pr-2">
                  <p className="text-xs text-slate-500">
                    {ch.kind === 'phone' ? 'Rede Telefónica' : 'Rede Social Oficial'}
                  </p>
                  <p className="text-base font-semibold text-slate-900 group-hover:text-[#0F766E] transition-colors">
                    {ch.name}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 font-mono tabular-nums mt-0.5 truncate">
                    {ch.detail}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 group-hover:text-[#0F766E] shrink-0">
                  {ch.kind === 'phone' ? <Phone className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
                </div>
              </a>
            ))}
          </div>

          {/* Official Bank Accounts */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-[#0F766E]" />
                <h3 className="text-base font-bold text-slate-900">
                  Contas Bancárias Oficiais da Plataforma
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Titular: <strong className="text-slate-900">{OFFICIAL_BANK_ACCOUNTS.accountHolder}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {OFFICIAL_BANK_ACCOUNTS.accounts.map((acc) => (
                <div
                  key={acc.shortName}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <p className="text-sm font-bold text-slate-900">{acc.bank}</p>

                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-500">Número de Conta</span>
                    <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
                      <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums truncate">
                        {acc.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.accountNumber, `acc-${acc.shortName}`)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline shrink-0 cursor-pointer"
                      >
                        {copiedKey === `acc-${acc.shortName}` ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-500">IBAN Oficial</span>
                    <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
                      <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums truncate">
                        {acc.iban}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(acc.iban, `iban-${acc.shortName}`)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline shrink-0 cursor-pointer"
                      >
                        {copiedKey === `iban-${acc.shortName}` ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-slate-500">
              Titular da conta oficial: <strong>{OFFICIAL_BANK_ACCOUNTS.accountHolder}</strong>. Após
              efetuar a transferência, pode enviar o comprovativo pelo WhatsApp oficial{' '}
              <a
                href={`https://wa.me/${OFFICIAL_PLATFORM_PHONE_RAW}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0F766E] hover:underline"
              >
                {OFFICIAL_PLATFORM_PHONE}
              </a>
              .
            </p>
          </div>

          {/* Official Platform QR Code Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5">
            <PlatformQRCode
              value={directPlatformUrl}
              size={118}
              alt="Código QR Oficial KLASSORA para abrir a página inicial"
              downloadFileName="KLASSORA-QR-Oficial.png"
              className="shrink-0"
            />
            <div className="space-y-2 text-center sm:text-left min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E]">
                <QrCode className="w-4 h-4" />
                <span>Código QR Oficial da Plataforma</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">
                KLASSORA · ILASORA — Acesso Direto à Página Inicial
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Aponte a câmara do telemóvel para ler este código QR e abrir diretamente a página
                inicial da plataforma. Contacto oficial:{' '}
                <strong className="font-mono text-slate-900">{OFFICIAL_PLATFORM_PHONE}</strong>.
              </p>
              <a
                href={directPlatformUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-mono text-[#0F766E] hover:underline break-all"
              >
                {directPlatformUrl}
              </a>
            </div>
          </div>
        </div>

        {/* Complaint / Support Form */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Flag className="w-4 h-4 text-[#0F766E]" />
            <span>Registar Denúncia ou Reclamação</span>
          </div>
          <p className="text-xs text-slate-600">
            Qualquer irregularidade num curso, livro ou conta é encaminhada diretamente ao painel da
            administração.
          </p>

          <form onSubmit={handleComplaint} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tipo de ocorrência</label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as typeof targetType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              >
                <option value="platform">Suporte / Plataforma</option>
                <option value="course">Curso específico</option>
                <option value="book">Livro ou vendedor</option>
                <option value="user">Conduta de utilizador / formador</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assunto ou item</label>
              <input
                type="text"
                value={targetTitle}
                onChange={(e) => setTargetTitle(e.target.value)}
                placeholder="Ex: Nome do curso, livro ou questão"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Descrição detalhada</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva a situação com clareza..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>

            {feedback && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  feedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{currentUser ? 'Enviar para Administração' : 'Entrar para Registar'}</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
