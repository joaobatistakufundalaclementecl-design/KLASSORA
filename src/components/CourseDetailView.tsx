import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  FileText,
  Layers,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  Pause,
  Play,
  Radio,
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
import { CourseQuestionsPanel } from './CourseQuestionsPanel';
import { formatSecondsMmSs, resolvePlatformMediaBlob } from '../utils/mediaStorage';

interface CourseDetailViewProps {
  courseId: string;
  onBack: () => void;
  onRequireAuth: () => void;
  onOpenMessages: (recipientId: string, subject: string) => void;
  onOpenVirtualRoom?: (roomId: string) => void;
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
  onOpenVirtualRoom,
}) => {
  const {
    state,
    currentUser,
    isEnrolled,
    getEnrollment,
    purchaseCourse,
    hasPendingOrder,
    hasVirtualRoomAccess,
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
  const [resolvedCloudVideoUrl, setResolvedCloudVideoUrl] = useState<string | null>(null);
  const [loadingCloudVideo, setLoadingCloudVideo] = useState(false);
  const [cloudVideoError, setCloudVideoError] = useState<string | null>(null);
  const [downloadingMaterial, setDownloadingMaterial] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const autoAdvancedLessonRef = useRef<string | null>(null);
  const [partElapsedSec, setPartElapsedSec] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleStageFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => {});
    } else if (videoRef.current && 'webkitEnterFullscreen' in videoRef.current) {
      try {
        (videoRef.current as HTMLVideoElement & { webkitEnterFullscreen: () => void }).webkitEnterFullscreen();
      } catch {
        // ignore if unsupported
      }
    }
  };

  const enrolled = course ? isEnrolled(course.id) : false;
  const pendingPurchase =
    course && !enrolled ? hasPendingOrder('course', course.id) : false;
  const rejectedOrder =
    course && currentUser && !enrolled
      ? state.orders.find(
          (o) =>
            o.buyerId === currentUser.id &&
            o.itemType === 'course' &&
            o.itemId === course.id &&
            o.status === 'rejected'
        )
      : undefined;
  const isOwnerOrAdmin = Boolean(
    course &&
      (currentUser?.id === course.instructorId ||
        currentUser?.role === 'main_admin' ||
        currentUser?.role === 'aux_admin')
  );
  const hasAccess = enrolled || isOwnerOrAdmin;

  let activeLesson: Lesson | null = null;
  if (course) {
    for (const mod of course.modules) {
      const found = mod.lessons.find((l) => l.id === activeLessonId);
      if (found) {
        activeLesson = found;
        break;
      }
    }
    if (!activeLesson && firstLesson) activeLesson = firstLesson;
  }

  const activeLessonVideoRaw = activeLesson?.videoUrl || '';

  useEffect(() => {
    setIsPlaying(false);
    setPlayProgressPct(0);
    setPartElapsedSec(0);
    autoAdvancedLessonRef.current = null;
  }, [activeLessonId]);

  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;
    setCloudVideoError(null);

    if (hasAccess && activeLessonVideoRaw.startsWith('klmedia://')) {
      setLoadingCloudVideo(true);
      setResolvedCloudVideoUrl(null);
      resolvePlatformMediaBlob(activeLessonVideoRaw)
        .then((res) => {
          if (!active) {
            if (res.isObjectUrl) URL.revokeObjectURL(res.objectUrl);
            return;
          }
          if (res.isObjectUrl) createdBlobUrl = res.objectUrl;
          setResolvedCloudVideoUrl(res.objectUrl);
          setLoadingCloudVideo(false);
        })
        .catch((err) => {
          if (!active) return;
          setLoadingCloudVideo(false);
          setCloudVideoError(
            err instanceof Error ? err.message : 'Não foi possível carregar o vídeo da aula.'
          );
        });
    } else {
      setLoadingCloudVideo(false);
      setResolvedCloudVideoUrl(null);
    }

    return () => {
      active = false;
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [hasAccess, activeLessonVideoRaw]);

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

  const linkedVirtualRooms = state.virtualRooms.filter(
    (vr) =>
      vr.courseId === course.id &&
      vr.status === 'published' &&
      vr.instructorPaid !== false
  );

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

  const handleDownloadMaterial = async (lesson: Lesson) => {
    if (lesson.materialUrl) {
      if (lesson.materialUrl.startsWith('klmedia://')) {
        setDownloadingMaterial(true);
        try {
          const resolved = await resolvePlatformMediaBlob(lesson.materialUrl);
          const a = document.createElement('a');
          a.href = resolved.objectUrl;
          a.download = lesson.materialFileName || resolved.fileName || 'Material_KLASSORA';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          if (resolved.isObjectUrl) {
            window.setTimeout(() => URL.revokeObjectURL(resolved.objectUrl), 1500);
          }
        } catch (err) {
          setToast(
            err instanceof Error ? err.message : 'Erro ao descarregar o material da aula.'
          );
          window.setTimeout(() => setToast(null), 4000);
        } finally {
          setDownloadingMaterial(false);
        }
        return;
      }

      const a = document.createElement('a');
      a.href = lesson.materialUrl;
      a.download = lesson.materialFileName || 'Material_KLASSORA';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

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
  const isPendingVideo = Boolean(activeLesson && activeLesson.videoUrl === 'builtin://pending');
  const isCloudDbVideo = Boolean(
    activeLesson && activeLesson.videoUrl.startsWith('klmedia://')
  );
  const playableDirectVideoUrl = isCloudDbVideo
    ? resolvedCloudVideoUrl
    : activeLesson?.videoUrl || null;
  const isDirectVideo = Boolean(
    activeLesson &&
      !ytEmbed &&
      !isPendingVideo &&
      !activeLesson.videoUrl.startsWith('builtin://') &&
      (isCloudDbVideo ||
        /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(activeLesson.videoUrl) ||
        activeLesson.videoUrl.includes('firebasestorage.googleapis.com') ||
        activeLesson.videoUrl.includes('storage.googleapis.com') ||
        activeLesson.videoUrl.startsWith('data:video') ||
        activeLesson.videoUrl.startsWith('blob:') ||
        activeLesson.videoUrl.startsWith('http'))
  );

  const flatLessons = course.modules.flatMap((m) => m.lessons);
  const activeLessonIndex = activeLesson
    ? flatLessons.findIndex((l) => l.id === activeLesson.id)
    : -1;
  const prevLesson = activeLessonIndex > 0 ? flatLessons[activeLessonIndex - 1] : null;
  const nextLesson =
    activeLessonIndex >= 0 && activeLessonIndex < flatLessons.length - 1
      ? flatLessons[activeLessonIndex + 1]
      : null;

  return (
    <div className={`${hasAccess ? 'max-w-[1480px]' : 'max-w-7xl'} mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar ao catálogo de cursos</span>
        </button>

        {hasAccess && activeLesson && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-800">{course.title}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Aula {activeLessonIndex + 1} de {flatLessons.length}
            </span>
          </div>
        )}
      </div>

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

      {/* Full-Width Cinema Video Stage for Enrolled Students & Instructors */}
      {hasAccess && activeLesson && (
        <section
          ref={stageRef}
          className="bg-slate-950 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl"
        >
          {/* Sleek Studio Header */}
          <div className="px-4 sm:px-6 py-3 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="px-2 py-0.5 rounded bg-[#0F766E]/30 border border-[#0F766E]/60 text-[11px] font-bold text-emerald-300 shrink-0 tabular-nums">
                Aula {activeLessonIndex + 1}/{flatLessons.length}
              </span>
              <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                {activeLesson.title}
              </h2>
              {activeLesson.videoTotalParts && activeLesson.videoTotalParts > 1 && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-500/20 border border-teal-400/40 text-[11px] font-bold text-teal-200 shrink-0">
                  <Layers className="w-3 h-3" />
                  <span>
                    Parte {activeLesson.videoPartNumber || 1}/{activeLesson.videoTotalParts}
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!prevLesson}
                onClick={() => prevLesson && setActiveLessonId(prevLesson.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Aula anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Anterior</span>
              </button>
              <button
                type="button"
                disabled={!nextLesson}
                onClick={() => nextLesson && setActiveLessonId(nextLesson.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Próxima aula"
              >
                <span className="hidden sm:inline">Próxima</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleStageFullscreen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] cursor-pointer"
                title={isFullscreen ? 'Sair do ecrã inteiro' : 'Ver em ecrã inteiro'}
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Reduzir</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Ecrã Inteiro</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Spacious Video Viewport */}
          <div
            className={`w-full bg-black relative flex flex-col justify-between ${
              isFullscreen
                ? 'h-[calc(100vh-56px)]'
                : 'aspect-video min-h-[260px] sm:min-h-[440px] lg:min-h-[540px] max-h-[76vh]'
            }`}
          >
                {ytEmbed ? (
                  <iframe
                    src={ytEmbed}
                    title={activeLesson.title}
                    className="w-full h-full"
                    allowFullScreen
                  />
                ) : isDirectVideo ? (
                  loadingCloudVideo ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-white bg-[#0F172A]">
                      <div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                      <p className="text-xs sm:text-sm text-slate-300">
                        A carregar vídeo da aula na plataforma...
                      </p>
                    </div>
                  ) : cloudVideoError ? (
                    <div className="w-full h-full p-6 flex flex-col items-center justify-center text-center text-white bg-[#0F172A] space-y-2">
                      <p className="text-sm font-semibold text-red-300">{cloudVideoError}</p>
                    </div>
                  ) : playableDirectVideoUrl ? (
                    <video
                      ref={videoRef}
                      key={`${activeLesson.id}-${playableDirectVideoUrl}`}
                      src={playableDirectVideoUrl}
                      controls
                      playsInline
                      controlsList="nodownload"
                      onContextMenu={(e) => e.preventDefault()}
                      onLoadedMetadata={() => {
                        const el = videoRef.current;
                        if (
                          el &&
                          typeof activeLesson.videoStartSeconds === 'number' &&
                          activeLesson.videoStartSeconds > 0
                        ) {
                          try {
                            el.currentTime = activeLesson.videoStartSeconds;
                          } catch {
                            // ignore seek error before ready
                          }
                        }
                      }}
                      onTimeUpdate={() => {
                        const el = videoRef.current;
                        if (!el) return;
                        const start = activeLesson.videoStartSeconds ?? 0;
                        const end = activeLesson.videoEndSeconds;
                        setPartElapsedSec(Math.max(0, el.currentTime - start));
                        if (
                          typeof end === 'number' &&
                          end > start &&
                          el.currentTime >= end - 0.15
                        ) {
                          el.pause();
                          if (autoAdvancedLessonRef.current !== activeLesson.id) {
                            autoAdvancedLessonRef.current = activeLesson.id;
                            const flat = course.modules.flatMap((m) => m.lessons);
                            const idx = flat.findIndex((l) => l.id === activeLesson!.id);
                            if (idx >= 0 && idx < flat.length - 1) {
                              const next = flat[idx + 1];
                              if (
                                next.videoUrl === activeLesson.videoUrl &&
                                (next.videoPartNumber || 0) > (activeLesson.videoPartNumber || 0)
                              ) {
                                setToast(`A avançar para ${next.title}...`);
                                window.setTimeout(() => setToast(null), 3500);
                                setActiveLessonId(next.id);
                              }
                            }
                          }
                        }
                      }}
                      onEnded={() => {
                        if (autoAdvancedLessonRef.current === activeLesson.id) return;
                        const flat = course.modules.flatMap((m) => m.lessons);
                        const idx = flat.findIndex((l) => l.id === activeLesson!.id);
                        if (idx >= 0 && idx < flat.length - 1) {
                          const next = flat[idx + 1];
                          if (
                            next.videoUrl === activeLesson.videoUrl &&
                            (next.videoPartNumber || 0) > (activeLesson.videoPartNumber || 0)
                          ) {
                            autoAdvancedLessonRef.current = activeLesson.id;
                            setToast(`A avançar para ${next.title}...`);
                            window.setTimeout(() => setToast(null), 3500);
                            setActiveLessonId(next.id);
                          }
                        }
                      }}
                      className="w-full h-full bg-black"
                    />
                  ) : null
                ) : isPendingVideo ? (
                  <div className="w-full h-full p-6 sm:p-10 flex flex-col items-center justify-center text-center text-white bg-gradient-to-br from-[#0F172A] via-[#13292B] to-[#0F172A] space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      Vídeo da Aula em Preparação
                    </p>
                    <h2 className="text-lg sm:text-xl font-bold text-white">
                      {activeLesson.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-md leading-relaxed">
                      O formador ainda não carregou o ficheiro de vídeo gravado para esta aula. Assim
                      que o vídeo for enviado dentro da plataforma, aparecerá aqui automaticamente.
                    </p>
                  </div>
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

          {/* Lesson Controls & Materials Strip directly beneath the cinema screen */}
          <div className="p-5 sm:p-6 bg-white space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs text-slate-500">Lição atual</p>
                  {activeLesson.videoTotalParts && activeLesson.videoTotalParts > 1 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-50 border border-teal-200 text-[11px] font-bold text-[#0F766E]">
                      <Layers className="w-3 h-3" />
                      <span>
                        Parte {activeLesson.videoPartNumber || 1} de{' '}
                        {activeLesson.videoTotalParts}
                      </span>
                      {typeof activeLesson.videoStartSeconds === 'number' &&
                        typeof activeLesson.videoEndSeconds === 'number' && (
                          <span className="font-mono font-normal text-teal-800">
                            · {formatSecondsMmSs(partElapsedSec)} /{' '}
                            {formatSecondsMmSs(
                              Math.max(
                                1,
                                activeLesson.videoEndSeconds - activeLesson.videoStartSeconds
                              )
                            )}
                          </span>
                        )}
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                  {activeLesson.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
                disabled={downloadingMaterial}
                onClick={() => void handleDownloadMaterial(activeLesson!)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {downloadingMaterial
                    ? 'A preparar material...'
                    : activeLesson.materialUrl
                    ? `Abrir / Descarregar ${activeLesson.materialFileName || 'Material'}`
                    : activeLesson.materialDownloadLabel || 'Descarregar Resumo'}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Content Overview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Course Info / Cover (if not enrolled) + Q&A + Syllabus */}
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

          {!hasAccess && (
            <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative shadow-sm">
              <SmartImage
                src={course.imageUrl}
                alt={course.title}
                title={course.title}
                kind="course"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Direct Student <-> Instructor Q&A right inside the course */}
          {hasAccess && (
            <CourseQuestionsPanel
              courseId={course.id}
              instructorId={course.instructorId}
              mode={isOwnerOrAdmin ? 'instructor' : 'student'}
              enrollmentId={enrollment?.id}
              activeLessonId={activeLesson?.id}
              activeLessonTitle={activeLesson?.title}
              onOpenMessages={() =>
                onOpenMessages(course.instructorId, `Dúvida sobre o curso: ${course.title}`)
              }
              onOpenVirtualRoom={onOpenVirtualRoom}
              linkedVirtualRooms={linkedVirtualRooms}
            />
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
                            <span className="text-sm font-medium text-slate-800 truncate flex items-center gap-2">
                              <span className="truncate">{lesson.title}</span>
                              {lesson.videoTotalParts && lesson.videoTotalParts > 1 && (
                                <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-[#0F766E] border border-teal-200">
                                  P{lesson.videoPartNumber || 1}/{lesson.videoTotalParts}
                                </span>
                              )}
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
                  <li>Acesso completo a todos os módulos e vídeo-aulas após aprovação</li>
                  <li>Materiais complementares incluídos</li>
                  <li>Certificado digital emitido após 100% de conclusão</li>
                  <li>Comunicação direta com o formador</li>
                </ul>

                {isOwnerOrAdmin ? (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    Tem acesso de visualização como Formador/Administrador.
                  </div>
                ) : pendingPurchase ? (
                  <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
                    <p className="font-bold">Pagamento Submetido · Aguarda Aprovação</p>
                    <p>
                      O seu pagamento e comprovativo foram enviados para o Administrador Principal. As vídeo-aulas serão desbloqueadas automaticamente após a aprovação.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {rejectedOrder && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                        Pedido anterior rejeitado:{' '}
                        <strong>{rejectedOrder.rejectionReason || 'Comprovativo inválido.'}</strong>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleBuyClick}
                      className="w-full py-3 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg transition-colors cursor-pointer"
                    >
                      Comprar e Submeter para Aprovação
                    </button>
                  </div>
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

          {linkedVirtualRooms.length > 0 && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E] uppercase tracking-wider">
                <Radio className="w-4 h-4" />
                <span>Pacote Avançado · Sala Virtual Ao Vivo</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Quer aprofundar este curso gravado diretamente com o formador? Participe numa Sala
                Virtual paga com áudio, vídeo ao vivo e chat único.
              </p>
              <div className="space-y-2.5">
                {linkedVirtualRooms.map((vr) => {
                  const roomAccess = hasVirtualRoomAccess(vr.id);
                  const roomPending = !roomAccess && hasPendingOrder('virtual_room', vr.id);
                  return (
                    <div
                      key={vr.id}
                      className="bg-white border border-emerald-200 rounded-lg p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 leading-snug">
                            {vr.title}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{vr.scheduleLabel}</p>
                        </div>
                        {vr.isLive && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold shrink-0">
                            AO VIVO
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">Valor do lugar</span>
                        <span className="text-base font-bold text-[#0F766E] tabular-nums">
                          {formatKz(vr.priceKz)}
                        </span>
                      </div>
                      {roomPending ? (
                        <p className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5 text-center">
                          Pagamento submetido · Aguarda Admin
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!currentUser) {
                              onRequireAuth();
                              return;
                            }
                            onOpenVirtualRoom?.(vr.id);
                          }}
                          className="w-full py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                        >
                          {roomAccess
                            ? 'Entrar na Sala Virtual'
                            : `Pagar e Entrar (${formatKz(vr.priceKz)})`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      {showCheckout && (
        <CheckoutModal
          itemTitle={course.title}
          itemType="course"
          sellerName={course.instructorName}
          priceKz={course.priceKz}
          onConfirm={async (method, ref, proof) => {
            const res = await purchaseCourse(course.id, method, ref, proof);
            if (res.ok) {
              setToast(res.message);
            }
            return res;
          }}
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
