import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Layers,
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
  computeVideoSplitPlan,
  formatBytesReadable,
  formatSecondsMmSs,
  resolvePlatformMediaBlob,
  UploadCancelHandle,
  uploadPlatformMedia,
  VideoSplitPart,
} from '../utils/mediaStorage';
import { VideoStudioStage } from './VideoStudioStage';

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
  onSplitPlanChange?: (parts: VideoSplitPart[]) => void;
  onUploadingStateChange?: (busy: boolean) => void;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('pt-AO', { hour: '2-digit', minute: '2-digit' });
}

export const LessonMediaUploader: React.FC<LessonMediaUploaderProps> = ({
  videoUrl,
  videoFileName,
  videoSourceType,
  materialUrl,
  materialFileName,
  materialSummary,
  onChange,
  onSplitPlanChange,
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

  // Confirmation & Auto-Split metadata
  const [videoUploadedAt, setVideoUploadedAt] = useState<string | null>(null);
  const [videoSizeBytes, setVideoSizeBytes] = useState<number>(0);
  const [detectedDurationSec, setDetectedDurationSec] = useState<number>(0);
  const [splitParts, setSplitParts] = useState<VideoSplitPart[]>([]);
  const [materialUploadedAt, setMaterialUploadedAt] = useState<string | null>(null);
  const [materialSizeBytes, setMaterialSizeBytes] = useState<number>(0);

  // In-browser recording state
  const [isCameraPreviewing, setIsCameraPreviewing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMode, setRecordingMode] = useState<'camera' | 'screen'>('camera');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedPreviewUrl, setRecordedPreviewUrl] = useState<string | null>(null);

  const videoCancelRef = useRef<UploadCancelHandle | null>(null);
  const materialCancelRef = useRef<UploadCancelHandle | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const localPreviewUrlRef = useRef<string | null>(null);
  const recordedPreviewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    localPreviewUrlRef.current = localPreviewUrl;
  }, [localPreviewUrl]);

  useEffect(() => {
    recordedPreviewUrlRef.current = recordedPreviewUrl;
  }, [recordedPreviewUrl]);

  // Ensure live camera/screen MediaStream is always attached and playing once <video> mounts
  const attachLiveStream = (el: HTMLVideoElement | null) => {
    liveVideoRef.current = el;
    const stream = mediaStreamRef.current;
    if (!el || !stream) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = true;
    el.playsInline = true;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Alguns navegadores podem exigir interação extra antes do play
      });
    }
  };

  useEffect(() => {
    if (isCameraPreviewing || isRecording) {
      attachLiveStream(liveVideoRef.current);
    }
  }, [isCameraPreviewing, isRecording]);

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
        mediaStreamRef.current = null;
      }
      if (localPreviewUrlRef.current) URL.revokeObjectURL(localPreviewUrlRef.current);
      if (recordedPreviewUrlRef.current) URL.revokeObjectURL(recordedPreviewUrlRef.current);
    };
  }, []);

  const applySplitPlan = (durationSec: number, sizeBytes: number) => {
    const plan = computeVideoSplitPlan(durationSec, sizeBytes);
    setSplitParts(plan);
    onSplitPlanChange?.(plan);
    if (plan.length > 0) {
      const totalMins =
        durationSec > 0
          ? Math.max(1, Math.round(durationSec / 60))
          : plan.reduce((sum, p) => sum + p.durationMinutes, 0);
      onChange({ durationMinutes: totalMins });
    }
  };

  const detectDurationFromUrl = (objectOrRemoteUrl: string, sizeBytes?: number): Promise<number> => {
    return new Promise((resolve) => {
      const el = document.createElement('video');
      el.preload = 'metadata';
      const fallback = () => resolve(0);
      const timer = window.setTimeout(fallback, 4000);
      el.onloadedmetadata = () => {
        window.clearTimeout(timer);
        if (Number.isFinite(el.duration) && el.duration > 0) {
          const secs = Math.round(el.duration);
          setDetectedDurationSec(secs);
          if (sizeBytes && sizeBytes > 0) {
            applySplitPlan(secs, sizeBytes);
          } else {
            onChange({ durationMinutes: Math.max(1, Math.round(secs / 60)) });
          }
          resolve(secs);
        } else {
          resolve(0);
        }
      };
      el.onerror = () => {
        window.clearTimeout(timer);
        resolve(0);
      };
      el.src = objectOrRemoteUrl;
    });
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
    setVideoSizeBytes(file.size);
    const detectedPromise = detectDurationFromUrl(preview, file.size);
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
      const secs = await detectedPromise;
      const finalPlan = computeVideoSplitPlan(secs, file.size);
      setSplitParts(finalPlan);
      onSplitPlanChange?.(finalPlan);
      setVideoUploadedAt(nowTimeLabel());
      onChange({
        videoUrl: result.url,
        videoFileName: result.fileName,
        videoSourceType: source,
        durationMinutes:
          secs > 0
            ? Math.max(1, Math.round(secs / 60))
            : finalPlan.reduce((sum, p) => sum + p.durationMinutes, 0),
      });
      setVideoProgress(null);
      videoCancelRef.current = null;
      setRecordedBlob(null);
    } catch (err) {
      setVideoProgress(null);
      videoCancelRef.current = null;
      setSplitParts([]);
      onSplitPlanChange?.([]);
      setVideoUploadedAt(null);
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
      setMaterialSizeBytes(file.size);
      setMaterialUploadedAt(nowTimeLabel());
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

  const getCameraStream = async (): Promise<MediaStream> => {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: true,
      });
    } catch {
      return await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
    }
  };

  const startRecorderWithStream = (stream: MediaStream) => {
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
      if (recordedPreviewUrlRef.current) URL.revokeObjectURL(recordedPreviewUrlRef.current);
      const url = URL.createObjectURL(blob);
      setRecordedBlob(blob);
      setRecordedPreviewUrl(url);
      setVideoSizeBytes(blob.size);
      void detectDurationFromUrl(url, blob.size);
      stopTracks();
      setIsCameraPreviewing(false);
      setIsRecording(false);
    };

    stream.getVideoTracks().forEach((track) => {
      track.onended = () => {
        if (recorder.state === 'recording') {
          recorder.stop();
        } else {
          stopTracks();
          setIsCameraPreviewing(false);
        }
      };
    });

    recorderRef.current = recorder;
    setRecordedBlob(null);
    setRecordingSeconds(0);
    setIsCameraPreviewing(false);
    setIsRecording(true);
    recorder.start(500);
  };

  const openCameraPreview = async () => {
    setUploadError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      setUploadError('O seu navegador não permite gravação direta. Carregue um vídeo já gravado.');
      return;
    }
    try {
      stopTracks();
      const stream = await getCameraStream();
      mediaStreamRef.current = stream;
      stream.getVideoTracks().forEach((track) => {
        track.onended = () => {
          stopTracks();
          setIsCameraPreviewing(false);
        };
      });
      setRecordingMode('camera');
      setRecordedBlob(null);
      setIsRecording(false);
      setIsCameraPreviewing(true);
      attachLiveStream(liveVideoRef.current);
    } catch {
      stopTracks();
      setIsCameraPreviewing(false);
      setUploadError(
        'Não foi possível aceder à câmara/microfone. Permita o acesso nas definições do navegador ou carregue um vídeo já gravado.'
      );
    }
  };

  const closeCameraPreview = () => {
    stopTracks();
    setIsCameraPreviewing(false);
  };

  const beginRecordingFromPreview = () => {
    const stream = mediaStreamRef.current;
    if (!stream) {
      void startRecording('camera');
      return;
    }
    startRecorderWithStream(stream);
    attachLiveStream(liveVideoRef.current);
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
        stream = await getCameraStream();
      }

      mediaStreamRef.current = stream;
      setRecordingMode(mode);
      startRecorderWithStream(stream);
      attachLiveStream(liveVideoRef.current);
    } catch {
      stopTracks();
      setIsCameraPreviewing(false);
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
  const hasMaterial = Boolean(materialUrl);

  return (
    <div className="space-y-4">
      {/* Estado de Pronto compacto */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
        <span className="font-semibold text-slate-700">Estado de Pronto:</span>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
            hasSavedPlatformVideo
              ? 'bg-emerald-100 text-emerald-900'
              : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>
            {hasSavedPlatformVideo
              ? splitParts.length > 1
                ? `Vídeo carregado (${splitParts.length} partes)`
                : 'Vídeo carregado'
              : 'Vídeo pendente'}
          </span>
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
            hasMaterial
              ? 'bg-emerald-100 text-emerald-900'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          <Paperclip className="w-3.5 h-3.5" />
          <span>{hasMaterial ? 'Material adicionado' : 'Material opcional'}</span>
        </span>
      </div>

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
          Pode carregar ou gravar aulas mais longas sem receio de recusa: se o vídeo for longo, a
          plataforma divide automaticamente em <strong>2 ou 3 partes sequenciais</strong> para
          facilitar a publicação e o estudo dos alunos.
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
                  Até 65 MB direto · Vídeos longos são divididos automaticamente em 2 ou 3 partes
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
            {!isRecording && !isCameraPreviewing && !recordedBlob && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void openCameraPreview()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Ligar Câmara e Voz</span>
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
                <p className="text-[11px] text-slate-500">
                  Ao ligar a câmara, a sua imagem aparece imediatamente ao vivo para poder ajustar o
                  enquadramento e a luz antes de começar a gravar.
                </p>
              </div>
            )}

            {(isCameraPreviewing || isRecording) && (
              <VideoStudioStage
                title={
                  isRecording
                    ? recordingMode === 'camera'
                      ? 'Gravação Ao Vivo · Câmara e Voz'
                      : 'Gravação Ao Vivo · Ecrã + Microfone'
                    : 'Estúdio de Câmara · Ajuste a sua Posição'
                }
                badge={
                  isRecording ? (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-mono font-bold shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      <span>GRAV · {minsDisplay}:{secsDisplay}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold uppercase shrink-0">
                      Pré-visualização
                    </span>
                  )
                }
                borderClassName={isRecording ? 'border-red-500/80' : 'border-[#0F766E]'}
                footerControls={
                  isRecording ? (
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer"
                      >
                        <Square className="w-4 h-4" />
                        <span>Parar Gravação ({minsDisplay}:{secsDisplay})</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={beginRecordingFromPreview}
                        className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer"
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-white" />
                        <span>Iniciar Gravação da Aula</span>
                      </button>
                      <button
                        type="button"
                        onClick={closeCameraPreview}
                        className="px-4 py-2.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl cursor-pointer"
                      >
                        Desligar Câmara
                      </button>
                    </div>
                  )
                }
              >
                <video
                  ref={attachLiveStream}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full bg-black ${
                    recordingMode === 'camera'
                      ? 'object-cover -scale-x-100'
                      : 'object-contain'
                  }`}
                />
                {isRecording ? (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-red-600/95 text-white text-xs font-mono font-semibold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    <span>A GRAVAR · {minsDisplay}:{secsDisplay}</span>
                  </div>
                ) : (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-slate-950/75 border border-[#0F766E]/60 text-white text-xs font-semibold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>CÂMARA LIGADA · Ajuste o enquadramento</span>
                  </div>
                )}
              </VideoStudioStage>
            )}

            {!isRecording && recordedBlob && recordedPreviewUrl && (
              <VideoStudioStage
                title="Pré-visualização da Aula Gravada na Plataforma"
                badge={
                  <span className="px-2 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold uppercase shrink-0">
                    Gravada
                  </span>
                }
                footerControls={
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        void uploadVideoFile(
                          recordedBlob,
                          `aula_gravada_${new Date().toISOString().slice(0, 10)}.webm`,
                          'recording'
                        )
                      }
                      className="inline-flex items-center justify-center gap-2 py-2.5 px-6 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-xl cursor-pointer"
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
                      className="px-4 py-2.5 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl cursor-pointer"
                    >
                      Descartar
                    </button>
                  </div>
                }
              >
                <video
                  src={recordedPreviewUrl}
                  controls
                  playsInline
                  className="w-full h-full bg-black object-contain"
                />
              </VideoStudioStage>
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

        {/* Plano de Divisão Automática */}
        {splitParts.length > 1 && videoProgress === null && (
          <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-teal-950">
              <Layers className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>
                Divisão Automática Ativada: este vídeo será publicado em {splitParts.length} partes
              </span>
            </div>
            <p className="text-[11px] text-teal-900 leading-relaxed">
              Para cumprir as regras de vídeos curtos sem negar a sua aula, a plataforma dividiu o
              vídeo automaticamente. Quando clicar em guardar/publicar, todas as partes serão criadas
              em sequência e reproduzidas continuamente para os alunos.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {splitParts.map((part) => (
                <div
                  key={part.partNumber}
                  className="px-2.5 py-2 rounded-lg bg-white border border-teal-200 text-[11px] text-slate-800"
                >
                  <p className="font-bold text-[#0F766E]">
                    Parte {part.partNumber} de {part.totalParts}
                  </p>
                  <p className="font-mono text-slate-600 tabular-nums">
                    {formatSecondsMmSs(part.startSeconds)} – {formatSecondsMmSs(part.endSeconds)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sinal de Confirmação e Pré-visualização do vídeo */}
        {previewSrc && videoProgress === null && (
          <div className="space-y-2 pt-1">
            <div className="flex items-start justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-xs text-emerald-950">
              <div className="flex items-start gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-emerald-900">
                    ✓ Vídeo carregado com sucesso{splitParts.length > 1 ? ` (${splitParts.length} partes prontas para publicar)` : ''}
                  </p>
                  <p className="text-[11px] text-emerald-800 truncate">
                    {videoFileName || 'Aula em vídeo'}
                    {videoSourceType === 'recording' ? ' · Gravado na plataforma' : ''}
                    {videoSizeBytes > 0 ? ` · ${formatBytesReadable(videoSizeBytes)}` : ''}
                    {detectedDurationSec > 0 ? ` · Duração: ${formatSecondsMmSs(detectedDurationSec)}` : ''}
                    {videoUploadedAt ? ` · Enviado às ${videoUploadedAt}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
                  setLocalPreviewUrl(null);
                  setResolvedCloudPreviewUrl(null);
                  setSplitParts([]);
                  setVideoUploadedAt(null);
                  setVideoSizeBytes(0);
                  setDetectedDurationSec(0);
                  onSplitPlanChange?.([]);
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
            <VideoStudioStage
              title={videoFileName || 'Palco de Vídeo da Aula'}
              badge={
                <span className="px-2 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold uppercase shrink-0">
                  {videoSourceType === 'recording' ? 'Gravado na Plataforma' : 'Vídeo Externo'}
                </span>
              }
            >
              <video
                src={previewSrc}
                controls
                playsInline
                controlsList="nodownload"
                className="w-full h-full bg-black object-contain"
              />
            </VideoStudioStage>
          </div>
        )}
      </div>

      {/* Material de Apoio */}
      <div className="border border-slate-200 rounded-xl bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0F766E]" />
            <span className="text-xs font-bold text-slate-900">
              Material de Apoio da Aula (Ficheiro e Resumo)
            </span>
          </div>
          {hasMaterial && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
              <CheckCircle2 className="w-3 h-3 text-[#0F766E]" />
              <span>Anexado</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Anexar Ficheiro de Apoio (PDF, Slides, Exercícios)
            </label>
            <label className="inline-flex items-center justify-center gap-2 w-full px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer">
              <Paperclip className="w-4 h-4 text-[#0F766E]" />
              <span className="truncate">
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
              <div className="flex items-start justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-300 text-xs text-emerald-950">
                <div className="flex items-start gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="font-bold text-emerald-900">
                      ✓ Material de apoio adicionado com sucesso
                    </p>
                    <p className="text-[11px] text-emerald-800 truncate">
                      {materialFileName || 'Material anexado'}
                      {materialSizeBytes > 0 ? ` · ${formatBytesReadable(materialSizeBytes)}` : ''}
                      {materialUploadedAt ? ` · Anexado às ${materialUploadedAt}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMaterialUploadedAt(null);
                    setMaterialSizeBytes(0);
                    onChange({ materialUrl: '', materialFileName: '' });
                  }}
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
