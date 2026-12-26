import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  BookOpen,
  CreditCard,
  ExternalLink,
  Hand,
  Maximize2,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  PhoneOff,
  Radio,
  Reply,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { VirtualRoomMaterial, VirtualRoomMessage, VirtualRoomParticipant } from '../types';
import { formatDateTimePt, formatKz, generateId, getRoleLabel } from '../utils/format';
import { CheckoutModal } from './CheckoutModal';
import { VirtualRoomMaterialsPanel } from './VirtualRoomMaterialsPanel';

interface VirtualRoomLiveViewProps {
  roomId: string;
  onBack: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function toIsoLocal(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

const RemoteVideoTile: React.FC<{
  participant: VirtualRoomParticipant;
  stream?: MediaStream;
}> = ({ participant, stream }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream && el.srcObject !== stream) {
      el.srcObject = stream;
    } else if (!stream) {
      el.srcObject = null;
    }
  }, [stream]);

  const hasLiveVideo = Boolean(stream && participant.videoEnabled && stream.getVideoTracks().length > 0);

  return (
    <div
      className={`relative aspect-video rounded-xl overflow-hidden bg-slate-900 border-2 ${
        participant.isHost ? 'border-[#0F766E]' : 'border-slate-700'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={`w-full h-full object-cover ${hasLiveVideo ? 'block' : 'hidden'}`}
      />
      {!hasLiveVideo && (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300 bg-slate-900">
          <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-lg font-bold text-white">
            {(participant.userName || 'U').slice(0, 1).toUpperCase()}
          </div>
          <span className="text-xs text-slate-400">
            {participant.videoEnabled ? 'A ligar vídeo...' : 'Câmara desligada'}
          </span>
        </div>
      )}

      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
        {participant.isHost && (
          <span className="px-2 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold uppercase tracking-wide">
            Formador
          </span>
        )}
        {participant.handRaised && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold">
            <Hand className="w-3 h-3" />
            Mão levantada
          </span>
        )}
      </div>

      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 bg-slate-950/70 backdrop-blur-xs rounded-lg px-2.5 py-1.5">
        <span className="text-xs font-medium text-white truncate">{participant.userName}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {participant.audioEnabled ? (
            <Mic className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <MicOff className="w-3.5 h-3.5 text-red-400" />
          )}
          {participant.videoEnabled ? (
            <Video className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <VideoOff className="w-3.5 h-3.5 text-slate-400" />
          )}
        </div>
      </div>
    </div>
  );
};

export const VirtualRoomLiveView: React.FC<VirtualRoomLiveViewProps> = ({ roomId, onBack }) => {
  const {
    state,
    currentUser,
    hasVirtualRoomAccess,
    hasPendingOrder,
    purchaseVirtualRoom,
    toggleVirtualRoomLive,
  } = usePlatform();

  const room = state.virtualRooms.find((r) => r.id === roomId);
  const canAccess = Boolean(currentUser && room && hasVirtualRoomAccess(room.id));
  const isHost = Boolean(
    currentUser &&
      room &&
      (room.instructorId === currentUser.id || currentUser.role === 'main_admin')
  );
  const isMainAdminInspector = Boolean(
    currentUser &&
      room &&
      currentUser.role === 'main_admin' &&
      room.instructorId !== currentUser.id
  );

  // Presence, messages & media state
  const [participants, setParticipants] = useState<VirtualRoomParticipant[]>([]);
  const [messages, setMessages] = useState<VirtualRoomMessage[]>([]);
  const [materials, setMaterials] = useState<VirtualRoomMaterial[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [mediaNoticeOpenTab, setMediaNoticeOpenTab] = useState(false);
  const [liveBusy, setLiveBusy] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [stageExpanded, setStageExpanded] = useState(false);
  const [sideTab, setSideTab] = useState<
    'chat' | 'instructor_inbox' | 'materials' | 'participants'
  >('chat');
  const [chatFilter, setChatFilter] = useState<'all' | 'instructor'>('all');

  // Chat composer
  const [draftMessage, setDraftMessage] = useState('');
  const [replyTarget, setReplyTarget] = useState<VirtualRoomMessage | null>(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const processedSignalIdsRef = useRef<Set<string>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const participantsRef = useRef<VirtualRoomParticipant[]>([]);

  useEffect(() => {
    participantsRef.current = participants;
  }, [participants]);

  // Attach local stream preview
  useEffect(() => {
    const el = localVideoRef.current;
    if (!el) return;
    if (screenStreamRef.current && screenSharing) {
      el.srcObject = screenStreamRef.current;
      el.play().catch(() => {});
    } else if (localStreamRef.current) {
      el.srcObject = localStreamRef.current;
      el.play().catch(() => {});
    }
  }, [audioEnabled, videoEnabled, screenSharing]);

  // Scroll chat to newest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sideTab, chatFilter]);

  const sendSignal = useCallback(
    async (toId: string, type: 'offer' | 'answer' | 'ice', payload: unknown) => {
      if (!currentUser || !canAccess) return;
      const sigId = generateId('SIG');
      try {
        await setDoc(doc(db, 'virtualRooms', roomId, 'signals', sigId), {
          id: sigId,
          roomId,
          fromId: currentUser.id,
          toId,
          type,
          payload: JSON.stringify(payload).slice(0, 15000),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Ignore transient signaling errors
      }
    },
    [currentUser, canAccess, roomId]
  );

  const closePeer = useCallback((peerId: string) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      peersRef.current.delete(peerId);
    }
    setRemoteStreams((prev) => {
      if (!(peerId in prev)) return prev;
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  const ensurePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);

      // Add any existing local tracks
      const activeStream = localStreamRef.current;
      if (activeStream) {
        activeStream.getTracks().forEach((track) => {
          pc.addTrack(track, activeStream);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(peerId, 'ice', event.candidate.toJSON());
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(peerId);
        }
      };

      peersRef.current.set(peerId, pc);
      return pc;
    },
    [sendSignal, closePeer]
  );

  // Sync local audio/video tracks to all active peer connections
  const syncTracksToPeers = useCallback(async (sendRenegotiation = true) => {
    const stream = localStreamRef.current;
    const screenVideoTrack = screenSharing ? screenStreamRef.current?.getVideoTracks()[0] : null;
    for (const [peerId, pc] of peersRef.current.entries()) {
      let changed = false;
      const senders = pc.getSenders();

      const desiredAudio = stream?.getAudioTracks()[0] || null;
      const audioSender = senders.find((s) => s.track?.kind === 'audio');
      if (audioSender) {
        await audioSender.replaceTrack(desiredAudio).catch(() => {});
      } else if (desiredAudio && stream) {
        pc.addTrack(desiredAudio, stream);
        changed = true;
      }

      const desiredVideo = screenVideoTrack || stream?.getVideoTracks()[0] || null;
      const videoSender = senders.find((s) => s.track?.kind === 'video');
      if (videoSender) {
        await videoSender.replaceTrack(desiredVideo).catch(() => {});
      } else if (desiredVideo && stream) {
        pc.addTrack(desiredVideo, screenSharing && screenStreamRef.current ? screenStreamRef.current : stream);
        changed = true;
      }

      if (sendRenegotiation && changed && currentUser && currentUser.id < peerId) {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sendSignal(peerId, 'offer', offer);
        } catch {
          // ignore renegotiation race
        }
      }
    }
  }, [currentUser, screenSharing, sendSignal]);

  // Register presence in Firestore + clean up on leave
  useEffect(() => {
    if (!currentUser || !canAccess) return;
    const participantRef = doc(db, 'virtualRooms', roomId, 'participants', currentUser.id);

    void setDoc(participantRef, {
      id: currentUser.id,
      roomId,
      userName: currentUser.name.slice(0, 120),
      userRole: currentUser.role,
      isHost,
      audioEnabled: false,
      videoEnabled: false,
      handRaised: false,
      joinedAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
    }).catch(() => {});

    return () => {
      // Stop local media tracks
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      screenStreamRef.current = null;
      peersRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {
          // ignore
        }
      });
      peersRef.current.clear();
      void deleteDoc(participantRef).catch(() => {});
    };
  }, [currentUser?.id, currentUser?.name, currentUser?.role, canAccess, roomId, isHost]);

  // Update presence flags when mic/cam/hand changes
  const updatePresenceFlags = useCallback(
    async (next: { audioEnabled?: boolean; videoEnabled?: boolean; handRaised?: boolean }) => {
      if (!currentUser || !canAccess) return;
      try {
        await updateDoc(doc(db, 'virtualRooms', roomId, 'participants', currentUser.id), {
          ...next,
          lastSeenAt: serverTimestamp(),
        });
      } catch {
        // ignore if leaving
      }
    },
    [currentUser, canAccess, roomId]
  );

  // Subscribe to messages (single shared chat)
  useEffect(() => {
    if (!currentUser || !canAccess) return;
    const qMsgs = query(
      collection(db, 'virtualRooms', roomId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(200)
    );
    const unsub = onSnapshot(
      qMsgs,
      (snap) => {
        const list: VirtualRoomMessage[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as VirtualRoomMessage),
            id: d.id,
            isInstructorBroadcast: Boolean(data.isInstructorBroadcast),
            createdAt: toIsoLocal(data.createdAt),
          };
        });
        setMessages(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `virtualRooms/${roomId}/messages`);
        } catch {
          setChatError('Não foi possível sincronizar o chat neste momento.');
        }
      }
    );
    return () => unsub();
  }, [currentUser?.id, canAccess, roomId]);

  // Subscribe to room support materials (books, diagrams, images, slides, notes)
  useEffect(() => {
    if (!currentUser || !canAccess) return;
    const qMats = query(
      collection(db, 'virtualRooms', roomId, 'materials'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsub = onSnapshot(
      qMats,
      (snap) => {
        const list: VirtualRoomMaterial[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            roomId: String(data.roomId || roomId),
            uploaderId: String(data.uploaderId || ''),
            uploaderName: String(data.uploaderName || 'Formador'),
            title: String(data.title || 'Material'),
            category: (data.category as VirtualRoomMaterial['category']) || 'notes',
            description: typeof data.description === 'string' ? data.description : undefined,
            fileUrl: String(data.fileUrl || ''),
            fileName: String(data.fileName || 'ficheiro'),
            contentType: String(data.contentType || 'application/octet-stream'),
            sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : 0,
            createdAt: toIsoLocal(data.createdAt),
          };
        });
        setMaterials(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `virtualRooms/${roomId}/materials`);
        } catch {
          // ignore transient material listener error
        }
      }
    );
    return () => unsub();
  }, [currentUser?.id, canAccess, roomId]);

  // Subscribe to connected participants & initiate deterministic WebRTC offers
  useEffect(() => {
    if (!currentUser || !canAccess) return;
    const qParts = query(
      collection(db, 'virtualRooms', roomId, 'participants'),
      limit(50)
    );
    const unsub = onSnapshot(
      qParts,
      (snap) => {
        const list: VirtualRoomParticipant[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as VirtualRoomParticipant),
            id: d.id,
            isHost: Boolean(data.isHost),
            audioEnabled: Boolean(data.audioEnabled),
            videoEnabled: Boolean(data.videoEnabled),
            handRaised: Boolean(data.handRaised),
            joinedAt: toIsoLocal(data.joinedAt),
            lastSeenAt: toIsoLocal(data.lastSeenAt),
          };
        });
        setParticipants(list);

        const activeIds = new Set(list.map((p) => p.id));
        for (const existingPeerId of Array.from(peersRef.current.keys())) {
          if (!activeIds.has(existingPeerId)) {
            closePeer(existingPeerId);
          }
        }

        // Deterministic offer initiation: peer with smaller UID sends initial offer
        for (const p of list) {
          if (p.id === currentUser.id) continue;
          if (!peersRef.current.has(p.id) && currentUser.id < p.id) {
            const pc = ensurePeerConnection(p.id);
            void (async () => {
              try {
                const offer = await pc.createOffer({
                  offerToReceiveAudio: true,
                  offerToReceiveVideo: true,
                });
                await pc.setLocalDescription(offer);
                await sendSignal(p.id, 'offer', offer);
              } catch {
                // ignore offer race
              }
            })();
          }
        }
      },
      () => {
        // ignore transient errors
      }
    );
    return () => unsub();
  }, [currentUser?.id, canAccess, roomId, closePeer, ensurePeerConnection, sendSignal]);

  // Subscribe to incoming WebRTC signals
  useEffect(() => {
    if (!currentUser || !canAccess) return;
    const qSignals = query(
      collection(db, 'virtualRooms', roomId, 'signals'),
      where('toId', '==', currentUser.id)
    );
    const unsub = onSnapshot(
      qSignals,
      (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const sigDoc = change.doc;
          if (processedSignalIdsRef.current.has(sigDoc.id)) return;
          processedSignalIdsRef.current.add(sigDoc.id);

          const data = sigDoc.data();
          const fromId = String(data.fromId || '');
          const type = String(data.type || '');
          const rawPayload = String(data.payload || '');
          if (!fromId || fromId === currentUser.id || !rawPayload) return;

          void (async () => {
            try {
              const payload = JSON.parse(rawPayload);
              const pc = ensurePeerConnection(fromId);
              if (type === 'offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(payload));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await sendSignal(fromId, 'answer', answer);
              } else if (type === 'answer') {
                if (pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(new RTCSessionDescription(payload));
                }
              } else if (type === 'ice') {
                if (pc.remoteDescription) {
                  await pc.addIceCandidate(new RTCIceCandidate(payload));
                }
              }
            } catch {
              // ignore stale or malformed signal
            } finally {
              void deleteDoc(sigDoc.ref).catch(() => {});
            }
          })();
        });
      },
      () => {
        // ignore transient errors
      }
    );
    return () => unsub();
  }, [currentUser?.id, canAccess, roomId, ensurePeerConnection, sendSignal]);

  const getMediaErrorMessage = (err: unknown, kind: 'audio' | 'video'): string => {
    const fallback =
      kind === 'audio'
        ? 'Não foi possível ativar o microfone. Verifique as permissões do navegador (pode continuar a participar por chat e ouvir).'
        : 'Não foi possível ativar a câmara. Verifique as permissões do navegador (pode continuar com áudio e chat).';
    if (!err || typeof err !== 'object') return fallback;
    const name = 'name' in err ? String((err as { name?: unknown }).name || '') : '';
    const deviceLabel = kind === 'audio' ? 'microfone' : 'câmara';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return `Permissão da ${deviceLabel} bloqueada. Autorize o acesso no ícone de cadeado da barra de endereços ou nas definições do navegador e recarregue a página. (Pode continuar por ${kind === 'audio' ? 'chat' : 'áudio e chat'}).`;
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return `Nenhuma ${deviceLabel} foi detetada neste dispositivo. Ligue uma ${deviceLabel} ou continue usando ${kind === 'audio' ? 'o chat' : 'áudio e chat'}.`;
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return `A ${deviceLabel} está a ser usada por outra aplicação (ex.: WhatsApp, Zoom ou outra aba). Feche-a e tente novamente.`;
    }
    if (name === 'SecurityError') {
      return `O navegador bloqueou a ${deviceLabel} nesta janela. Abra a plataforma diretamente no navegador (HTTPS) ou verifique as permissões do site.`;
    }
    return fallback;
  };

  const handleToggleAudio = async () => {
    setMediaNotice(null);
    if (!audioEnabled) {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setMediaNotice(
          'O seu navegador ou contexto atual não suporta acesso ao microfone (pode continuar por chat).'
        );
        return;
      }
      try {
        const liveAudioTracks =
          localStreamRef.current?.getAudioTracks().filter((t) => t.readyState === 'live') || [];
        if (!localStreamRef.current) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          localStreamRef.current = stream;
        } else if (liveAudioTracks.length === 0) {
          // Remove ended tracks before adding fresh ones
          localStreamRef.current.getAudioTracks().forEach((t) => {
            if (t.readyState !== 'live') localStreamRef.current?.removeTrack(t);
          });
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          audioStream.getAudioTracks().forEach((t) => localStreamRef.current?.addTrack(t));
        } else {
          liveAudioTracks.forEach((t) => {
            t.enabled = true;
          });
        }
        setAudioEnabled(true);
        await syncTracksToPeers(true);
        await updatePresenceFlags({ audioEnabled: true });
      } catch (err) {
        setMediaNotice(getMediaErrorMessage(err, 'audio'));
      }
    } else {
      localStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
      setAudioEnabled(false);
      await updatePresenceFlags({ audioEnabled: false });
    }
  };

  const handleToggleVideo = async () => {
    setMediaNotice(null);
    if (!videoEnabled) {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setMediaNotice(
          'O seu navegador ou contexto atual não suporta acesso à câmara (pode continuar com áudio e chat).'
        );
        return;
      }
      try {
        const liveVideoTracks =
          localStreamRef.current?.getVideoTracks().filter((t) => t.readyState === 'live') || [];
        const acquireVideoStream = async (): Promise<MediaStream> => {
          try {
            return await navigator.mediaDevices.getUserMedia({
              video: { facingMode: 'user' },
              audio: false,
            });
          } catch (innerErr) {
            const innerName =
              innerErr && typeof innerErr === 'object' && 'name' in innerErr
                ? String((innerErr as { name?: unknown }).name || '')
                : '';
            if (innerName === 'OverconstrainedError' || innerName === 'TypeError') {
              return await navigator.mediaDevices.getUserMedia({ video: true });
            }
            throw innerErr;
          }
        };

        if (!localStreamRef.current) {
          localStreamRef.current = await acquireVideoStream();
        } else if (liveVideoTracks.length === 0) {
          localStreamRef.current.getVideoTracks().forEach((t) => {
            if (t.readyState !== 'live') localStreamRef.current?.removeTrack(t);
          });
          const videoStream = await acquireVideoStream();
          videoStream.getVideoTracks().forEach((t) => localStreamRef.current?.addTrack(t));
        } else {
          liveVideoTracks.forEach((t) => {
            t.enabled = true;
          });
        }
        if (localVideoRef.current && localStreamRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
          localVideoRef.current.play().catch(() => {});
        }
        setVideoEnabled(true);
        await syncTracksToPeers(true);
        await updatePresenceFlags({ videoEnabled: true });
      } catch (err) {
        setMediaNotice(getMediaErrorMessage(err, 'video'));
      }
    } else {
      localStreamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = false;
      });
      setVideoEnabled(false);
      await updatePresenceFlags({ videoEnabled: false });
    }
  };

  const canShareScreen =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function');
  const isInIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const handleToggleScreenShare = async () => {
    setMediaNotice(null);
    setMediaNoticeOpenTab(false);
    if (!screenSharing) {
      if (!canShareScreen) {
        if (isInIframe) {
          setMediaNotice(
            'A partilha de ecrã não está disponível dentro desta janela incorporada. Abra a plataforma numa nova aba num computador (Chrome ou Edge) para partilhar o ecrã, ou continue a usar a câmara, o áudio e o chat.'
          );
          setMediaNoticeOpenTab(true);
        } else {
          setMediaNotice(
            'Este navegador ou dispositivo (como navegadores de telemóvel) não suporta partilha direta de ecrã. Para partilhar o ecrã, entre pela mesma conta num computador (Chrome, Edge ou Firefox). Aqui pode usar normalmente a câmara, o áudio e o chat.'
          );
        }
        return;
      }
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = displayStream;
        const [track] = displayStream.getVideoTracks();
        if (track) {
          track.onended = () => {
            setScreenSharing(false);
            screenStreamRef.current = null;
            void syncTracksToPeers(true);
          };
        }
        setScreenSharing(true);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = displayStream;
          localVideoRef.current.play().catch(() => {});
        }
        await syncTracksToPeers(true);
        await updatePresenceFlags({ videoEnabled: true });
      } catch (err) {
        const errName =
          err && typeof err === 'object' && 'name' in err
            ? String((err as { name?: unknown }).name || '')
            : '';
        const errMsg =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: unknown }).message || '').toLowerCase()
            : '';
        const blockedByPolicy =
          errName === 'SecurityError' ||
          errMsg.includes('permissions policy') ||
          errMsg.includes('display-capture') ||
          errMsg.includes('disallowed');
        if (blockedByPolicy) {
          setMediaNotice(
            'A janela atual bloqueia a partilha de ecrã. Abra a plataforma numa nova aba num computador (Chrome ou Edge) para partilhar o ecrã.'
          );
          setMediaNoticeOpenTab(true);
        } else if (errName === 'NotSupportedError' || errName === 'TypeError') {
          setMediaNotice(
            'Este navegador ou dispositivo não suporta partilha direta de ecrã. Para partilhar o ecrã, entre num computador (Chrome ou Edge).'
          );
          setMediaNoticeOpenTab(isInIframe);
        }
        // If user simply cancelled the picker, stay silent
      }
    } else {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
        localVideoRef.current.play().catch(() => {});
      }
      await syncTracksToPeers(true);
      await updatePresenceFlags({ videoEnabled });
    }
  };

  const handleToggleHand = async () => {
    const next = !handRaised;
    setHandRaised(next);
    await updatePresenceFlags({ handRaised: next });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !canAccess) return;
    const text = draftMessage.trim();
    if (!text) return;

    setSendingMsg(true);
    setChatError(null);
    const msgId = generateId('VMSG');
    const isBroadcast = isHost;

    const payload: Record<string, unknown> = {
      id: msgId,
      roomId,
      senderId: currentUser.id,
      senderName: currentUser.name.slice(0, 120),
      senderRole: currentUser.role,
      isInstructorBroadcast: isBroadcast,
      body: text.slice(0, 1500),
      createdAt: serverTimestamp(),
    };
    if (replyTarget) {
      payload.replyToId = replyTarget.id.slice(0, 128);
      payload.replyToSender = replyTarget.senderName.slice(0, 120);
      payload.replyToPreview = replyTarget.body.slice(0, 180);
    }

    try {
      await setDoc(doc(db, 'virtualRooms', roomId, 'messages', msgId), payload);
      setDraftMessage('');
      setReplyTarget(null);
      if (isHost && sideTab === 'instructor_inbox') {
        setSideTab('chat');
      }
    } catch {
      setChatError('Não foi possível enviar a mensagem. Tente novamente.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDeleteRoomMessage = async (msgId: string) => {
    if (!currentUser || currentUser.role !== 'main_admin') return;
    try {
      await deleteDoc(doc(db, 'virtualRooms', roomId, 'messages', msgId));
    } catch {
      setChatError('Não foi possível remover a mensagem.');
    }
  };

  const studentMessages = useMemo(
    () => messages.filter((m) => !m.isInstructorBroadcast),
    [messages]
  );

  const visibleChatMessages = useMemo(() => {
    if (chatFilter === 'instructor') {
      return messages.filter((m) => m.isInstructorBroadcast);
    }
    return messages;
  }, [messages, chatFilter]);

  const remoteParticipants = participants.filter((p) => p.id !== currentUser?.id);

  if (!room) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar às Salas Virtuais</span>
        </button>
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <h1 className="text-lg font-bold text-slate-900">Sala Virtual não encontrada</h1>
          <p className="text-sm text-slate-600">
            Verifique se a sala ainda está publicada ou volte ao catálogo de Salas Virtuais.
          </p>
        </div>
      </div>
    );
  }

  if (!canAccess) {
    const isPendingOrder = hasPendingOrder('virtual_room', room.id);
    const isInstructorPaid = room.instructorPaid !== false;
    const canBuySeat = room.status === 'published' && isInstructorPaid;

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar às Salas Virtuais</span>
        </button>

        {checkoutNotice && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
            {checkoutNotice}
          </div>
        )}

        <div className="bg-white border border-amber-200 rounded-xl p-6 sm:p-8 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-amber-600 mx-auto" />
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Acesso Exclusivo (Sala Virtual Paga)
            </h1>
            <p className="text-sm font-semibold text-slate-800">{room.title}</p>
            <p className="text-xs text-slate-500">
              Formador: <strong className="text-slate-800">{room.instructorName}</strong> ·{' '}
              {room.scheduleLabel}
              {room.courseTitle ? ` · Aprofundamento do curso: ${room.courseTitle}` : ''}
            </p>
          </div>

          <div className="inline-flex flex-col items-center px-6 py-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-[11px] font-medium text-emerald-900">Valor para Entrar na Sala</span>
            <span className="text-2xl sm:text-3xl font-bold text-[#0F766E] tabular-nums">
              {formatKz(room.priceKz)}
            </span>
          </div>

          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Pague o seu lugar para debater diretamente com o formador com áudio, vídeo ao vivo,
            materiais de apoio e chat único. A entrada é libertada após validação do pagamento pelo
            Administrador Principal.
          </p>

          {!currentUser ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar e Iniciar Sessão</span>
            </button>
          ) : isPendingOrder ? (
            <div className="max-w-md mx-auto p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-950">
              Pagamento submetido · Aguarda aprovação do Administrador Principal para libertar a sua entrada.
            </div>
          ) : !canBuySeat ? (
            <div className="max-w-md mx-auto p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              {!isInstructorPaid
                ? 'Esta sala aguarda que o formador ative o pacote da Sala Virtual antes de aceitar inscrições de alunos.'
                : 'Esta sala ainda aguarda publicação pelo Administrador Principal.'}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowCheckout(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Pagar e Entrar na Sala ({formatKz(room.priceKz)})</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar</span>
              </button>
            </div>
          )}
        </div>

        {showCheckout && (
          <CheckoutModal
            itemTitle={room.title}
            itemType="virtual_room"
            sellerName={room.instructorName}
            priceKz={room.priceKz}
            onConfirm={async (method, ref, proof) => {
              const res = await purchaseVirtualRoom(room.id, method, ref, proof);
              if (res.ok) {
                setCheckoutNotice(res.message);
              }
              return res;
            }}
            onClose={() => setShowCheckout(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Top Room Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar</span>
          </button>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {room.title}
              </h1>
              {room.isLive ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold">
                  <Radio className="w-3 h-3 animate-pulse" />
                  <span>AO VIVO</span>
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                  Sala Aberta · {room.scheduleLabel}
                </span>
              )}
              {isMainAdminInspector && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Modo Inspeção</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 truncate">
              Formador: <strong>{room.instructorName}</strong> · {participants.length} participante(s) online
              {room.courseTitle ? ` · Curso: ${room.courseTitle}` : ''}
            </p>
          </div>
        </div>

        {isHost && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 tabular-nums">
              Créditos de aula: <strong className="text-[#0F766E]">{room.paidClassCredits ?? 0}</strong> · Dadas: {room.classesConducted ?? 0}
            </span>
            <button
              type="button"
              disabled={liveBusy}
              onClick={async () => {
                setLiveBusy(true);
                setMediaNotice(null);
                setMediaNoticeOpenTab(false);
                const res = await toggleVirtualRoomLive(room.id, !room.isLive);
                if (!res.ok) {
                  setMediaNotice(res.message);
                }
                setLiveBusy(false);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                room.isLive
                  ? 'bg-red-700 hover:bg-red-800 text-white'
                  : 'bg-[#0F766E] hover:bg-[#0D625B] text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>
                {room.isLive
                  ? 'Encerrar Sessão Ao Vivo'
                  : currentUser?.role === 'main_admin'
                  ? 'Marcar Sala Ao Vivo'
                  : 'Iniciar Aula (1 crédito)'}
              </span>
            </button>
          </div>
        )}
      </div>

      {isMainAdminInspector && (
        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" />
          <span>
            <strong>Inspeção do Administrador Principal:</strong> Está a inspecionar esta sala de{' '}
            <strong>{room.instructorName}</strong> com acesso completo ao vídeo, áudio, materiais de
            apoio e chat único (sem pagar entrada e sem consumir créditos do formador).
          </span>
        </div>
      )}

      {mediaNotice && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="leading-relaxed">{mediaNotice}</span>
          <div className="flex items-center gap-2 shrink-0">
            {mediaNoticeOpenTab && typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-800 hover:bg-amber-900 text-white whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir em Nova Aba</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setMediaNotice(null);
                setMediaNoticeOpenTab(false);
              }}
              aria-label="Fechar aviso"
              className="text-amber-800 hover:text-amber-950 cursor-pointer p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace: Spacious Audio/Video Stage + Single Shared Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Video / Audio Stage */}
        <div
          className={`${
            stageExpanded ? 'lg:col-span-12' : 'lg:col-span-8 xl:col-span-9'
          } space-y-4`}
        >
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 sm:p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
              <div className="flex items-center gap-2 text-xs text-slate-300 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="font-semibold text-white truncate">
                  Palco de Vídeo da Sala Virtual
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStageExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer shrink-0"
              >
                {stageExpanded ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Mostrar Chat ao Lado</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Expandir Vídeo</span>
                  </>
                )}
              </button>
            </div>
            <div
              className={`grid gap-3 sm:gap-4 ${
                remoteParticipants.length === 0
                  ? 'grid-cols-1'
                  : remoteParticipants.length === 1
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
              }`}
            >
              {/* Local Participant Tile */}
              <div
                className={`relative aspect-video rounded-xl overflow-hidden bg-slate-900 border-2 ${
                  remoteParticipants.length === 0 && stageExpanded
                    ? 'min-h-[360px] sm:min-h-[540px]'
                    : remoteParticipants.length === 0
                    ? 'min-h-[280px] sm:min-h-[420px]'
                    : ''
                } ${isHost ? 'border-[#0F766E]' : 'border-slate-700'}`}
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    videoEnabled || screenSharing ? 'block' : 'hidden'
                  }`}
                />
                {!videoEnabled && !screenSharing && (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300 bg-slate-900">
                    <div className="w-14 h-14 rounded-full bg-[#0F766E]/25 border border-[#0F766E]/60 flex items-center justify-center text-xl font-bold text-white">
                      {(currentUser?.name || 'E').slice(0, 1).toUpperCase()}
                    </div>
                    <span className="text-xs text-slate-400">
                      Clique em <strong>Ligar Câmara</strong> para transmitir vídeo
                    </span>
                  </div>
                )}

                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-800/90 text-white text-[10px] font-bold">
                    {isMainAdminInspector
                      ? 'Você (Admin · Inspeção)'
                      : isHost
                      ? 'Você (Formador)'
                      : 'Você'}
                  </span>
                  {screenSharing && (
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                      A partilhar ecrã
                    </span>
                  )}
                  {handRaised && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-bold">
                      <Hand className="w-3 h-3" />
                      Mão levantada
                    </span>
                  )}
                </div>

                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 bg-slate-950/75 rounded-lg px-2.5 py-1.5">
                  <span className="text-xs font-medium text-white truncate">
                    {currentUser?.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {audioEnabled ? (
                      <Mic className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <MicOff className="w-3.5 h-3.5 text-red-400" />
                    )}
                    {videoEnabled || screenSharing ? (
                      <Video className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <VideoOff className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </div>
                </div>
              </div>

              {/* Remote Participants */}
              {remoteParticipants.map((p) => (
                <RemoteVideoTile key={p.id} participant={p} stream={remoteStreams[p.id]} />
              ))}
            </div>

            {/* Bottom Controls Bar */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={handleToggleAudio}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  audioEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                {audioEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                <span>{audioEnabled ? 'Microfone Ligado' : 'Ligar Microfone'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleVideo}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  videoEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                {videoEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                <span>{videoEnabled ? 'Câmara Ligada' : 'Ligar Câmara'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleScreenShare}
                title={
                  canShareScreen
                    ? 'Partilhar ecrã do computador'
                    : 'Partilha de ecrã disponível apenas em computador (Chrome/Edge) fora de janelas incorporadas'
                }
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  screenSharing
                    ? 'bg-[#0F766E] hover:bg-[#0D625B] text-white'
                    : canShareScreen
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                    : 'bg-slate-800/60 hover:bg-slate-700/80 text-slate-300 border border-slate-700'
                }`}
              >
                {screenSharing ? (
                  <MonitorOff className="w-4 h-4" />
                ) : (
                  <Monitor className="w-4 h-4" />
                )}
                <span>{screenSharing ? 'Parar Ecrã' : 'Partilhar Ecrã'}</span>
              </button>

              {!isHost && (
                <button
                  type="button"
                  onClick={handleToggleHand}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    handRaised
                      ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                  }`}
                >
                  <Hand className="w-4 h-4" />
                  <span>{handRaised ? 'Baixar Mão' : 'Levantar Mão'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-red-700 hover:bg-red-800 text-white cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Sair da Sala</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-bold text-slate-900">Sobre este debate ao vivo</p>
              <p className="text-xs text-slate-600 leading-relaxed">{room.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setSideTab('materials')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-[#0F766E] border border-emerald-200 shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>
                {isHost
                  ? `Gerir Materiais (${materials.length})`
                  : `Materiais de Apoio (${materials.length})`}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Single Shared Chat + Área do Formador + Participants */}
        <div
          className={`${
            stageExpanded ? 'lg:col-span-12 h-[420px]' : 'lg:col-span-4 xl:col-span-3 h-[680px]'
          } bg-white border border-slate-200 rounded-2xl flex flex-col overflow-hidden`}
        >
          {/* Panel Tabs */}
          <div className="flex items-center gap-1 p-2 bg-slate-50 border-b border-slate-200 shrink-0 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSideTab('chat')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                sideTab === 'chat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat Único ({messages.length})</span>
            </button>
            {isHost && (
              <button
                type="button"
                onClick={() => setSideTab('instructor_inbox')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                  sideTab === 'instructor_inbox'
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'text-[#0F766E] hover:bg-emerald-50'
                }`}
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>Área Formador ({studentMessages.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSideTab('materials')}
              className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                sideTab === 'materials'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Materiais ({materials.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSideTab('participants')}
              className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                sideTab === 'participants' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>{participants.length}</span>
            </button>
          </div>

          {/* Chat Filter Bar (Students & Host) */}
          {sideTab === 'chat' && (
            <div className="px-3 py-2 border-b border-slate-100 bg-white flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-slate-500">
                Chat visível para todos os participantes
              </span>
              <div className="inline-flex items-center gap-1 bg-slate-100 rounded-md p-0.5">
                <button
                  type="button"
                  onClick={() => setChatFilter('all')}
                  className={`px-2 py-1 text-[10px] font-semibold rounded cursor-pointer ${
                    chatFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={() => setChatFilter('instructor')}
                  className={`px-2 py-1 text-[10px] font-semibold rounded cursor-pointer ${
                    chatFilter === 'instructor'
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Formador
                </button>
              </div>
            </div>
          )}

          {/* Panel Body */}
          {sideTab === 'materials' && currentUser ? (
            <VirtualRoomMaterialsPanel
              roomId={roomId}
              currentUserId={currentUser.id}
              currentUserName={currentUser.name}
              canManage={isHost}
              materials={materials}
            />
          ) : (
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {sideTab === 'chat' && (
              <>
                {visibleChatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 px-4 space-y-1.5">
                    <MessageSquare className="w-8 h-8 text-slate-300" />
                    <p className="font-semibold text-slate-700">
                      {chatFilter === 'instructor'
                        ? 'Ainda sem respostas oficiais do formador'
                        : 'Chat único pronto para debate'}
                    </p>
                    <p>
                      Todas as mensagens enviadas aqui aparecem para o formador e todos os alunos da
                      sala em tempo real.
                    </p>
                  </div>
                ) : (
                  visibleChatMessages.map((msg) => {
                    const isMine = msg.senderId === currentUser?.id;
                    const isOfficial = msg.isInstructorBroadcast;
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                          isOfficial
                            ? 'bg-emerald-50 border-[#0F766E]/40'
                            : isMine
                            ? 'bg-slate-900 text-white border-slate-800 ml-5'
                            : 'bg-slate-50 border-slate-200 mr-5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-bold truncate ${
                                isOfficial
                                  ? 'text-[#0F766E]'
                                  : isMine
                                  ? 'text-white'
                                  : 'text-slate-900'
                              }`}
                            >
                              {msg.senderName}
                            </span>
                            {isOfficial && (
                              <span className="px-1.5 py-0.5 rounded bg-[#0F766E] text-white text-[9px] font-bold uppercase shrink-0">
                                Resposta do Formador
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] tabular-nums shrink-0 ${
                              isMine && !isOfficial ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {formatDateTimePt(msg.createdAt)}
                          </span>
                        </div>

                        {msg.replyToSender && msg.replyToPreview && (
                          <div
                            className={`rounded-lg px-2.5 py-1.5 border-l-2 text-[11px] ${
                              isOfficial
                                ? 'bg-white/80 border-[#0F766E] text-slate-700'
                                : isMine
                                ? 'bg-slate-800 border-emerald-400 text-slate-200'
                                : 'bg-white border-slate-400 text-slate-600'
                            }`}
                          >
                            <span className="font-semibold block">{msg.replyToSender}:</span>
                            <span className="line-clamp-2">{msg.replyToPreview}</span>
                          </div>
                        )}

                        <p
                          className={`whitespace-pre-wrap leading-relaxed break-words ${
                            isMine && !isOfficial ? 'text-slate-100' : 'text-slate-800'
                          }`}
                        >
                          {msg.body}
                        </p>

                        <div className="pt-1 flex items-center justify-end gap-1.5">
                          {isHost && !isOfficial && (
                            <button
                              type="button"
                              onClick={() => setReplyTarget(msg)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-[#0F766E] bg-white border border-emerald-200 hover:bg-emerald-50 rounded-md cursor-pointer"
                            >
                              <Reply className="w-3 h-3" />
                              <span>Responder para Todos</span>
                            </button>
                          )}
                          {currentUser?.role === 'main_admin' && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteRoomMessage(msg.id)}
                              title="Remover mensagem (Moderação Admin)"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remover</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </>
            )}

            {sideTab === 'instructor_inbox' && isHost && (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 leading-relaxed">
                  <strong>Área do Formador:</strong> Veja todas as dúvidas enviadas pelos alunos. Ao
                  clicar em <strong>Responder para Todos</strong>, a sua resposta aparece destacada
                  no chat único e <strong>todos os alunos conseguem ler</strong> imediatamente.
                </div>

                {studentMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-10">
                    Ainda não chegaram mensagens de alunos nesta sala.
                  </p>
                ) : (
                  studentMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-xl p-3 bg-slate-50 border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{msg.senderName}</span>
                        <span className="text-[10px] text-slate-500 tabular-nums">
                          {formatDateTimePt(msg.createdAt)}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                        {msg.body}
                      </p>
                      <button
                        type="button"
                        onClick={() => setReplyTarget(msg)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                        <span>Responder para Todos</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {sideTab === 'participants' && (
              <div className="space-y-2">
                {participants.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {p.userName}{' '}
                        {p.id === currentUser?.id ? '(Você)' : ''}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {p.userRole === 'main_admin'
                          ? 'Administrador Principal (Inspeção)'
                          : p.isHost
                          ? 'Formador / Anfitrião'
                          : getRoleLabel(p.userRole)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.handRaised && (
                        <span className="p-1 rounded bg-amber-100 text-amber-800" title="Mão levantada">
                          <Hand className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {p.audioEnabled ? (
                        <Mic className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      {p.videoEnabled ? (
                        <Video className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <VideoOff className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {/* Chat Input Composer */}
          {(sideTab === 'chat' || sideTab === 'instructor_inbox') && (
            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t border-slate-200 bg-slate-50 space-y-2 shrink-0"
            >
              {replyTarget && (
                <div className="flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950">
                  <div className="min-w-0">
                    <span className="font-bold">
                      A responder para todos a {replyTarget.senderName}:
                    </span>
                    <p className="truncate text-emerald-800">{replyTarget.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTarget(null)}
                    className="text-emerald-800 hover:text-emerald-950 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {chatError && (
                <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                  {chatError}
                </p>
              )}

              <div className="flex items-end gap-2">
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={draftMessage}
                  onChange={(e) => setDraftMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (draftMessage.trim()) {
                        void handleSendMessage(e as unknown as React.FormEvent);
                      }
                    }
                  }}
                  placeholder={
                    isHost
                      ? 'Escreva a sua resposta (todos os alunos vão ver)...'
                      : 'Escreva a sua mensagem no chat único...'
                  }
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg resize-none focus:outline-none focus:border-[#0F766E]"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !draftMessage.trim()}
                  aria-label="Enviar mensagem"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 text-white shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              {isHost && (
                <p className="text-[10px] text-[#0F766E] font-medium">
                  As suas mensagens saem destacadas como &ldquo;Resposta do Formador&rdquo; para
                  todos os alunos da sala.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
