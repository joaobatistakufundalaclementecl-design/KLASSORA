import React, { useState } from 'react';
import { Mail, Send } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { formatDateTimePt, getRoleLabel } from '../utils/format';

interface MessagesPanelProps {
  initialRecipientId?: string;
  initialSubject?: string;
}

export const MessagesPanel: React.FC<MessagesPanelProps> = ({
  initialRecipientId = '',
  initialSubject = '',
}) => {
  const { state, currentUser, sendMessage, markMessageRead } = usePlatform();
  const [recipientId, setRecipientId] = useState(
    initialRecipientId || state.users.find((u) => u.id !== currentUser?.id)?.id || ''
  );
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [boxFilter, setBoxFilter] = useState<'all' | 'inbox' | 'sent'>('all');

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-base text-slate-700">Inicie sessão para aceder às mensagens internas.</p>
      </div>
    );
  }

  const myMessages = state.messages.filter((m) => {
    const involvesMe = m.recipientId === currentUser.id || m.senderId === currentUser.id;
    if (!involvesMe) return false;
    if (boxFilter === 'inbox') return m.recipientId === currentUser.id;
    if (boxFilter === 'sent') return m.senderId === currentUser.id;
    return true;
  });

  const recipients = state.users.filter((u) => u.id !== currentUser.id && u.status === 'active');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await sendMessage({ recipientId, subject, body });
    setFeedback(res.message);
    if (res.ok) {
      setBody('');
      setSubject('');
    }
    window.setTimeout(() => setFeedback(null), 4000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium text-[#0F766E]">Comunicação Interna</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Sistema de Mensagens</h1>
        <p className="text-sm text-slate-600">
          Comunique diretamente com alunos, formadores, vendedores e administradores.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Composer */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Mail className="w-4 h-4 text-[#0F766E]" />
            <span>Nova Mensagem</span>
          </div>

          <form onSubmit={handleSend} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Destinatário</label>
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              >
                {recipients.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({getRoleLabel(u.role)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assunto</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex: Dúvida sobre aula ou pagamento"
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mensagem</label>
              <textarea
                rows={4}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Escreva a sua mensagem..."
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>

            {feedback && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {feedback}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Enviar Mensagem</span>
            </button>
          </form>
        </div>

        {/* Message List */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">Caixa de Mensagens</h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'inbox', label: 'Recebidas' },
                  { id: 'sent', label: 'Enviadas' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBoxFilter(t.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    boxFilter === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {myMessages.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Nenhuma mensagem nesta caixa.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {myMessages.map((m) => {
                const isIncoming = m.recipientId === currentUser.id;
                const unread = isIncoming && !m.read;
                return (
                  <div
                    key={m.id}
                    onClick={() => isIncoming && markMessageRead(m.id)}
                    className={`py-4 space-y-2 ${unread ? 'bg-emerald-50/40 -mx-3 px-3 rounded-lg' : ''}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {isIncoming ? `De: ${m.senderName}` : `Para: ${m.recipientName}`} ·{' '}
                        {getRoleLabel(isIncoming ? m.senderRole : m.recipientRole)}
                      </span>
                      <span className="tabular-nums">
                        {unread ? 'Nova · ' : ''}
                        {formatDateTimePt(m.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{m.subject}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{m.body}</p>
                    {isIncoming && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markMessageRead(m.id);
                          setRecipientId(m.senderId);
                          setSubject(m.subject.startsWith('Re:') ? m.subject : `Re: ${m.subject}`);
                        }}
                        className="text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                      >
                        Responder
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
