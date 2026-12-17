import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  Lock,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { Lesson } from '../types';
import {
  formatKz,
  getCourseTotalLessons,
  getCourseTotalMinutes,
} from '../utils/format';
import { SmartImage } from './SmartImage';
import { CheckoutModal } from './CheckoutModal';
import { CertificateModal } from './CertificateModal';

interface CourseDetailViewProps {
  courseId: string;
  onBack: () => void;
  onRequireAuth: () => void;
  onOpenMessages: (recipientId: string, subject: string) => void;
}

function getYouTubeEmbedUrl(url: string): string | null {
  try {
    if (url.includes('youtube.com/watch')) {
      const u = new URL(url);
      const v = u.searchParams.get('v');
      return v ? `https://www.youtube.com/embed/${v}` : null;
    }
    if (url.includes('youtu.be/')) {
      const id = url.split('youtu.be/')[1]?.split('?')[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    return null;
  } catch {
    return null;
  }
}

export const CourseDetailView: React.FC<CourseDetailViewProps> = ({
  courseId,
  onBack,
  onRequireAuth,
  onOpenMessages,
}) => {
  const {
    state,
    currentUser,
    isEnrolled,
    getEnrollment,
    purchaseCourse,
    toggleLessonComplete,
  } = usePlatform();

  const course = state.courses.find((c) => c.id === courseId);
  const firstLesson = course?.modules[0]?.lessons[0] ?? null;
  const [activeLessonId, setActiveLessonId] = useState<string | null>(firstLesson?.id ?? null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showCertModal, setShowCertModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Interactive built-in video player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playProgressPct, setPlayProgressPct] = useState(0);

  useEffect(() => {
    setIsPlaying(false);
    setPlayProgressPct(0);
  }, [activeLessonId]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setPlayProgressPct((prev) => {
        if (prev >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return Math.min(100, prev + 2);
      });
    }, 400);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  if (!course) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-lg font-semibold text-slate-900">Curso não encontrado.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
        >
          Voltar ao catálogo
        </button>
      </div>
    );
  }

  const enrolled = isEnrolled(course.id);
  const isOwnerOrAdmin =
    currentUser?.id === course.instructorId ||
    currentUser?.role === 'main_admin' ||
    currentUser?.role === 'aux_admin';
  const hasAccess = enrolled || isOwnerOrAdmin;
  const enrollment = getEnrollment(course.id);

  const totalLessons = getCourseTotalLessons(course.modules);
  const totalMinutes = getCourseTotalMinutes(course.modules);
  const completedIds = enrollment?.completedLessonIds ?? [];
  const progressPct =
    totalLessons > 0 ? Math.round((completedIds.length / totalLessons) * 100) : 0;

  const certificate = currentUser
    ? state.certificates.find(
        (cert) => cert.studentId === currentUser.id && cert.courseId === course.id
      )
    : undefined;

  let activeLesson: Lesson | null = null;
  for (const mod of course.modules) {
    const found = mod.lessons.find((l) => l.id === activeLessonId);
    if (found) {
      activeLesson = found;
      break;
    }
  }
  if (!activeLesson && firstLesson) activeLesson = firstLesson;

  const handleBuyClick = () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setShowCheckout(true);
  };

  const handleToggleLesson = async (lessonId: string) => {
    const res = await toggleLessonComplete(course.id, lessonId);
    setToast(res.message);
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleDownloadMaterial = (lesson: Lesson) => {
    const content = [
      `KLASSORA (ILASORA) — Material de Apoio`,
      `Curso: ${course.title}`,
      `Formador: ${course.instructorName}`,
      `Lição: ${lesson.title}`,
      ``,
      lesson.materialSummary,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lesson.materialDownloadLabel || 'Material_KLASSORA'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ytEmbed = activeLesson ? getYouTubeEmbedUrl(activeLesson.videoUrl) : null;
  const isDirectVideo =
    activeLesson &&
    (activeLesson.videoUrl.endsWith('.mp4') ||
      activeLesson.videoUrl.endsWith('.webm') ||
      activeLesson.videoUrl.startsWith('data:video'));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar ao catálogo de cursos</span>
      </button>

      {toast && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between gap-4">
          <span>{toast}</span>
          {certificate && (
            <button
              type="button"
              onClick={() => setShowCertModal(true)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver Certificado
            </button>
          )}
        </div>
      )}

      {/* Top Overview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Video Player / Cover + Syllabus */}
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{course.category}</span>
              <span aria-hidden="true">·</span>
              <span>Formador: {course.instructorName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {course.modules.length} módulo(s) · {totalLessons} lições · {totalMinutes} min
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{course.title}</h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {course.description}
            </p>
          </div>

          {/* Active Video Stage */}
          {hasAccess && activeLesson ? (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="aspect-video bg-[#0F172A] relative flex flex-col justify-between">
                {ytEmbed ? (
                  <iframe
                    src={ytEmbed}
                    title={activeLesson.title}
                    className="w-full h-full"
                    allowFullScreen
                  />
                ) : isDirectVideo ? (
                  <video src={activeLesson.videoUrl} controls className="w-full h-full" />
                ) : (
                  <div className="w-full h-full p-6 sm:p-10 flex flex-col justify-between text-white bg-gradient-to-br from-[#0F172A] via-[#13292B] to-[#0F172A]">
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span>Aula em Vídeo KLASSORA</span>
                      <span className="font-mono tabular-nums">
                        Duração: {activeLesson.durationMinutes}:00 min
                      </span>
                    </div>

                    <div className="my-auto text-center space-y-4 max-w-xl mx-auto">
                      <p className="text-xs font-medium text-emerald-300">
                        {course.title}
                      </p>
                      <h2 className="text-xl sm:text-2xl font-bold text-white">
                        {activeLesson.title}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] text-white text-sm font-semibold transition-colors cursor-pointer"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pausar Aula</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>
                              {playProgressPct > 0 && playProgressPct < 100
                                ? 'Continuar Reprodução'
                                : 'Reproduzir Aula'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                        <span>Progresso do vídeo: {playProgressPct}%</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPlayProgressPct(0);
                            setIsPlaying(false);
                          }}
                          className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reiniciar</span>
                        </button>
                      </div>
                      <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-400 transition-all duration-300"
                          style={{ width: `${playProgressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Lesson Controls & Materials */}
              <div className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Lição atual</p>
                    <h3 className="text-lg font-semibold text-slate-900">{activeLesson.title}</h3>
                  </div>

                  {enrolled && (
                    <button
                      type="button"
                      onClick={() => handleToggleLesson(activeLesson!.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        completedIds.includes(activeLesson.id)
                          ? 'bg-emerald-50 text-[#0F766E] border border-emerald-200'
                          : 'bg-[#0F766E] text-white hover:bg-[#0D625B]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {completedIds.includes(activeLesson.id)
                          ? 'Aula Concluída'
                          : 'Marcar como Concluída'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <FileText className="w-4 h-4 text-[#0F766E]" />
                      <span>Material de Apoio da Lição</span>
                    </div>
                    <p className="text-sm text-slate-600">{activeLesson.materialSummary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadMaterial(activeLesson!)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{activeLesson.materialDownloadLabel || 'Descarregar Resumo'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative">
              <SmartImage
                src={course.imageUrl}
                alt={course.title}
                title={course.title}
                kind="course"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Course Modules & Lessons Curriculum */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Conteúdo Programático</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {course.modules.length} módulo(s) · {totalLessons} aulas
              </span>
            </div>

            <div className="space-y-4">
              {course.modules.map((mod) => (
                <div key={mod.id} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">{mod.title}</h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {mod.lessons.length} aula(s)
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {mod.lessons.map((lesson) => {
                      const isDone = completedIds.includes(lesson.id);
                      const isSelected = activeLesson?.id === lesson.id && hasAccess;

                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          disabled={!hasAccess}
                          onClick={() => hasAccess && setActiveLessonId(lesson.id)}
                          className={`w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left transition-colors ${
                            hasAccess
                              ? 'hover:bg-slate-50 cursor-pointer'
                              : 'opacity-75 cursor-not-allowed'
                          } ${isSelected ? 'bg-emerald-50/60' : ''}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {hasAccess ? (
                              isDone ? (
                                <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                              ) : (
                                <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                              )
                            ) : (
                              <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span className="text-sm font-medium text-slate-800 truncate">
                              {lesson.title}
                            </span>
                          </div>
                          <span className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
                            {lesson.durationMinutes} min
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Contiguous Purchase & Progress Card */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            {enrolled ? (
              <>
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#0F766E]">Inscrição Ativa</p>
                  <p className="text-2xl font-bold text-slate-900 tabular-nums">
                    {progressPct}% Concluído
                  </p>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F766E] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {completedIds.length} de {totalLessons} lições concluídas
                  </p>
                </div>

                {certificate ? (
                  <button
                    type="button"
                    onClick={() => setShowCertModal(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    <span>Abrir Certificado Digital</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    Conclua todas as {totalLessons} lições para emitir automaticamente o seu
                    certificado digital KLASSORA.
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <p className="text-xs text-slate-500">Investimento no curso</p>
                  <p className="text-3xl font-bold text-[#0F766E] tabular-nums">
                    {formatKz(course.priceKz)}
                  </p>
                </div>

                <ul className="space-y-2 text-sm text-slate-600">
                  <li>Acesso imediato a todos os módulos e vídeos</li>
                  <li>Materiais complementares incluídos</li>
                  <li>Certificado digital emitido após 100% de conclusão</li>
                  <li>Comunicação direta com o formador</li>
                </ul>

                {isOwnerOrAdmin ? (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    Tem acesso de visualização como Formador/Administrador.
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleBuyClick}
                    className="w-full py-3 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg transition-colors cursor-pointer"
                  >
                    Comprar e Inscrever-se
                  </button>
                )}
              </>
            )}

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div>
                <p className="text-xs text-slate-500">Formador</p>
                <p className="text-sm font-semibold text-slate-900">{course.instructorName}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onRequireAuth();
                    return;
                  }
                  onOpenMessages(course.instructorId, `Curso: ${course.title}`);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Enviar Mensagem ao Formador</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {showCheckout && (
        <CheckoutModal
          itemTitle={course.title}
          itemType="course"
          sellerName={course.instructorName}
          priceKz={course.priceKz}
          onConfirm={(method, ref) => purchaseCourse(course.id, method, ref)}
          onClose={() => setShowCheckout(false)}
        />
      )}

      {showCertModal && certificate && (
        <CertificateModal
          certificate={certificate}
          onClose={() => setShowCertModal(false)}
        />
      )}
    </div>
  );
};
