import React from 'react';
import { AppRoute } from './Navbar';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="bg-white border-t border-slate-200 mt-12 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="text-base font-bold text-slate-900">KLASSORA · ILASORA</p>
          <p className="text-xs text-slate-500">
            Plataforma Digital de Formação Online e Comércio de Livros em Kwanza (Kz).
          </p>
          <p className="text-xs text-slate-600">
            Linha e WhatsApp Oficial:{' '}
            <a
              href="https://wa.me/244964856978"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#0F766E] hover:underline"
            >
              +244 964 856 978
            </a>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="hover:text-slate-900 cursor-pointer"
          >
            Cursos
          </button>
          <button
            type="button"
            onClick={() => onNavigate('books')}
            className="hover:text-slate-900 cursor-pointer"
          >
            Livros
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contacts')}
            className="hover:text-slate-900 cursor-pointer"
          >
            Canais Oficiais
          </button>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="hover:text-slate-900 cursor-pointer"
          >
            Entrar / Registar
          </button>
          <PWAInstallButton variant="footer" />
        </div>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} KLASSORA. Todos os direitos reservados.
        </p>
      </div>
    </footer>
  );
};
