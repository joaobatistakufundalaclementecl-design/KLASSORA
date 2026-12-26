import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Paperclip,
  Video,
  X,
} from 'lucide-react';
import { Book, Course, Lesson } from '../types';
import {
  formatKz,
  getCourseTotalLessons,
  getCourseTotalMinutes,
} from '../utils/format';
import {
  formatBytesReadable,
  resolvePlatformMediaBlob,
} from '../utils/mediaStorage';
import { SmartImage } from './SmartImage';
import { VideoStudioStage } from './VideoStudioStage';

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

interface AdminCourseVideoInspectorModalProps {
  course: Course;
  isMainAdmin: boolean;
  onClose: () => void;
  onSetStatus: (status: Course['status']) => Promise<void>;
  onOpenCoursePage: () => void;
}

export const AdminCourseVideoInspectorModal: React.FC<
  AdminCourseVideoInspectorModalProps
> = ({ course, isMainAdmin, onClose, onSetStatus, onOpenCoursePage }) => {
  const flatLessons = course.modules.flatMap((m) =>
    m.lessons.map((l) => ({ moduleTitle: m.title, lesson: l }))
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    flatLessons[0]?.lesson.id || ''
  );
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [downloadingMat, setDownloadingMat] = useState(false);
  const [busyStatus, setBusyStatus] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const selectedEntry =
    flatLessons.find((e) => e.lesson.id === selectedLessonId) || flatLessons[0] || null;
  const activeLesson: Lesson | null = selectedEntry?.lesson || null;
  const activeVideoRaw = activeLesson?.videoUrl || '';

  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;
    setVideoError(null);

    if (activeVideoRaw.startsWith('klmedia://')) {
      setLoadingVideo(true);
      setResolvedUrl(null);
      resolvePlatformMediaBlob(activeVideoRaw)
        .then((res) => {
          if (!active) {
            if (res.isObjectUrl) URL.revokeObjectURL(res.objectUrl);
            return;
          }
          if (res.isObjectUrl) createdBlobUrl = res.objectUrl;
          setResolvedUrl(res.objectUrl);
          setLoadingVideo(false);
        })
        .catch((err) => {
          if (!active) return;
          setLoadingVideo(false);
          setVideoError(
            err instanceof Error ? err.message : 'Não foi possível carregar o vídeo.'
          );
        });
    } else {
      setLoadingVideo(false);
      setResolvedUrl(null);
    }

    return () => {
      active = false;
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [activeVideoRaw]);

  const ytEmbed = activeLesson ? getYouTubeEmbedUrl(activeLesson.videoUrl) : null;
  const isPendingVideo = Boolean(
    activeLesson &&
      (!activeLesson.videoUrl || activeLesson.videoUrl === 'builtin://pending')
  );
  const isCloudVideo = Boolean(
    activeLesson && activeLesson.videoUrl.startsWith('klmedia://')
  );
  const playableUrl = isCloudVideo ? resolvedUrl : activeLesson?.videoUrl || null;
  const isDirectVideo = Boolean(
    activeLesson &&
      !ytEmbed &&
      !isPendingVideo &&
      !activeLesson.videoUrl.startsWith('builtin://') &&
      playableUrl
  );

  const totalLessons = getCourseTotalLessons(course.modules);
  const totalMinutes = getCourseTotalMinutes(course.modules);
  const lessonsWithVideo = flatLessons.filter(
    (e) =>
      e.lesson.videoUrl &&
      e.lesson.videoUrl !== 'builtin://pending' &&
      !e.lesson.videoUrl.startsWith('builtin://')
  ).length;
  const lessonsWithMaterial = flatLessons.filter((e) =>
    Boolean(e.lesson.materialUrl)
  ).length;
  const hasCustomCover = Boolean(
    course.imageUrl && course.imageUrl.trim().length > 0
  );

  const handleDownloadMaterial = async (lesson: Lesson) => {
    if (!lesson.materialUrl) return;
    setDownloadingMat(true);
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
    } catch {
      setVideoError('Não foi possível descarregar o material desta aula.');
    } finally {
      setDownloadingMat(false);
    }
  };

  const applyStatus = async (status: Course['status']) => {
    setBusyStatus(true);
    try {
      await onSetStatus(status);
    } finally {
      setBusyStatus(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-[1380px] max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#0F766E]">
              Inspeção de Qualidade · Curso e Vídeos
            </p>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              {course.title}
            </h3>
            <p className="text-xs text-slate-600 truncate">
              Formador: <strong>{course.instructorName}</strong> · {course.category} ·{' '}
              {formatKz(course.priceKz)} · {totalLessons} aula(s) · {totalMinutes} min
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCoursePage}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir Página</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar inspeção"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Quality Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-center gap-2.5">
              {hasCustomCover ? (
                <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <div>
                <p className="font-bold text-slate-900">Capa do Curso</p>
                <p className="text-slate-500">{hasCustomCover ? 'Presente' : 'Em falta'}</p>
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-center gap-2.5">
              {lessonsWithVideo === totalLessons && totalLessons > 0 ? (
                <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <div>
                <p className="font-bold text-slate-900">Vídeos Carregados</p>
                <p className="text-slate-500 tabular-nums">
                  {lessonsWithVideo} de {totalLessons} aula(s)
                </p>
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-center gap-2.5">
              <Paperclip className="w-4 h-4 text-[#0F766E] shrink-0" />
              <div>
                <p className="font-bold text-slate-900">Materiais Anexados</p>
                <p className="text-slate-500 tabular-nums">
                  {lessonsWithMaterial} aula(s) com ficheiro
                </p>
              </div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-white flex items-center gap-2.5">
              <Video className="w-4 h-4 text-[#0F766E] shrink-0" />
              <div>
                <p className="font-bold text-slate-900">Estado Atual</p>
                <p className="text-slate-600 font-semibold">
                  {course.status === 'published'
                    ? 'Publicado'
                    : course.status === 'pending_approval'
                    ? 'Aguarda Aprovação'
                    : course.status === 'rejected'
                    ? 'Rejeitado'
                    : 'Arquivado'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Video Stage matching Virtual Room */}
            <div className="lg:col-span-8 space-y-4">
              {activeLesson ? (
                <VideoStudioStage
                  title={activeLesson.title}
                  badge={
                    <>
                      <span className="px-2 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold uppercase shrink-0">
                        {activeLesson.videoSourceType === 'recording'
                          ? 'Gravado na Plataforma'
                          : isPendingVideo
                          ? 'Sem Vídeo'
                          : 'Vídeo Carregado'}
                      </span>
                      {activeLesson.videoTotalParts && activeLesson.videoTotalParts > 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-500/20 border border-teal-400/40 text-[10px] font-bold text-teal-200 shrink-0">
                          <Layers className="w-3 h-3" />
                          <span>
                            P{activeLesson.videoPartNumber || 1}/{activeLesson.videoTotalParts}
                          </span>
                        </span>
                      )}
                    </>
                  }
                >
                  {ytEmbed ? (
                    <iframe
                      src={ytEmbed}
                      title={activeLesson.title}
                      className="w-full h-full"
                      allowFullScreen
                    />
                  ) : loadingVideo ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-white bg-slate-900">
                      <div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                      <p className="text-xs text-slate-300">
                        A carregar vídeo para inspeção...
                      </p>
                    </div>
                  ) : videoError ? (
                    <div className="w-full h-full flex items-center justify-center p-6 text-center text-red-300 text-sm bg-slate-900">
                      {videoError}
                    </div>
                  ) : isDirectVideo && playableUrl ? (
                    <video
                      ref={videoRef}
                      key={`${activeLesson.id}-${playableUrl}`}
                      src={playableUrl}
                      controls
                      playsInline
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
                            // ignore seek error
                          }
                        }
                      }}
                      className="w-full h-full bg-black object-contain"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-300 bg-slate-900 space-y-2">
                      <Video className="w-10 h-10 text-slate-500" />
                      <p className="text-sm font-semibold text-white">
                        Esta aula ainda não tem ficheiro de vídeo carregado
                      </p>
                      <p className="text-xs text-slate-400 max-w-md">
                        Peça ao formador para carregar ou gravar o vídeo antes de aprovar o curso.
                      </p>
                    </div>
                  )}
                </VideoStudioStage>
              ) : (
                <div className="p-10 rounded-xl bg-slate-100 text-center text-sm text-slate-600">
                  Este curso ainda não possui aulas cadastradas.
                </div>
              )}

              {activeLesson && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      Resumo / Material da Aula: {activeLesson.title}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {activeLesson.materialSummary || 'Sem descrição adicional.'}
                    </p>
                    {activeLesson.videoFileName && (
                      <p className="text-[11px] text-slate-500">
                        Ficheiro: <strong>{activeLesson.videoFileName}</strong>
                      </p>
                    )}
                  </div>
                  {activeLesson.materialUrl && (
                    <button
                      type="button"
                      disabled={downloadingMat}
                      onClick={() => void handleDownloadMaterial(activeLesson)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#0F766E] bg-white hover:bg-emerald-50 border border-emerald-200 shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {downloadingMat
                          ? 'A preparar...'
                          : activeLesson.materialFileName || 'Descarregar Material'}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right: Cover + Description + Lessons List */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                <div className="aspect-video bg-slate-100">
                  <SmartImage
                    src={course.imageUrl}
                    alt={course.title}
                    title={course.title}
                    kind="course"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3.5 space-y-1">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">Capa e Descrição</p>
                  <p className="text-xs text-slate-700 leading-relaxed line-clamp-4">
                    {course.description}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-800">
                  Aulas do Curso ({flatLessons.length})
                </div>
                <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100">
                  {flatLessons.map(({ moduleTitle, lesson }, idx) => {
                    const selected = activeLesson?.id === lesson.id;
                    const hasRealVideo =
                      Boolean(lesson.videoUrl) &&
                      lesson.videoUrl !== 'builtin://pending' &&
                      !lesson.videoUrl.startsWith('builtin://');
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setSelectedLessonId(lesson.id)}
                        className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-emerald-50 border-l-4 border-[#0F766E]'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] text-slate-500 truncate">
                              {idx + 1}. {moduleTitle}
                            </p>
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {lesson.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  hasRealVideo
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {hasRealVideo ? 'Vídeo OK' : 'Sem vídeo'}
                              </span>
                              {lesson.videoTotalParts && lesson.videoTotalParts > 1 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-[#0F766E] border border-teal-200">
                                  P{lesson.videoPartNumber || 1}/{lesson.videoTotalParts}
                                </span>
                              )}
                              {lesson.materialUrl && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                  Material
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                            {lesson.durationMinutes}m
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
          >
            Fechar Inspeção
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {course.status !== 'published' && (
              <button
                type="button"
                disabled={busyStatus}
                onClick={() => void applyStatus('published')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                Aprovar e Publicar Curso
              </button>
            )}
            {isMainAdmin && course.status === 'pending_approval' && (
              <button
                type="button"
                disabled={busyStatus}
                onClick={() => void applyStatus('rejected')}
                className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                Rejeitar Curso
              </button>
            )}
            {course.status === 'published' && (
              <button
                type="button"
                disabled={busyStatus}
                onClick={() => void applyStatus('archived')}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                Arquivar Curso
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface AdminBookQualityInspectorModalProps {
  book: Book;
  isMainAdmin: boolean;
  onClose: () => void;
  onSetStatus: (status: Book['status']) => Promise<void>;
}

export const AdminBookQualityInspectorModal: React.FC<
  AdminBookQualityInspectorModalProps
> = ({ book, isMainAdmin, onClose, onSetStatus }) => {
  const [resolvedFileUrl, setResolvedFileUrl] = useState<string | null>(null);
  const [resolvedContentType, setResolvedContentType] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [busyStatus, setBusyStatus] = useState(false);

  const fileRaw = book.fileUrl || '';
  const requiresDigitalFile = book.format !== 'Físico (Entrega)';
  const hasFile = Boolean(fileRaw);
  const hasCover = Boolean(book.imageUrl && book.imageUrl.trim().length > 0);
  const hasGoodDescription = Boolean(book.description && book.description.trim().length >= 20);

  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;
    setFileError(null);

    if (fileRaw) {
      setLoadingFile(true);
      resolvePlatformMediaBlob(fileRaw)
        .then((res) => {
          if (!active) {
            if (res.isObjectUrl) URL.revokeObjectURL(res.objectUrl);
            return;
          }
          if (res.isObjectUrl) createdBlobUrl = res.objectUrl;
          setResolvedFileUrl(res.objectUrl);
          setResolvedContentType(res.contentType || '');
          setLoadingFile(false);
        })
        .catch((err) => {
          if (!active) return;
          setLoadingFile(false);
          setFileError(
            err instanceof Error ? err.message : 'Não foi possível abrir o ficheiro do livro.'
          );
        });
    } else {
      setLoadingFile(false);
      setResolvedFileUrl(null);
      setResolvedContentType('');
    }

    return () => {
      active = false;
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [fileRaw]);

  const isPdf =
    resolvedContentType.toLowerCase().includes('pdf') ||
    (book.fileName || '').toLowerCase().endsWith('.pdf');

  const applyStatus = async (status: Book['status']) => {
    setBusyStatus(true);
    try {
      await onSetStatus(status);
    } finally {
      setBusyStatus(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-slate-50">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#0F766E]">
              Inspeção de Qualidade · Livro Publicado
            </p>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              {book.title}
            </h3>
            <p className="text-xs text-slate-600 truncate">
              Autor: <strong>{book.author}</strong> · Vendedor:{' '}
              <strong>{book.sellerName}</strong> · {book.format} · {formatKz(book.priceKz)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar inspeção do livro"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Cover + Metadata + Quality Checklist */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[3/4] max-w-[260px] mx-auto shadow-sm">
                <SmartImage
                  src={book.imageUrl}
                  alt={book.title}
                  title={book.title}
                  kind="book"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <p className="font-bold text-slate-900">Verificação de Qualidade</p>
                <div className="flex items-center gap-2">
                  {hasCover ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span>Capa do livro: {hasCover ? 'Carregada' : 'Em falta'}</span>
                </div>
                <div className="flex items-center gap-2">
                  {hasFile || !requiresDigitalFile ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span>
                    Ficheiro digital:{' '}
                    {hasFile
                      ? `${book.fileName || 'Anexado'}${
                          book.fileSizeBytes
                            ? ` (${formatBytesReadable(book.fileSizeBytes)})`
                            : ''
                        }`
                      : requiresDigitalFile
                      ? 'Em falta (obrigatório para digital)'
                      : 'Não aplicável (físico)'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {hasGoodDescription ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span>
                    Descrição: {hasGoodDescription ? 'Completa' : 'Muito curta'}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                  <div>
                    <span className="block text-slate-400">Categoria</span>
                    <strong className="text-slate-800">{book.category}</strong>
                  </div>
                  <div>
                    <span className="block text-slate-400">Stock</span>
                    <strong className="text-slate-800 tabular-nums">{book.stock}</strong>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1 text-xs">
                <p className="font-bold text-slate-900">Descrição do Livro</p>
                <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
                  {book.description}
                </p>
              </div>
            </div>

            {/* Right: Inline Book File Preview */}
            <div className="lg:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#0F766E]" />
                  <span>Pré-visualização do Ficheiro do Livro</span>
                </p>
                {resolvedFileUrl && (
                  <a
                    href={resolvedFileUrl}
                    download={book.fileName || `${book.title}.pdf`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descarregar ({book.fileName || 'Livro'})</span>
                  </a>
                )}
              </div>

              {loadingFile ? (
                <div className="h-[460px] rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-3 text-slate-600">
                  <div className="w-8 h-8 border-2 border-[#0F766E] border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs">A carregar ficheiro do livro para verificação...</p>
                </div>
              ) : fileError ? (
                <div className="h-[320px] rounded-xl bg-red-50 border border-red-200 flex flex-col items-center justify-center p-6 text-center text-red-800 text-xs space-y-2">
                  <AlertCircle className="w-8 h-8 text-red-600" />
                  <p className="font-semibold">{fileError}</p>
                </div>
              ) : !hasFile ? (
                <div className="h-[320px] rounded-xl bg-amber-50 border border-amber-200 flex flex-col items-center justify-center p-6 text-center text-amber-900 text-xs space-y-2">
                  <FileText className="w-10 h-10 text-amber-600" />
                  <p className="font-bold text-sm">
                    {requiresDigitalFile
                      ? 'Nenhum ficheiro PDF/EPUB foi anexado a este livro'
                      : 'Livro físico (entrega presencial / sem ficheiro digital)'}
                  </p>
                  <p className="max-w-md text-amber-800">
                    {requiresDigitalFile
                      ? 'Recomenda-se rejeitar ou solicitar ao vendedor que anexe o ficheiro completo antes de aprovar a venda.'
                      : 'Verifique a capa, o título, o autor, o stock e a descrição ao lado.'}
                  </p>
                </div>
              ) : resolvedFileUrl && isPdf ? (
                <div className="rounded-xl overflow-hidden border border-slate-300 bg-slate-900 h-[560px]">
                  <iframe
                    src={resolvedFileUrl}
                    title={`Pré-visualização de ${book.title}`}
                    className="w-full h-full bg-white"
                  />
                </div>
              ) : resolvedFileUrl ? (
                <div className="h-[320px] rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <FileText className="w-12 h-12 text-[#0F766E]" />
                  <p className="text-sm font-bold text-slate-900">
                    {book.fileName || 'Ficheiro digital anexado'}
                  </p>
                  <p className="text-xs text-slate-600 max-w-md">
                    Este formato ({book.fileName?.split('.').pop()?.toUpperCase() || 'EPUB/DOCX'})
                    não tem visualização direta no navegador. Descarregue o ficheiro para
                    inspecionar a qualidade completa.
                  </p>
                  <a
                    href={resolvedFileUrl}
                    download={book.fileName || book.title}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descarregar para Inspecionar</span>
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
          >
            Fechar Inspeção
          </button>
          {isMainAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              {book.status !== 'published' && (
                <button
                  type="button"
                  disabled={busyStatus}
                  onClick={() => void applyStatus('published')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  Aprovar e Publicar Livro
                </button>
              )}
              {book.status === 'pending_approval' && (
                <button
                  type="button"
                  disabled={busyStatus}
                  onClick={() => void applyStatus('rejected')}
                  className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  Rejeitar Livro
                </button>
              )}
              {book.status === 'published' && (
                <button
                  type="button"
                  disabled={busyStatus}
                  onClick={() => void applyStatus('archived')}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  Arquivar Livro
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
