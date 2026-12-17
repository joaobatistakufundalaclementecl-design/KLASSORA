import React, { useState } from 'react';
import { Award, BookOpen, GraduationCap, Receipt, User as UserIcon } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { Certificate } from '../types';
import { formatDatePt, formatKz, getCourseTotalLessons } from '../utils/format';
import { CertificateModal } from './CertificateModal';
import { WalletPhase2Card } from './WalletPhase2Card';

interface StudentDashboardProps {
  onOpenCourse: (courseId: string) => void;
  onBrowseCourses: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  onOpenCourse,
  onBrowseCourses,
}) => {
  const { state, currentUser, updateProfile, getCreatorFinancials } = usePlatform();
  const [tab, setTab] = useState<'courses' | 'certificates' | 'purchases' | 'profile'>('courses');
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);

  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  if (!currentUser) return null;

  const myEnrollments = state.enrollments.filter((e) => e.studentId === currentUser.id);
  const myCertificates = state.certificates.filter((c) => c.studentId === currentUser.id);
  const myOrders = state.orders.filter((o) => o.buyerId === currentUser.id);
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
          <p className="text-xs font-medium text-[#0F766E]">Painel do Aluno</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Olá, {currentUser.name}
          </h1>
          <p className="text-sm text-slate-600">
            Acompanhe os seus cursos comprados, aulas em vídeo, certificados e histórico de compras.
          </p>
        </div>

        <button
          type="button"
          onClick={onBrowseCourses}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          <span>Explorar Catálogo</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
          <p className="text-xs text-slate-500">Total Investido</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatKz(myOrders.reduce((acc, o) => acc + o.grossAmountKz, 0))}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-lg overflow-x-auto">
        {(
          [
            { id: 'courses', label: 'Cursos e Progresso', icon: GraduationCap },
            { id: 'certificates', label: 'Certificados', icon: Award },
            { id: 'purchases', label: 'Histórico de Compras', icon: Receipt },
            { id: 'profile', label: 'Dados Pessoais, Carteira e Levantamentos', icon: UserIcon },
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
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {myOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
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
                        {ord.itemType === 'course' ? 'Curso' : 'Livro'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{ord.paymentMethod}</td>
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

      {tab === 'profile' && (
        <div className="space-y-6">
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

          <WalletPhase2Card availableBalanceKz={myFinancials.availableBalanceKz} />
        </div>
      )}

      {selectedCert && (
        <CertificateModal certificate={selectedCert} onClose={() => setSelectedCert(null)} />
      )}
    </div>
  );
};
