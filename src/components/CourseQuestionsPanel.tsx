import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Mail,
  MessageSquare,
  Send,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { usePlatform } from '../context/PlatformContext';
import { CourseQuestion, UserRole, VirtualRoom } from '../types';
import { generateId } from '../utils/format';

interface CourseQuestionsPanelProps {
  courseId: string;
  instructorId: string;
  mode: 'student' | 'instructor';
  enrollmentId?: string;
  activeLessonId?: string;
  activeLessonTitle?: string;
  onOpenMessages?: (recipientId?: string) => void;
  onOpenVirtualRoom?: (roomId: string) => void;
  linkedVirtualRooms?: VirtualRoom[];
}

function formatQuestionTime(raw: unknown): string {
  if (!raw) return '';
  try {
    if (typeof raw === 'string') {
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleString('pt-AO', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (typeof raw === 'object' && raw !== null && 'toDate' in raw) {
      const d = (raw as { toDate: () => Date }).toDate();
      return d.toLocaleString('pt-AO', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  } catch {
    return '';
  }
  return '';
}

export const CourseQuestionsPanel: React.FC<CourseQuestionsPanelProps> = ({
  courseId,
  instructorId,
  mode,
  enrollmentId,
  activeLessonId,
  activeLessonTitle,
  onOpenMessages,
  onOpenVirtualRoom,
  linkedVirtualRooms = [],
}) => {
  const { currentUser } = usePlatform();
  const [questions, setQuestions] = useState<CourseQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'unanswered'>('all');
  const [replyTarget, setReplyTarget] = useState<{
    studentThreadId: string;
    studentName: string;
    lessonId?: string;
    lessonTitle?: string;
    enrollmentId?: string;
  } | null>(null);

  useEffect(() => {
    if (!currentUser || !courseId) {
      setQuestions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const colRef = collection(db, 'courses', courseId, 'questions');
    const isAdminUser =
      currentUser.role === 'main_admin' || currentUser.role === 'aux_admin';
    const q =
      mode === 'instructor'
        ? isAdminUser
          ? query(colRef, limit(150))
          : query(colRef, where('instructorId', '==', currentUser.id), limit(150))
        : query(
            colRef,
            where('studentThreadId', '==', currentUser.id),
            limit(150)
          );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CourseQuestion[] = snap.docs
          .map((d) => {
            const data = d.data();
            const rawCreated = data.createdAt;
            let createdAtStr = '';
            if (typeof rawCreated === 'string') {
              createdAtStr = rawCreated;
            } else if (
              rawCreated &&
              typeof rawCreated === 'object' &&
              'toDate' in rawCreated
            ) {
              try {
                createdAtStr = (rawCreated as { toDate: () => Date }).toDate().toISOString();
              } catch {
                createdAtStr = '';
              }
            }
            const rawRole = String(data.senderRole || (data.isInstructorReply ? 'instructor' : 'student'));
            const senderRole: UserRole =
              rawRole === 'student' ||
              rawRole === 'instructor' ||
              rawRole === 'seller' ||
              rawRole === 'aux_admin' ||
              rawRole === 'main_admin'
                ? rawRole
                : 'student';
            return {
              id: d.id,
              courseId: String(data.courseId || courseId),
              instructorId: String(data.instructorId || instructorId),
              studentThreadId: String(data.studentThreadId || ''),
              senderId: String(data.senderId || ''),
              senderName: String(data.senderName || 'Utilizador'),
              senderRole,
              isInstructorReply: Boolean(data.isInstructorReply),
              enrollmentId: data.enrollmentId ? String(data.enrollmentId) : undefined,
              lessonId: data.lessonId ? String(data.lessonId) : undefined,
              lessonTitle: data.lessonTitle ? String(data.lessonTitle) : undefined,
              body: String(data.body || ''),
              createdAt: createdAtStr,
            };
          })
          .sort((a, b) => (a.createdAt || '9999').localeCompare(b.createdAt || '9999'));
        setQuestions(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setErrorMsg('Não foi possível carregar as dúvidas deste curso neste momento.');
        handleFirestoreError(err, OperationType.LIST, `courses/${courseId}/questions`);
      }
    );

    return () => unsub();
  }, [courseId, currentUser, instructorId, mode]);

  const threads = useMemo(() => {
    const map = new Map<string, CourseQuestion[]>();
    questions.forEach((item) => {
      const key = item.studentThreadId || item.senderId;
      const existing = map.get(key) || [];
      existing.push(item);
      map.set(key, existing);
    });
    const list = Array.from(map.entries()).map(([studentThreadId, items]) => {
      const firstStudentMsg = items.find((m) => !m.isInstructorReply) || items[0];
      const lastMsg = items[items.length - 1];
      const hasInstructorReplyAfterLastStudent =
        items.length > 0 && lastMsg.isInstructorReply;
      return {
        studentThreadId,
        studentName: firstStudentMsg?.senderName || 'Aluno',
        enrollmentId: firstStudentMsg?.enrollmentId,
        lastLessonId: lastMsg?.lessonId || firstStudentMsg?.lessonId,
        lastLessonTitle: lastMsg?.lessonTitle || firstStudentMsg?.lessonTitle,
        needsReply: !hasInstructorReplyAfterLastStudent,
        items,
      };
    });
    if (mode === 'instructor' && filterMode === 'unanswered') {
      return list.filter((t) => t.needsReply);
    }
    return list;
  }, [questions, mode, filterMode]);

  const unansweredCount = useMemo(() => {
    if (mode !== 'instructor') return 0;
    const map = new Map<string, CourseQuestion[]>();
    questions.forEach((item) => {
      const key = item.studentThreadId || item.senderId;
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    });
    let count = 0;
    map.forEach((arr) => {
      const last = arr[arr.length - 1];
      if (last && !last.isInstructorReply) count += 1;
    });
    return count;
  }, [questions, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const cleanBody = body.trim().slice(0, 1500);
    if (!cleanBody) return;

    setErrorMsg(null);
    setSentNotice(null);

    if (mode === 'instructor' && !replyTarget) {
      setErrorMsg('Clique em "Responder ao Aluno" numa conversa antes de enviar a resposta.');
      return;
    }
    if (mode === 'student' && !enrollmentId) {
      setErrorMsg('Precisa de estar inscrito neste curso para enviar dúvidas ao formador.');
      return;
    }

    setSending(true);
    try {
      const docId = generateId('QST');
      const rawName = (currentUser.name || (mode === 'instructor' ? 'Formador' : 'Aluno')).trim();
      const safeName = (rawName.length >= 2 ? rawName : `${rawName} User`).slice(0, 120);
      const payload: Record<string, unknown> = {
        id: docId,
        courseId,
        instructorId,
        studentThreadId:
          mode === 'instructor' && replyTarget
            ? replyTarget.studentThreadId
            : currentUser.id,
        senderId: currentUser.id,
        senderName: safeName,
        senderRole: currentUser.role,
        isInstructorReply: mode === 'instructor',
        body: cleanBody,
        createdAt: serverTimestamp(),
      };

      const targetEnrollmentId =
        mode === 'instructor' ? replyTarget?.enrollmentId : enrollmentId;
      if (targetEnrollmentId) {
        payload.enrollmentId = targetEnrollmentId;
      }

      const targetLessonId = mode === 'instructor' ? replyTarget?.lessonId : activeLessonId;
      const targetLessonTitle =
        mode === 'instructor' ? replyTarget?.lessonTitle : activeLessonTitle;
      if (targetLessonId) payload.lessonId = targetLessonId.slice(0, 128);
      if (targetLessonTitle) payload.lessonTitle = targetLessonTitle.slice(0, 160);

      await setDoc(doc(db, 'courses', courseId, 'questions', docId), payload);
      setBody('');
      if (mode === 'instructor') {
        setSentNotice(`Resposta enviada para ${replyTarget?.studentName || 'o aluno'}!`);
      } else {
        setSentNotice('Dúvida enviada ao formador! Receberá a resposta aqui mesmo.');
      }
      window.setTimeout(() => setSentNotice(null), 5000);
    } catch (err) {
      setErrorMsg('Não foi possível enviar a mensagem. Tente novamente.');
      handleFirestoreError(err, OperationType.CREATE, `courses/${courseId}/questions`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#0F766E] shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {mode === 'instructor'
                ? 'Dúvidas e Acompanhamento Direto dos Alunos'
                : 'Tirar Dúvidas com o Formador'}
            </h3>
            <p className="text-xs text-slate-500">
              {mode === 'instructor'
                ? 'Responda diretamente às perguntas feitas pelos alunos durante cada vídeo.'
                : 'Converse com o formador diretamente a partir desta aula e acompanhe as respostas.'}
            </p>
          </div>
        </div>

        {mode === 'instructor' && (
          <div className="inline-flex rounded-lg bg-slate-100 p-1 self-start">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas ({threads.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('unanswered')}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                filterMode === 'unanswered'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Por Responder ({unansweredCount})
            </button>
          </div>
        )}
      </div>

      {/* Atalhos para aluno: Mensagem privada ou Sala Virtual */}
      {mode === 'student' && (onOpenMessages || linkedVirtualRooms.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 pb-1 border-b border-slate-100">
          {onOpenMessages && (
            <button
              type="button"
              onClick={() => onOpenMessages(instructorId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Mensagem Privada ao Formador</span>
            </button>
          )}
          {onOpenVirtualRoom &&
            linkedVirtualRooms.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => onOpenVirtualRoom(room.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>
                  Sala Virtual ao Vivo ({room.priceKz.toLocaleString('pt-AO')} Kz)
                </span>
              </button>
            ))}
        </div>
      )}

      {/* Lista de conversas */}
      <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
        {loading ? (
          <p className="text-xs text-slate-500 py-4 text-center">A carregar dúvidas...</p>
        ) : threads.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            {mode === 'instructor'
              ? filterMode === 'unanswered'
                ? 'Todas as dúvidas dos alunos já foram respondidas!'
                : 'Ainda não existem dúvidas enviadas pelos alunos neste curso.'
              : 'Tem alguma dúvida sobre este vídeo? Escreva abaixo e o formador responderá aqui.'}
          </div>
        ) : (
          threads.map((thread) => {
            const isReplyingHere =
              mode === 'instructor' &&
              replyTarget?.studentThreadId === thread.studentThreadId;
            return (
              <div
                key={thread.studentThreadId}
                className={`rounded-xl border p-3 space-y-2.5 ${
                  isReplyingHere
                    ? 'border-[#0F766E] bg-emerald-50/30'
                    : thread.needsReply && mode === 'instructor'
                    ? 'border-amber-200 bg-amber-50/20'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {mode === 'instructor' ? thread.studentName : 'A minha conversa com o Formador'}
                    </span>
                    {thread.lastLessonTitle && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 truncate max-w-[200px]">
                        {thread.lastLessonTitle}
                      </span>
                    )}
                    {mode === 'instructor' && thread.needsReply && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                        Por responder
                      </span>
                    )}
                  </div>
                  {mode === 'instructor' && (
                    <button
                      type="button"
                      onClick={() =>
                        setReplyTarget({
                          studentThreadId: thread.studentThreadId,
                          studentName: thread.studentName,
                          lessonId: thread.lastLessonId,
                          lessonTitle: thread.lastLessonTitle,
                          enrollmentId: thread.enrollmentId,
                        })
                      }
                      className="text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer shrink-0"
                    >
                      Responder ao Aluno
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {thread.items.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                        msg.isInstructorReply
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-950 ml-3 sm:ml-6'
                          : 'bg-white border border-slate-200 text-slate-800 mr-2 sm:mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="font-bold flex items-center gap-1">
                          {msg.isInstructorReply && (
                            <UserCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                          )}
                          <span>
                            {msg.isInstructorReply ? 'Resposta do Formador' : msg.senderName}
                          </span>
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {formatQuestionTime(msg.createdAt)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap">{msg.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Formulário de envio */}
      {sentNotice && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
          <span>{sentNotice}</span>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-2">
        {mode === 'instructor' && replyTarget && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <span>
              A responder para <strong>{replyTarget.studentName}</strong>
              {replyTarget.lessonTitle ? ` · ${replyTarget.lessonTitle}` : ''}
            </span>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              aria-label="Cancelar resposta"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {mode === 'student' && activeLessonTitle && (
          <p className="text-[11px] text-slate-500">
            Aula selecionada: <strong className="text-slate-700">{activeLessonTitle}</strong>
          </p>
        )}

        <div className="flex gap-2">
          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              mode === 'instructor'
                ? replyTarget
                  ? `Escreva a sua resposta para ${replyTarget.studentName}...`
                  : 'Selecione "Responder ao Aluno" acima para escrever...'
                : 'Escreva a sua dúvida para o formador...'
            }
            disabled={mode === 'instructor' && !replyTarget}
            className="flex-1 px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E] disabled:bg-slate-50 disabled:text-slate-400"
          />
          <button
            type="submit"
            disabled={sending || !body.trim() || (mode === 'instructor' && !replyTarget)}
            className="self-end inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 rounded-lg cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'A enviar...' : mode === 'instructor' ? 'Responder' : 'Enviar'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
