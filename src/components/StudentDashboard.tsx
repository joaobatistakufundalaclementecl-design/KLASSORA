import React, { useState } from 'react';
import { ArrowDownCircle, Award, BookOpen, GraduationCap, Radio, Receipt, TrendingUp, User as UserIcon, UserPlus, Video, Wallet } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { Certificate } from '../types';
import { formatDatePt, formatKz, getCourseTotalLessons } from '../utils/format';
import { CertificateModal } from './CertificateModal';
import { ExtraYieldsPanel } from './ExtraYieldsPanel';
import { InviteFriendCard } from './InviteFriendCard';
import { WalletPhase2Card } from './WalletPhase2Card';

interface StudentDashboardProps {
  onOpenCourse: (courseId: string) => void;
  onBrowseCourses: () => void;
  onBrowseBooks?: () => void;
  onBrowseVirtualRooms?: () => void;
  onOpenVirtualRoom?: (roomId: string) => void;
  onSwitchToInstructor?: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  onOpenCourse,
  onBrowseCourses,
  onBrowseBooks,
  onBrowseVirtualRooms,
  onOpenVirtualRoom,
  onSwitchToInstructor,
}) => {
  const { state, currentUser, updateProfile, getCreatorFinancials } = usePlatform();
  const [tab, setTab] = useState<'courses' | 'virtual_rooms' | 'certificates' | 'purchases' | 'wallet' | 'extra_yields' | 'invite' | 'profile'>('courses');
  const [walletInitialSection, setWalletInitialSection] = useState<'deposit' | 'withdraw'>('deposit');
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);

  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  if (!currentUser) return null;

  const myEnrollments = state.enrollments.filter((e) => e.studentId === currentUser.id);
  const myCertificates = state.certificates.filter((c) => c.studentId === currentUser.id);
  const myOrders = state.orders.filter((o) => o.buyerId === currentUser.id);
  const myRoomAccess = state.virtualRoomAccess.filter((a) => a.studentId === currentUser.id);
  const myPendingRoomOrders = myOrders.filter(
    (o) => o.itemType === 'virtual_room' && o.status === 'pending_verification'
  );
  const myCreatedCoursesCount = state.courses.filter((c) => c.instructorId === currentUser.id).length;
  const myCreatedBooksCount = state.books.filter((b) => b.sellerId === currentUser.id).length;
  const myCreatorItemsCount = myCreatedCoursesCount + myCreatedBooksCount;
  const myFinancials = getCreatorFinancials(currentUser.id);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateProfile({ name, phone, bio });
    setProfileMsg(res.message);
    window.setTimeout(() => setProfileMsg(null), 3500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#0F766E]">
            Painel do Aluno · Pode também publicar cursos e livros como Formador
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Olá, {currentUser.name}
          </h1>
          {(currentUser.username || currentUser.phone) && (
            <p className="text-xs font-medium text-slate-500">
              {currentUser.username ? `@${currentUser.username}` : ''}
              {currentUser.username && currentUser.phone ? ' · ' : ''}
              {currentUser.phone || ''}
            </p>
          )}
          <p className="text-sm text-slate-600">
            Acompanhe os seus cursos comprados, aulas em vídeo, certificados ou atue como formador.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {onSwitchToInstructor && (
            <button
              type="button"
              onClick={onSwitchToInstructor}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Video className="w-4 h-4" />
              <span>
                Modo Formador{myCreatorItemsCount > 0 ? ` (${myCreatorItemsCount})` : ''}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('extra_yields')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TrendingUp className="w-4 h-4" />
            <span>Rendimentos Extras</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setWalletInitialSection('deposit');
              setTab('wallet');
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowDownCircle className="w-4 h-4" />
            <span>Fazer Depósito</span>
          </button>
          <button
            type="button"
            onClick={onBrowseCourses}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Explorar Cursos</span>
          </button>
          {onBrowseBooks && (
            <button
              type="button"
              onClick={onBrowseBooks}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Ver Livros</span>
            </button>
          )}
          {onBrowseVirtualRooms && (
            <button
              type="button"
              onClick={onBrowseVirtualRooms}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Radio className="w-4 h-4 text-[#0F766E]" />
              <span>Salas Virtuais</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Cursos Comprados</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {myEnrollments.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Certificados Recebidos</p>
          <p className="text-2xl font-bold text-[#0F766E] tabular-nums mt-1">
            {myCertificates.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Compras Registadas</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {myOrders.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Investido (Aprovado)</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatKz(
              myOrders
                .filter((o) => o.status === 'confirmed')
                .reduce((acc, o) => acc + o.grossAmountKz, 0)
            )}
          </p>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 col-span-2 sm:col-span-1 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-900">Saldo na Carteira</p>
            <p className="text-2xl font-bold text-[#0F766E] tabular-nums mt-1">
              {formatKz(myFinancials.availableBalanceKz)}
            </p>
            {myFinancials.lockedYieldKz > 0 && (
              <p className="text-[11px] font-medium text-amber-800 tabular-nums mt-0.5">
                Cativo: {formatKz(myFinancials.lockedYieldKz)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setWalletInitialSection('deposit');
              setTab('wallet');
            }}
            className="text-left text-xs font-semibold text-[#0F766E] hover:underline mt-1 cursor-pointer"
          >
            + Depositar saldo para compras
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-lg overflow-x-auto">
        {(
          [
            { id: 'courses', label: 'Cursos e Progresso', icon: GraduationCap },
            { id: 'virtual_rooms', label: `Salas Virtuais (${myRoomAccess.length})`, icon: Radio },
            { id: 'certificates', label: 'Certificados', icon: Award },
            { id: 'purchases', label: 'Histórico de Compras', icon: Receipt },
            { id: 'wallet', label: 'Depósito e Levantamento', icon: Wallet },
            { id: 'extra_yields', label: 'Rendimentos Extras', icon: TrendingUp },
            { id: 'invite', label: 'Convidar Amigo', icon: UserPlus },
            { id: 'profile', label: 'Perfil e Dados Pessoais', icon: UserIcon },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'courses' && (
        <div className="space-y-4">
          {myEnrollments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-slate-900">
                Ainda não comprou nenhum curso
              </p>
              <p className="text-sm text-slate-600">
                Explore o catálogo da KLASSORA para começar a assistir às aulas em vídeo.
              </p>
              <button
                type="button"
                onClick={onBrowseCourses}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
              >
                Ver Cursos Disponíveis
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myEnrollments.map((enr) => {
                const course = state.courses.find((c) => c.id === enr.courseId);
                if (!course) return null;
                const totalLessons = getCourseTotalLessons(course.modules);
                const doneCount = enr.completedLessonIds.length;
                const pct = totalLessons > 0 ? Math.round((doneCount / totalLessons) * 100) : 0;

                return (
                  <div
                    key={enr.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{course.category}</span>
                        <span className="tabular-nums">
                          {doneCount}/{totalLessons} lições
                        </span>
                      </div>
                      <h2 className="text-lg font-semibold text-slate-900">{course.title}</h2>
                      <p className="text-xs text-slate-500">Formador: {course.instructorName}</p>
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">Progresso da formação</span>
                          <span className="font-semibold text-[#0F766E] tabular-nums">{pct}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0F766E] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenCourse(course.id)}
                        className="w-full py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                      >
                        {pct === 100 ? 'Rever Aulas' : 'Continuar Aulas'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'virtual_rooms' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                Minhas Salas Virtuais (Pacote Avançado)
              </h2>
              <p className="text-xs text-slate-600">
                Salas pagas com áudio, vídeo e chat único direto com o formador. O acesso é libertado após aprovação do pagamento pelo Administrador Principal.
              </p>
            </div>
            {onBrowseVirtualRooms && (
              <button
                type="button"
                onClick={onBrowseVirtualRooms}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                <span>Explorar Salas Virtuais</span>
              </button>
            )}
          </div>

          {myPendingRoomOrders.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
              <p className="text-xs font-bold text-amber-900">
                Pagamentos de Sala Virtual a aguardar aprovação do Administrador Principal ({myPendingRoomOrders.length})
              </p>
              <div className="space-y-1.5">
                {myPendingRoomOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 bg-white/80 border border-amber-200 rounded-lg px-3 py-2"
                  >
                    <span className="font-semibold">{ord.itemTitle}</span>
                    <span className="font-mono tabular-nums">
                      {ord.paymentReference} · {formatKz(ord.grossAmountKz)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {myRoomAccess.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-slate-900">
                Ainda não tem acesso a nenhuma Sala Virtual
              </p>
              <p className="text-sm text-slate-600">
                Adquira um pacote avançado de Sala Virtual para debater em tempo real com áudio, vídeo e chat partilhado com o formador.
              </p>
              {onBrowseVirtualRooms && (
                <button
                  type="button"
                  onClick={onBrowseVirtualRooms}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                >
                  Ver Salas Virtuais Disponíveis
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myRoomAccess.map((access) => {
                const room = state.virtualRooms.find((r) => r.id === access.roomId);
                const matchingOrder = myOrders.find(
                  (o) => o.itemType === 'virtual_room' && o.itemId === access.roomId
                );
                const title =
                  room?.title || matchingOrder?.itemTitle || 'Sala Virtual (Pacote Avançado)';
                const isLive = Boolean(room?.isLive);
                return (
                  <div
                    key={access.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500">
                          {room?.category || 'Pacote Avançado'}
                        </span>
                        {isLive ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-bold text-[11px] bg-red-50 text-red-700 border border-red-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                            AO VIVO
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#0F766E]">
                            Acesso Liberado
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                      <p className="text-xs text-slate-500">
                        Formador: {room?.instructorName || 'Formador KLASSORA'}
                        {room?.scheduleLabel ? ` · ${room.scheduleLabel}` : ''}
                      </p>
                      {room?.description && (
                        <p className="text-xs text-slate-600 line-clamp-2">{room.description}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenVirtualRoom?.(access.roomId)}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                    >
                      <Radio className="w-4 h-4" />
                      <span>Entrar na Sala Virtual</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'certificates' && (
        <div className="space-y-4">
          {myCertificates.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900">
                Ainda não possui certificados emitidos
              </p>
              <p className="text-sm text-slate-600">
                Ao concluir 100% das aulas de qualquer curso, o seu certificado digital é emitido
                automaticamente aqui.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myCertificates.map((cert) => (
                <div
                  key={cert.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-[#0F766E] tabular-nums">
                      {cert.verificationCode}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900">{cert.courseTitle}</h3>
                    <p className="text-xs text-slate-500">
                      Formador: {cert.instructorName} · Emitido em {formatDatePt(cert.issuedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCert(cert)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    <span>Abrir e Imprimir Certificado</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'purchases' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Referência</th>
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4">Método</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {myOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Nenhuma compra registada.
                      </td>
                    </tr>
                  ) : (
                    myOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {ord.paymentReference}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{ord.itemTitle}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {ord.itemType === 'course'
                            ? 'Curso'
                            : ord.itemType === 'virtual_room'
                            ? 'Sala Virtual'
                            : ord.itemType === 'virtual_room_fee'
                            ? 'Pacote Sala Virtual'
                            : ord.itemType === 'virtual_room_class_fee'
                            ? 'Taxa Aula Ao Vivo'
                            : 'Livro'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{ord.paymentMethod}</td>
                        <td className="py-3 px-4 text-xs">
                          {ord.status === 'confirmed' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-[#0F766E] border border-emerald-200">
                              Aprovado
                            </span>
                          ) : ord.status === 'rejected' ? (
                            <div>
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                                Rejeitado
                              </span>
                              {ord.rejectionReason && (
                                <span className="block text-[11px] text-red-700 mt-0.5">
                                  {ord.rejectionReason}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              Aguarda Admin
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                          {formatDatePt(ord.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatKz(ord.grossAmountKz)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'wallet' && (
        <WalletPhase2Card
          availableBalanceKz={myFinancials.availableBalanceKz}
          initialSection={walletInitialSection}
        />
      )}

      {tab === 'extra_yields' && <ExtraYieldsPanel />}

      {tab === 'invite' && <InviteFriendCard />}

      {tab === 'profile' && (
        <div className="space-y-6">
          <InviteFriendCard />
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">Dados Pessoais da Conta</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nome completo</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Identificador da Conta</label>
              <input
                type="text"
                disabled
                value={currentUser.email || currentUser.phone}
                className="w-full px-3 py-2.5 text-sm bg-slate-100 border border-slate-200 rounded-lg text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Biografia / Notas</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>
            {profileMsg && (
              <p className="text-xs text-emerald-700 font-medium">{profileMsg}</p>
            )}
            <button
              type="submit"
              className="px-5 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
            >
              Guardar Alterações
            </button>
          </form>

          <WalletPhase2Card
            availableBalanceKz={myFinancials.availableBalanceKz}
            initialSection="deposit"
          />
        </div>
      )}

      {selectedCert && (
        <CertificateModal certificate={selectedCert} onClose={() => setSelectedCert(null)} />
      )}
    </div>
  );
};
