import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { PWAInstallButton } from './PWAInstallButton';

export type AppRoute =
  | 'home'
  | 'courses'
  | 'course_detail'
  | 'books'
  | 'virtual_rooms'
  | 'virtual_room_live'
  | 'dashboard'
  | 'messages'
  | 'contacts'
  | 'auth';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute, options?: { authTab?: 'login' | 'register'; authRole?: 'student' | 'instructor' | 'seller' }) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentRoute, onNavigate }) => {
  const { currentUser, state, logout } = usePlatform();
  const [mobileOpen, setMobileOpen] = useState(false);

  const unreadCount = currentUser
    ? state.messages.filter((m) => m.recipientId === currentUser.id && !m.read).length
    : 0;

  const navItems: { label: string; route: AppRoute; badge?: number }[] = [
    { label: 'Início', route: 'home' },
    { label: 'Cursos', route: 'courses' },
    { label: 'Salas Virtuais', route: 'virtual_rooms' },
    { label: 'Livros', route: 'books' },
    ...(currentUser
      ? [
          { label: 'Meu Painel', route: 'dashboard' as AppRoute },
          {
            label: unreadCount > 0 ? `Mensagens (${unreadCount})` : 'Mensagens',
            route: 'messages' as AppRoute,
          },
        ]
      : [{ label: 'Contactos', route: 'contacts' as AppRoute }]),
  ];

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand title, single line wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F766E]"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="24" height="24" rx="5" fill="#0F766E" />
            <path d="M7 6.5V17.5M17 6.5L10.5 12L17 17.5" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>KLASSORA</span>
        </button>

        {/* Zone 2: 4-5 single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const active =
              currentRoute === item.route ||
              (item.route === 'courses' && currentRoute === 'course_detail') ||
              (item.route === 'virtual_rooms' && currentRoute === 'virtual_room_live');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0F766E] text-[#0F172A] font-semibold'
                    : 'border-transparent hover:text-[#0F172A] hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {currentUser && (
            <button
              type="button"
              onClick={() => handleNav('contacts')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                currentRoute === 'contacts'
                  ? 'border-[#0F766E] text-[#0F172A] font-semibold'
                  : 'border-transparent hover:text-[#0F172A] hover:border-slate-300'
              }`}
            >
              Contactos
            </button>
          )}
        </nav>

        {/* Zone 3: Primary Action & Install */}
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton variant="header" />
          {currentUser ? (
            <button
              type="button"
              onClick={async () => {
                await logout();
                handleNav('home');
              }}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 min-h-[40px] text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Terminar Sessão
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('auth', { authTab: 'login' })}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2 min-h-[40px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Entrar
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => handleNav(item.route)}
              className="w-full text-left px-3 py-3 min-h-[44px] rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between"
            >
              <span>{item.label}</span>
            </button>
          ))}
          {currentUser && (
            <button
              type="button"
              onClick={() => handleNav('contacts')}
              className="w-full text-left px-3 py-3 min-h-[44px] rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Contactos
            </button>
          )}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <PWAInstallButton variant="drawer" />
            {currentUser ? (
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  handleNav('home');
                }}
                className="w-full py-3 min-h-[44px] text-sm font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                Terminar Sessão ({currentUser.name})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigate('auth', { authTab: 'login' });
                }}
                className="w-full py-3 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] rounded-lg"
              >
                Entrar / Registar
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
