import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Monitor,
  Paperclip,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  resolvePlatformMediaBlob,
  UploadCancelHandle,
  uploadPlatformMedia,
} from '../utils/mediaStorage';

interface LessonMediaUploaderProps {
  videoUrl: string;
  videoFileName?: string;
  videoSourceType?: 'upload' | 'recording' | 'builtin';
  materialUrl?: string;
  materialFileName?: string;
  materialSummary: string;
  onChange: (patch: {
    videoUrl?: string;
    videoFileName?: string;
    videoSourceType?: 'upload' | 'recording' | 'builtin';
    materialUrl?: string;
    materialFileName?: string;
    materialSummary?: string;
    durationMinutes?: number;
  }) => void;
  onUploadingStateChange?: (busy: boolean) => void;
}

export const LessonMediaUploader: React.FC<LessonMediaUploaderProps> = ({
  videoUrl,
  videoFileName,
  videoSourceType,
  materialUrl,
  materialFileName,
  materialSummary,
  onChange,
  onUploadingStateChange,
}) => {
  const { currentUser } = usePlatform();
  const [videoTab, setVideoTab] = useState<'upload' | 'record'>('upload');

  // Upload progress state
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [materialProgress, setMaterialProgress] = useState<number | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [resolvedCloudPreviewUrl, setResolvedCloudPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // In-browser recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedPreviewUrl, setRecordedPreviewUrl] = useState<string | null>(null);

  const videoCancelRef = useRef<UploadCancelHandle | null>(null);
  const materialCancelRef = useRef<UploadCancelHandle | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    onUploadingStateChange?.(videoProgress !== null || materialProgress !== null);
  }, [videoProgress, materialProgress, onUploadingStateChange]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Resolve existing klmedia:// video when opening an existing lesson for editing
  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;

    if (!localPreviewUrl && videoUrl && videoUrl.startsWith('klmedia://')) {
      resolvePlatformMediaBlob(videoUrl)
        .then((res) => {
          if (!active) {
            if (res.isObjectUrl) URL.revokeObjectURL(res.objectUrl);
            return;
          }
          if (res.isObjectUrl) createdBlobUrl = res.objectUrl;
          setResolvedCloudPreviewUrl(res.objectUrl);
        })
        .catch(() => {
          if (active) setResolvedCloudPreviewUrl(null);
        });
    } else {
      setResolvedCloudPreviewUrl(null);
    }

    return () => {
      active = false;
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [videoUrl, localPreviewUrl]);

  useEffect(() => {
    return () => {
      videoCancelRef.current?.cancel();
      materialCancelRef.current?.cancel();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
      if (recordedPreviewUrl) URL.revokeObjectURL(recordedPreviewUrl);
    };
  }, [localPreviewUrl, recordedPreviewUrl]);

  const detectDurationFromUrl = (objectOrRemoteUrl: string) => {
    const el = document.createElement('video');
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        const mins = Math.max(1, Math.round(el.duration / 60));
        onChange({ durationMinutes: mins });
      }
    };
    el.src = objectOrRemoteUrl;
  };

  const uploadVideoFile = async (
    file: File | Blob,
    displayFileName: string,
    source: 'upload' | 'recording'
  ) => {
    setUploadError(null);
    if (!currentUser) {
      setUploadError('Inicie sessão para enviar vídeos.');
      return;
    }

    const preview = URL.createObjectURL(file);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(preview);
    detectDurationFromUrl(preview);
    setVideoProgress(1);

    try {
      const result = await uploadPlatformMedia({
        ownerId: currentUser.id,
        file,
        fileName: displayFileName,
        kind: 'video',
        onProgress: (pct) => setVideoProgress(pct),
        registerCancel: (handle) => {
          videoCancelRef.current = handle;
        },
      });
      onChange({
        videoUrl: result.url,
        videoFileName: result.fileName,
        videoSourceType: source,
      });
      setVideoProgress(null);
      videoCancelRef.current = null;
      setRecordedBlob(null);
    } catch (err) {
      setVideoProgress(null);
      videoCancelRef.current = null;
      URL.revokeObjectURL(preview);
      setLocalPreviewUrl(null);
      setUploadError(err instanceof Error ? err.message : 'Não foi possível enviar o vídeo.');
    }
  };

  const uploadMaterialFile = async (file: File) => {
    setUploadError(null);
    if (!currentUser) {
      setUploadError('Inicie sessão para enviar materiais.');
      return;
    }

    setMaterialProgress(1);
    try {
      const result = await uploadPlatformMedia({
        ownerId: currentUser.id,
        file,
        fileName: file.name,
        kind: 'material',
        onProgress: (pct) => setMaterialProgress(pct),
        registerCancel: (handle) => {
          materialCancelRef.current = handle;
        },
      });
      onChange({
        materialUrl: result.url,
        materialFileName: result.fileName,
      });
      setMaterialProgress(null);
      materialCancelRef.current = null;
    } catch (err) {
      setMaterialProgress(null);
      materialCancelRef.current = null;
      setUploadError(err instanceof Error ? err.message : 'Não foi possível enviar o material.');
    }
  };

  const stopTracks = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
  };

  const startRecording = async (mode: 'camera' | 'screen') => {
    setUploadError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      setUploadError('O seu navegador não permite gravação direta. Carregue um vídeo já gravado.');
      return;
    }
    try {
      stopTracks();
      let stream: MediaStream;
      if (mode === 'screen' && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          micStream.getAudioTracks().forEach((t) => screenStream.addTrack(t));
        } catch {
          // Microfone opcional
        }
        stream = screenStream;
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      }

      mediaStreamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
      }

      const preferredTypes = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 900_000,
        audioBitsPerSecond: 96_000,
      });

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'video/webm',
        });
        if (recordedPreviewUrl) URL.revokeObjectURL(recordedPreviewUrl);
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedPreviewUrl(url);
        detectDurationFromUrl(url);
        stopTracks();
        setIsRecording(false);
      };

      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          if (recorder.state === 'recording') recorder.stop();
        };
      });

      recorderRef.current = recorder;
      setRecordedBlob(null);
      setRecordingSeconds(0);
      setIsRecording(true);
      recorder.start(500);
    } catch {
      stopTracks();
      setIsRecording(false);
      setUploadError(
        'Não foi possível aceder à câmara/ecrã. Permita o acesso no navegador ou carregue um ficheiro de vídeo já gravado.'
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  };

  const hasSavedPlatformVideo = Boolean(
    videoUrl && videoUrl !== 'builtin://pending' && !videoUrl.startsWith('builtin://')
  );
  const previewSrc =
    localPreviewUrl ||
    resolvedCloudPreviewUrl ||
    (hasSavedPlatformVideo && !videoUrl.startsWith('klmedia://') ? videoUrl : null);

  const minsDisplay = String(Math.floor(recordingSeconds / 60)).padStart(2, '0');
  const secsDisplay = String(recordingSeconds % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      {/* Vídeo da Aula */}
      <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-[#0F766E]" />
            <span className="text-xs font-bold text-slate-900">
              Vídeo da Aula (Hospedado dentro da KLASSORA)
            </span>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 p-1 self-start">
            <button
              type="button"
              onClick={() => setVideoTab('upload')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                videoTab === 'upload'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Carregar Vídeo Gravado
            </button>
            <button
              type="button"
              onClick={() => setVideoTab('record')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                videoTab === 'record'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gravar Aula na Plataforma
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          O vídeo fica armazenado e protegido dentro da KLASSORA (sem links externos ou YouTube),
          garantindo controlo total da qualidade e acesso exclusivo aos alunos inscritos e à administração.
        </p>

        {videoTab === 'upload' ? (
          <div className="space-y-3">
            <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-[#0F766E] rounded-xl p-5 bg-slate-50/70 hover:bg-emerald-50/30 transition-colors cursor-pointer text-center">
              <Upload className="w-6 h-6 text-[#0F766E]" />
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-semibold text-slate-900">
                  {hasSavedPlatformVideo
                    ? 'Substituir vídeo da aula (MP4, WebM, MOV)'
                    : 'Selecionar vídeo gravado do telemóvel ou computador'}
                </p>
                <p className="text-xs text-slate-500">
                  Formatos suportados: MP4, WebM, MOV · A duração é detetada automaticamente
                </p>
              </div>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadVideoFile(f, f.name, 'upload');
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            {!isRecording && !recordedBlob && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void startRecording('camera')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Gravar com Câmara e Voz</span>
                </button>
                <button
                  type="button"
                  onClick={() => void startRecording('screen')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg cursor-pointer"
                >
                  <Monitor className="w-4 h-4 text-[#0F766E]" />
                  <span>Gravar Ecrã + Microfone</span>
                </button>
              </div>
            )}

            {isRecording && (
              <div className="space-y-2.5">
                <div className="aspect-video bg-slate-950 rounded-lg overflow-hidden relative">
                  <video
                    ref={liveVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-mono font-semibold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    <span>A GRAVAR · {minsDisplay}:{secsDisplay}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={stopRecording}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                  <span>Parar Gravação</span>
                </button>
              </div>
            )}

            {!isRecording && recordedBlob && recordedPreviewUrl && (
              <div className="space-y-2.5">
                <div className="aspect-video bg-black rounded-lg overflow-hidden">
                  <video src={recordedPreviewUrl} controls playsInline className="w-full h-full" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void uploadVideoFile(
                        recordedBlob,
                        `aula_gravada_${new Date().toISOString().slice(0, 10)}.webm`,
                        'recording'
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Guardar Gravação nesta Aula</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecordedBlob(null);
                      if (recordedPreviewUrl) URL.revokeObjectURL(recordedPreviewUrl);
                      setRecordedPreviewUrl(null);
                    }}
                    className="px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Descartar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Progresso do upload de vídeo */}
        {videoProgress !== null && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-950">
              <span>A enviar vídeo para a nuvem KLASSORA...</span>
              <div className="flex items-center gap-2">
                <span className="font-mono tabular-nums">{videoProgress}%</span>
                <button
                  type="button"
                  onClick={() => videoCancelRef.current?.cancel()}
                  className="text-red-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancelar</span>
                </button>
              </div>
            </div>
            <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F766E] transition-all duration-200"
                style={{ width: `${videoProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Pré-visualização e estado do vídeo guardado */}
        {previewSrc && videoProgress === null && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span className="truncate font-medium">
                  {hasSavedPlatformVideo
                    ? `Vídeo carregado na plataforma: ${videoFileName || 'Aula em vídeo'}${
                        videoSourceType === 'recording' ? ' (Gravado na plataforma)' : ''
                      }`
                    : 'Vídeo pronto'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
                  setLocalPreviewUrl(null);
                  setResolvedCloudPreviewUrl(null);
                  onChange({
                    videoUrl: 'builtin://pending',
                    videoFileName: '',
                    videoSourceType: 'builtin',
                  });
                }}
                className="text-red-600 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remover</span>
              </button>
            </div>
            <div className="aspect-video bg-black rounded-lg overflow-hidden border border-slate-200">
              <video
                src={previewSrc}
                controls
                playsInline
                controlsList="nodownload"
                className="w-full h-full"
              />
            </div>
          </div>
        )}
      </div>

      {/* Material de Apoio */}
      <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#0F766E]" />
          <span className="text-xs font-bold text-slate-900">
            Material de Apoio da Aula (Ficheiro e Resumo)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Anexar Ficheiro de Apoio (PDF, Slides, Exercícios)
            </label>
            <label className="inline-flex items-center justify-center gap-2 w-full px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer">
              <Paperclip className="w-4 h-4 text-[#0F766E]" />
              <span>
                {materialFileName
                  ? `Substituir (${materialFileName})`
                  : 'Carregar PDF, DOCX, PPTX ou Imagem'}
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadMaterialFile(f);
                  e.target.value = '';
                }}
              />
            </label>

            {materialProgress !== null && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                  <span>A enviar material...</span>
                  <span>{materialProgress}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0F766E] transition-all"
                    style={{ width: `${materialProgress}%` }}
                  />
                </div>
              </div>
            )}

            {materialUrl && materialProgress === null && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <span className="truncate font-medium">{materialFileName || 'Material anexado'}</span>
                <button
                  type="button"
                  onClick={() => onChange({ materialUrl: '', materialFileName: '' })}
                  className="text-red-600 hover:underline shrink-0 cursor-pointer"
                >
                  Remover
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Resumo / Instruções da Aula
            </label>
            <textarea
              rows={2}
              value={materialSummary}
              onChange={(e) => onChange({ materialSummary: e.target.value })}
              placeholder="Descreva os pontos principais desta aula e orientações do material..."
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </div>
        </div>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <p className="leading-relaxed font-medium">{uploadError}</p>
        </div>
      )}
    </div>
  );
};
