import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

interface VideoStudioStageProps {
  /** Heading shown next to the emerald indicator dot (matches Virtual Room header). */
  title: string;
  /** Optional small status badge shown left of title or in the header strip. */
  badge?: React.ReactNode;
  /** Optional extra controls rendered in the header strip (e.g. Anterior / Próxima lesson). */
  headerActions?: React.ReactNode;
  /** Optional bottom control bar rendered inside the dark studio frame (matches Virtual Room). */
  footerControls?: React.ReactNode;
  /** Whether the screen starts expanded. */
  defaultExpanded?: boolean;
  /** Extra classes on the inner aspect-video frame. */
  borderClassName?: string;
  children: React.ReactNode;
}

/**
 * Shared dark studio video frame matching the Virtual Room stage
 * (`bg-slate-950 border border-slate-800 rounded-2xl p-3 sm:p-5 shadow-xl`)
 * so recorded lessons, uploaded external videos, in-platform recordings,
 * and admin quality previews share the exact same spacious visual experience.
 */
export const VideoStudioStage: React.FC<VideoStudioStageProps> = ({
  title,
  badge,
  headerActions,
  footerControls,
  defaultExpanded = false,
  borderClassName = 'border-[#0F766E]',
  children,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === stageRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => {
        setExpanded((prev) => !prev);
      });
    } else {
      const videoEl = el.querySelector('video') as
        | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
        | null;
      if (videoEl && typeof videoEl.webkitEnterFullscreen === 'function') {
        try {
          videoEl.webkitEnterFullscreen();
          return;
        } catch {
          // fallback to expanded mode
        }
      }
      setExpanded((prev) => !prev);
    }
  };

  return (
    <div
      ref={stageRef}
      className={`bg-slate-950 border border-slate-800 rounded-2xl p-3 sm:p-5 space-y-4 shadow-xl ${
        isFullscreen ? 'flex flex-col justify-between h-screen rounded-none border-0' : ''
      }`}
    >
      {/* Studio Header Strip (matches VirtualRoomLiveView) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2 text-xs text-slate-300 min-w-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          {badge}
          <span className="font-semibold text-white truncate">{title}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {headerActions}
          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer shrink-0"
            >
              {expanded ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tamanho Normal</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Expandir Vídeo</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] cursor-pointer shrink-0"
            title={isFullscreen ? 'Sair do ecrã inteiro' : 'Ver em ecrã inteiro'}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sair</span>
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

      {/* Main Viewport Tile (exact Virtual Room proportions & border) */}
      <div
        className={`relative w-full aspect-video rounded-xl overflow-hidden bg-slate-900 border-2 ${borderClassName} ${
          isFullscreen
            ? 'flex-1 max-h-[calc(100vh-140px)]'
            : expanded
            ? 'min-h-[340px] sm:min-h-[540px] max-h-[82vh]'
            : 'min-h-[260px] sm:min-h-[420px] max-h-[76vh]'
        }`}
      >
        {children}
      </div>

      {/* Optional Footer Controls Strip */}
      {footerControls && (
        <div className="pt-2 border-t border-slate-800">{footerControls}</div>
      )}
    </div>
  );
};
