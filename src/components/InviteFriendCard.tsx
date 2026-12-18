import React, { useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  QrCode,
  Share2,
  UserPlus,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { OFFICIAL_PLATFORM_URL } from '../data/seedData';
import { PlatformQRCode } from './PlatformQRCode';

export const InviteFriendCard: React.FC = () => {
  const { currentUser } = usePlatform();
  const [targetRole, setTargetRole] = useState<'all' | 'student' | 'instructor'>('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  if (!currentUser) return null;

  const rawIdentifier = (currentUser.username || currentUser.id || 'klassora')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 40);
  const inviteCode = rawIdentifier || currentUser.id;

  const params = new URLSearchParams();
  params.set('convite', inviteCode);
  if (targetRole !== 'all') {
    params.set('perfil', targetRole);
  }
  const inviteUrl = `${OFFICIAL_PLATFORM_URL}/?${params.toString()}`;

  const inviteText =
    `Olá! Estou a usar a plataforma KLASSORA para estudar, aprender e crescer com cursos e livros digitais em Kwanza. ` +
    `Cria a tua conta pelo meu convite (${currentUser.name}): ${inviteUrl}`;

  const copyToClipboard = async (text: string, kind: 'link' | 'msg') => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard unavailable');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    if (kind === 'link') {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Convite KLASSORA — Educação e Livraria Digital',
          text: `Aceita o convite de ${currentUser.name} e entra na KLASSORA:`,
          url: inviteUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported in frame; fallback to copying message
      }
    }
    await copyToClipboard(inviteText, 'msg');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <UserPlus className="w-5 h-5 text-[#0F766E]" />
            <span>Convidar Amigo (Link e Código QR)</span>
          </div>
          <p className="text-xs text-slate-600">
            Partilhe o seu link pessoal ou mostre o Código QR para que os seus amigos criem conta
            diretamente na KLASSORA.
          </p>
        </div>

        <span className="text-xs font-mono font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg self-start sm:self-auto">
          Código: {inviteCode}
        </span>
      </div>

      {/* Role selector for invite link */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-600">Convidar amigo para entrar como:</span>
        {(
          [
            { id: 'all', label: 'Acesso Geral' },
            { id: 'student', label: 'Aluno' },
            { id: 'instructor', label: 'Formador' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTargetRole(opt.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              targetRole === opt.id
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Link & Direct Share Actions */}
        <div className="lg:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Link2 className="w-4 h-4 text-[#0F766E]" />
              <span>Seu Link Pessoal de Convite</span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                aria-label="Link pessoal de convite KLASSORA"
                onClick={(e) => (e.currentTarget as HTMLInputElement).select()}
                className="flex-1 px-3 py-2.5 text-xs sm:text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-[#0F766E]"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(inviteUrl, 'link')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Link Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar Link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-600">Partilhar convite rapidamente:</p>
            <div className="flex flex-wrap gap-2.5">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Enviar no WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Partilhar Convite</span>
              </button>

              <button
                type="button"
                onClick={() => copyToClipboard(inviteText, 'msg')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
              >
                {copiedMessage ? (
                  <>
                    <Check className="w-4 h-4 text-[#0F766E]" />
                    <span>Texto Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar Mensagem</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* QR Code Box */}
        <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-5 flex flex-col items-center justify-center text-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <QrCode className="w-4 h-4 text-[#0F766E]" />
            <span>Código QR de Convite</span>
          </div>

          <PlatformQRCode
            value={inviteUrl}
            size={136}
            alt="Código QR para Convidar Amigo na KLASSORA"
            caption="Aponte a câmara para abrir o convite e registar-se"
            downloadFileName={`KLASSORA-Convite-${inviteCode}.png`}
          />
        </div>
      </div>
    </div>
  );
};
