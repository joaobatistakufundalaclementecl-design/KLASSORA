import React, { useEffect, useState } from 'react';
import { GraduationCap, LogOut, MessageCircle, Power, ShieldOff, Video } from 'lucide-react';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { OFFICIAL_PLATFORM_PHONE, OFFICIAL_PLATFORM_PHONE_RAW } from './data/seedData';
import { AppRoute, Navbar } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { CourseCatalog } from './components/CourseCatalog';
import { CourseDetailView } from './components/CourseDetailView';
import { BookMarketplace } from './components/BookMarketplace';
import { VirtualRoomsView } from './components/VirtualRoomsView';
import { VirtualRoomLiveView } from './components/VirtualRoomLiveView';
import { AuthView } from './components/AuthView';
import { StudentDashboard } from './components/StudentDashboard';
import { InstructorDashboard, InstructorDashboardTab } from './components/InstructorDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { MessagesPanel } from './components/MessagesPanel';
import { OfficialContactsSection } from './components/OfficialContactsSection';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallBanner } from './components/PWAInstallButton';

const AppShell: React.FC = () => {
  const {
    currentUser,
    firebaseUser,
    authReady,
    needsOnboarding,
    needsPasswordUnlock,
    suspendedNotice,
    platformStatus,
    setPlatformNeutralized,
    signInWithGoogle,
    logout,
  } = usePlatform();
  const [route, setRoute] = useState<AppRoute>('home');
  const [routeHistory, setRouteHistory] = useState<AppRoute[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [authRole, setAuthRole] = useState<'student' | 'instructor' | 'seller'>('student');
  const [instructorInitialTab, setInstructorInitialTab] = useState<
    InstructorDashboardTab | undefined
  >(undefined);
  const [dashboardMode, setDashboardMode] = useState<'student' | 'instructor'>('student');
  const [msgInit, setMsgInit] = useState<{ recipientId?: string; subject?: string }>({});
  const [adminLoginBusy, setAdminLoginBusy] = useState(false);
  const [neutralizedAuthMsg, setNeutralizedAuthMsg] = useState<string | null>(null);
  const [invitedBy, setInvitedBy] = useState<string | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    const val = new URLSearchParams(window.location.search).get('convite');
    return val ? val.slice(0, 60) : undefined;
  });

  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'instructor' || currentUser.role === 'seller') {
      setDashboardMode('instructor');
    } else if (currentUser.role === 'student') {
      setDashboardMode('student');
    }
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const convite = params.get('convite');
    const perfil = params.get('perfil');
    if (convite && !currentUser) {
      setInvitedBy(convite.slice(0, 60));
      setAuthTab('register');
      if (perfil === 'instructor' || perfil === 'seller' || perfil === 'student') {
        setAuthRole(perfil);
      }
      setRoute('auth');
    }
  }, [currentUser]);

  useEffect(() => {
    if (route === 'auth' && currentUser && !needsOnboarding && !needsPasswordUnlock && !suspendedNotice) {
      setRoute('dashboard');
    }
  }, [route, currentUser, needsOnboarding, needsPasswordUnlock, suspendedNotice]);

  useEffect(() => {
    const titles: Record<AppRoute, string> = {
      home: 'KLASSORA — Formação Online e Livraria Digital',
      courses: 'Catálogo de Cursos Online — KLASSORA',
      course_detail: 'Detalhes do Curso — KLASSORA',
      books: 'Livraria Digital em Kwanza — KLASSORA',
      virtual_rooms: 'Salas Virtuais Ao Vivo — KLASSORA',
      virtual_room_live: 'Sala Virtual — KLASSORA',
      dashboard: 'Meu Painel — KLASSORA',
      messages: 'Mensagens Internas — KLASSORA',
      contacts: 'Canais Oficiais e Suporte — KLASSORA',
      auth: 'Entrar ou Registar — KLASSORA',
    };
    document.title = titles[route] || titles.home;

    const currentUrl = window.location.origin + window.location.pathname;
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', currentUrl);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', currentUrl);
  }, [route]);

  const navigate = (
    nextRoute: AppRoute,
    options?: {
      courseId?: string;
      roomId?: string;
      authTab?: 'login' | 'register';
      authRole?: 'student' | 'instructor' | 'seller';
      instructorTab?: InstructorDashboardTab;
      dashboardMode?: 'student' | 'instructor';
    }
  ) => {
    if (options?.courseId) setSelectedCourseId(options.courseId);
    if (options?.roomId) setSelectedRoomId(options.roomId);
    if (options?.authTab) setAuthTab(options.authTab);
    if (options?.authRole) setAuthRole(options.authRole);
    if (options?.dashboardMode) setDashboardMode(options.dashboardMode);
    setInstructorInitialTab(options?.instructorTab);
    if (nextRoute !== route) {
      setRouteHistory((prev) => [...prev.slice(-19), route]);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = (fallbackRoute: AppRoute = 'home') => {
    if (routeHistory.length > 0) {
      const prevRoute = routeHistory[routeHistory.length - 1];
      setRouteHistory((prev) => prev.slice(0, -1));
      setRoute(prevRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setRoute(fallbackRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getPreviousRouteLabel = (fallbackLabel: string): string => {
    if (routeHistory.length === 0) return fallbackLabel;
    const prevRoute = routeHistory[routeHistory.length - 1];
    const labels: Record<AppRoute, string> = {
      home: 'Voltar à página inicial',
      courses: 'Voltar ao catálogo de cursos',
      course_detail: 'Voltar ao curso',
      books: 'Voltar à livraria',
      virtual_rooms: 'Voltar às salas virtuais',
      virtual_room_live: 'Voltar à sala virtual',
      dashboard: 'Voltar ao meu painel',
      messages: 'Voltar às mensagens',
      contacts: 'Voltar aos contactos',
      auth: 'Voltar',
    };
    return labels[prevRoute] || fallbackLabel;
  };

  const openMessages = (recipientId: string, subject: string) => {
    setMsgInit({ recipientId, subject });
    navigate('messages');
  };

  const renderDashboard = () => {
    if (!currentUser) {
      return (
        <AuthView
          initialTab="login"
          initialRole="student"
          onSuccess={() => navigate('dashboard')}
        />
      );
    }
    if (currentUser.role === 'main_admin' || currentUser.role === 'aux_admin') {
      return (
        <AdminDashboard
          onOpenCourse={(courseId) => navigate('course_detail', { courseId })}
          onOpenVirtualRoom={(roomId) => navigate('virtual_room_live', { roomId })}
        />
      );
    }

    return (
      <div>
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              <strong className="text-slate-900">Conta Dupla KLASSORA:</strong> Alterne livremente entre estudar/comprar como <strong>Aluno</strong> e criar/vender como <strong>Formador</strong>.
            </p>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setDashboardMode('student')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  dashboardMode === 'student'
                    ? 'bg-white text-[#0F766E] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Painel do Aluno</span>
              </button>
              <button
                type="button"
                onClick={() => setDashboardMode('instructor')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  dashboardMode === 'instructor'
                    ? 'bg-white text-[#0F766E] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>Painel do Formador</span>
              </button>
            </div>
          </div>
        </div>

        {dashboardMode === 'student' ? (
          <StudentDashboard
            onOpenCourse={(courseId) => navigate('course_detail', { courseId })}
            onBrowseCourses={() => navigate('courses')}
            onBrowseBooks={() => navigate('books')}
            onBrowseVirtualRooms={() => navigate('virtual_rooms')}
            onOpenVirtualRoom={(roomId) => navigate('virtual_room_live', { roomId })}
            onSwitchToInstructor={() => {
              setDashboardMode('instructor');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
          <InstructorDashboard
            initialTab={instructorInitialTab}
            onOpenCourse={(courseId) => navigate('course_detail', { courseId })}
            onBrowseCourses={() => navigate('courses')}
            onBrowseBooks={() => navigate('books')}
            onBrowseVirtualRooms={() => navigate('virtual_rooms')}
            onOpenVirtualRoom={(roomId) => navigate('virtual_room_live', { roomId })}
            onSwitchToStudent={() => {
              setDashboardMode('student');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </div>
    );
  };

  const forceAuthGate =
    authReady && (needsOnboarding || needsPasswordUnlock || Boolean(suspendedNotice));

  const isMainAdminUser = currentUser?.role === 'main_admin';
  const isPlatformLockedForVisitor =
    authReady && platformStatus.isNeutralized && !isMainAdminUser;

  if (isPlatformLockedForVisitor) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] text-[#0F172A] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white border border-red-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto border border-red-100">
            <ShieldOff className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider uppercase text-red-700">
              KLASSORA · ILASORA
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              Plataforma Temporariamente Neutralizada
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              O Administrador Principal suspendeu temporariamente todas as funcionalidades da
              plataforma para verificação de segurança e regularização.
            </p>
          </div>

          {platformStatus.neutralizedReason && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-left space-y-1">
              <p className="text-xs font-bold text-red-900">Comunicado da Administração:</p>
              <p className="text-xs text-red-800 leading-relaxed">
                {platformStatus.neutralizedReason}
              </p>
            </div>
          )}

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2.5">
            <p>
              Em caso de dúvida, contacte o atendimento oficial pelo WhatsApp/telefone{' '}
              <strong className="font-mono text-slate-900">{OFFICIAL_PLATFORM_PHONE}</strong>.
            </p>
            <a
              href={`https://wa.me/${OFFICIAL_PLATFORM_PHONE_RAW}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Contactar Suporte Oficial</span>
            </a>
          </div>

          {neutralizedAuthMsg && (
            <p className="text-xs text-red-700 font-medium">{neutralizedAuthMsg}</p>
          )}

          <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => logout()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair desta conta</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={adminLoginBusy}
                onClick={async () => {
                  setNeutralizedAuthMsg(null);
                  setAdminLoginBusy(true);
                  const res = await signInWithGoogle();
                  setAdminLoginBusy(false);
                  if (!res.ok) {
                    setNeutralizedAuthMsg(res.message);
                  }
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
              >
                <Power className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>
                  {adminLoginBusy
                    ? 'A autenticar...'
                    : 'Acesso Administrador Principal (Ligar)'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#0F172A]">
      <Navbar currentRoute={route} onNavigate={navigate} />

      {authReady && platformStatus.isNeutralized && isMainAdminUser && (
        <div className="bg-red-700 text-white px-4 py-2.5 border-b border-red-800">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldOff className="w-4 h-4 shrink-0" />
              <span>
                MODO DE EMERGÊNCIA ATIVO: A plataforma está neutralizada manualmente para todos os outros utilizadores.
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (currentUser?.secondPassword) {
                  navigate('dashboard');
                  return;
                }
                await setPlatformNeutralized(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-red-900 bg-white hover:bg-red-50 rounded-md shrink-0 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Ligar Plataforma de Volta</span>
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {!authReady ? (
          <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-[#0F766E] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-medium text-slate-600">A carregar KLASSORA...</p>
          </div>
        ) : forceAuthGate ? (
          <AuthView
            initialTab={authTab}
            initialRole={authRole}
            onSuccess={() => navigate('dashboard')}
          />
        ) : (
          <>
            {route === 'home' && <LandingPage onNavigate={navigate} />}

            {route === 'courses' && (
              <CourseCatalog
                onSelectCourse={(courseId) => navigate('course_detail', { courseId })}
              />
            )}

            {route === 'course_detail' && (
              <CourseDetailView
                courseId={selectedCourseId}
                onBack={() => navigate('courses')}
                onRequireAuth={() => navigate('auth', { authTab: 'login' })}
                onOpenMessages={openMessages}
                onOpenVirtualRoom={(roomId) => navigate('virtual_room_live', { roomId })}
              />
            )}

            {route === 'books' && (
              <BookMarketplace
                onBack={() => goBack('home')}
                backLabel={getPreviousRouteLabel('Voltar à página inicial')}
                onRequireAuth={() => navigate('auth', { authTab: 'login' })}
                onOpenSellBook={() => {
                  if (!currentUser) {
                    navigate('auth', { authTab: 'register', authRole: 'seller' });
                    return;
                  }
                  setDashboardMode('instructor');
                  navigate('dashboard', { instructorTab: 'books', dashboardMode: 'instructor' });
                }}
                onOpenMessages={openMessages}
              />
            )}

            {route === 'virtual_rooms' && (
              <VirtualRoomsView
                onBack={() => goBack('home')}
                backLabel={getPreviousRouteLabel('Voltar à página inicial')}
                onEnterRoom={(roomId) => navigate('virtual_room_live', { roomId })}
                onRequireAuth={() => navigate('auth', { authTab: 'login' })}
                onCreateRoom={() => {
                  if (!currentUser) {
                    navigate('auth', { authTab: 'register', authRole: 'instructor' });
                    return;
                  }
                  setDashboardMode('instructor');
                  navigate('dashboard', {
                    instructorTab: 'virtual_rooms',
                    dashboardMode: 'instructor',
                  });
                }}
              />
            )}

            {route === 'virtual_room_live' && (
              <VirtualRoomLiveView
                roomId={selectedRoomId}
                onBack={() => goBack('virtual_rooms')}
              />
            )}

            {route === 'dashboard' && renderDashboard()}

            {route === 'messages' && (
              <MessagesPanel
                initialRecipientId={msgInit.recipientId}
                initialSubject={msgInit.subject}
              />
            )}

            {route === 'contacts' && (
              <OfficialContactsSection
                onRequireAuth={() => navigate('auth', { authTab: 'login' })}
              />
            )}

            {route === 'auth' && (
              <AuthView
                key={`${authTab}-${authRole}-${invitedBy || ''}`}
                initialTab={authTab}
                initialRole={authRole}
                invitedBy={invitedBy}
                onSuccess={() => navigate('dashboard')}
              />
            )}
          </>
        )}
      </main>

      <Footer onNavigate={navigate} />
      <PWAInstallBanner />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <PlatformProvider>
      <AppShell />
    </PlatformProvider>
  );
}
