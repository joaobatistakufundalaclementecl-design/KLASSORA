import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { OFFICIAL_PLATFORM_URL } from '../data/seedData';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'drawer' | 'footer';
}

const InstallGuideModal: React.FC<{
  isIOS: boolean;
  isInIframe: boolean;
  isInAppBrowser: boolean;
  onClose: () => void;
}> = ({ isIOS, isInIframe, isInAppBrowser, onClose }) => {
  const [copied, setCopied] = useState(false);
  const currentUrl =
    typeof window !== 'undefined' &&
    !window.location.hostname.includes('ais-dev-') &&
    !window.location.hostname.includes('ais-pre-') &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
      ? window.location.origin
      : OFFICIAL_PLATFORM_URL;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Instalar Aplicativo KLASSORA"
    >
      <div className="bg-white w-full max-w-md rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5 text-sm font-bold text-slate-900">
            <img src="/pwa-192x192.png" alt="KLASSORA" className="w-7 h-7 rounded-md" />
            <span>Instalar KLASSORA no Telemóvel</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-slate-700">
          {(isInIframe || isInAppBrowser) && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 space-y-2.5">
              <p className="text-xs font-semibold text-amber-900">
                Abra primeiro no navegador normal do telemóvel (Chrome ou Safari)
              </p>
              <p className="text-xs text-amber-800 leading-relaxed">
                O telemóvel bloqueia a instalação quando o site está aberto dentro do WhatsApp,
                Facebook ou pré-visualização. Toque abaixo para abrir diretamente:
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir no Navegador</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Link Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {isIOS ? (
            <div className="space-y-3">
              <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#0F766E]" />
                <span>Passos rápidos no iPhone / iPad (Safari):</span>
              </p>
              <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed text-slate-600">
                <li>
                  Abra o link no navegador <strong>Safari</strong>.
                </li>
                <li className="inline-flex items-center gap-1 flex-wrap">
                  Toque no ícone <strong>Partilhar</strong> (
                  <Share className="w-3.5 h-3.5 inline text-[#0F766E]" />) na barra em baixo.
                </li>
                <li>
                  Deslize e escolha <strong>Adicionar ao ecrã principal</strong>.
                </li>
                <li>
                  Toque em <strong>Adicionar</strong> — pronto!
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#0F766E]" />
                <span>Passos rápidos no Android (Chrome / Samsung / Edge):</span>
              </p>
              <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed text-slate-600">
                <li>
                  Abra o link diretamente no <strong>Google Chrome</strong> ou navegador do telemóvel.
                </li>
                <li>
                  Toque nos <strong>3 pontinhos (⋮)</strong> no canto superior direito.
                </li>
                <li>
                  Toque em <strong>Instalar aplicação</strong> ou{' '}
                  <strong>Adicionar ao ecrã principal</strong>.
                </li>
              </ol>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, isMobile, isInIframe, isInAppBrowser, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (variant === 'header' && !isInstallable && !isIOS && !isMobile) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'drawer'
      ? 'w-full inline-flex items-center justify-center gap-2 py-3 min-h-[44px] text-sm font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer'
      : variant === 'footer'
      ? 'inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:text-[#0D625B] cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  const label =
    variant === 'drawer'
      ? 'Instalar App KLASSORA'
      : variant === 'footer'
      ? 'Instalar App no Telemóvel'
      : 'Instalar App';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <InstallGuideModal
          isIOS={isIOS}
          isInIframe={isInIframe}
          isInAppBrowser={isInAppBrowser}
          onClose={() => setShowGuide(false)}
        />
      )}
    </>
  );
};

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isMobile, isInIframe, isInAppBrowser, install } =
    usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem('klassora_install_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || dismissed || (!isInstallable && !isMobile)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem('klassora_install_banner_dismissed', '1');
    } catch {
      // ignore storage failure
    }
  };

  const handleInstallTap = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-96 z-40 bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 flex items-center gap-3 no-print">
        <img
          src="/pwa-192x192.png"
          alt="KLASSORA"
          className="w-11 h-11 rounded-lg shrink-0 border border-slate-100"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-900 truncate">Aplicativo KLASSORA</p>
          <p className="text-[11px] text-slate-500 leading-snug">
            {isInstallable
              ? 'Toque para instalar num clique.'
              : isInIframe || isInAppBrowser
              ? 'Abra no Chrome/Safari para instalar num clique.'
              : 'Instale no ecrã inicial do seu telemóvel.'}
          </p>
        </div>
        {!isInstallable && (isInIframe || isInAppBrowser) ? (
          <a
            href={
              typeof window !== 'undefined' &&
              !window.location.hostname.includes('ais-dev-') &&
              !window.location.hostname.includes('ais-pre-') &&
              window.location.hostname !== 'localhost' &&
              window.location.hostname !== '127.0.0.1'
                ? window.location.origin
                : OFFICIAL_PLATFORM_URL
            }
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-2 min-h-[36px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Abrir App</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={handleInstallTap}
            className="px-3 py-2 min-h-[36px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isInstallable ? 'Instalar Agora' : 'Instalar'}
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Fechar aviso de instalação"
          className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {showGuide && (
        <InstallGuideModal
          isIOS={isIOS}
          isInIframe={isInIframe}
          isInAppBrowser={isInAppBrowser}
          onClose={() => setShowGuide(false)}
        />
      )}
    </>
  );
};
