import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Lock,
  MessageSquare,
  PlusCircle,
  Radio,
  Search,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { COURSE_CATEGORIES } from '../data/seedData';
import { VirtualRoom } from '../types';
import { formatKz } from '../utils/format';
import { CheckoutModal } from './CheckoutModal';

interface VirtualRoomsViewProps {
  onBack?: () => void;
  backLabel?: string;
  onEnterRoom: (roomId: string) => void;
  onCreateRoom: () => void;
  onRequireAuth: () => void;
}

export const VirtualRoomsView: React.FC<VirtualRoomsViewProps> = ({
  onBack,
  backLabel = 'Voltar à página anterior',
  onEnterRoom,
  onCreateRoom,
  onRequireAuth,
}) => {
  const {
    state,
    currentUser,
    hasVirtualRoomAccess,
    hasPendingOrder,
    purchaseVirtualRoom,
  } = usePlatform();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [checkoutRoom, setCheckoutRoom] = useState<VirtualRoom | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const visibleRooms = state.virtualRooms.filter((r) => {
    if (r.status === 'published') return true;
    if (currentUser && (r.instructorId === currentUser.id || currentUser.role === 'main_admin')) {
      return true;
    }
    return false;
  });

  const categories = ['Todos', ...COURSE_CATEGORIES];
  const filtered = visibleRooms.filter((room) => {
    const matchesCat = category === 'Todos' || room.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      room.title.toLowerCase().includes(q) ||
      room.instructorName.toLowerCase().includes(q) ||
      (room.courseTitle || '').toLowerCase().includes(q) ||
      room.description.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-2 -ml-3 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </button>
      )}

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#0F766E] uppercase tracking-wider">
            Pacote Avançado · Ao Vivo
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Salas Virtuais KLASSORA
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Além dos cursos gravados, aprofunde cada tema diretamente com o formador numa sala paga
            com áudio, vídeo ao vivo e chat único. O formador ativa o pacote da sala e cada aula ao
            vivo; o aluno paga o seu lugar para participar.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Procurar sala ou formador..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </div>
          <button
            type="button"
            onClick={onCreateRoom}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Criar Sala Virtual</span>
          </button>
        </div>
      </div>

      {/* Value highlights strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#0F766E] flex items-center justify-center shrink-0">
            <Video className="w-4.5 h-4.5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Áudio e Vídeo ao Vivo</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Fale e debata diretamente com o formador e colegas dentro da sala.
            </p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#0F766E] flex items-center justify-center shrink-0">
            <MessageSquare className="w-4.5 h-4.5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Chat Único e Transparente</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Todos os alunos escrevem no mesmo chat e veem cada resposta oficial do formador.
            </p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#0F766E] flex items-center justify-center shrink-0">
            <Lock className="w-4.5 h-4.5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Acesso Exclusivo Pago</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Liberação segura após pagamento e validação pelo Administrador Principal.
            </p>
          </div>
        </div>
      </div>

      {currentUser?.role === 'main_admin' && (
        <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-indigo-950">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
            <span>
              <strong>Modo Administrador Principal:</strong> Pode entrar e inspecionar{' '}
              <strong>todas as {visibleRooms.length} sala(s) virtual(is)</strong> criadas por
              qualquer formador (incluindo salas pendentes, arquivadas ou ao vivo), sem efetuar
              pagamento.
            </span>
          </div>
          <span className="font-semibold text-indigo-800 shrink-0 tabular-nums">
            {visibleRooms.filter((r) => r.isLive).length} ao vivo agora
          </span>
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {notice}
        </div>
      )}

      {/* Category tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-lg overflow-x-auto">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <Video className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-base font-semibold text-slate-900">
            Nenhuma Sala Virtual publicada neste filtro
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Os formadores podem criar salas virtuais pagas no seu painel. Assim que aprovadas pelo
            Administrador Principal, ficam disponíveis aqui para os alunos.
          </p>
          <button
            type="button"
            onClick={onCreateRoom}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Criar a Primeira Sala Virtual</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((room) => {
            const hasAccess = hasVirtualRoomAccess(room.id);
            const isPendingOrder = !hasAccess && hasPendingOrder('virtual_room', room.id);
            const isInstructorPaid = room.instructorPaid !== false;
            const isPublished = room.status === 'published';
            const canBuyNow = isPublished && isInstructorPaid;

            return (
              <article
                key={room.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#0F766E] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 truncate">
                      {room.category}
                    </span>
                    {room.isLive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 shrink-0">
                        <Radio className="w-3 h-3 animate-pulse" />
                        <span>AO VIVO</span>
                      </span>
                    ) : !isInstructorPaid ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                        Aguarda Pacote Formador
                      </span>
                    ) : !isPublished ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                        {room.status === 'pending_approval'
                          ? 'Aguarda Aprovação Admin'
                          : room.status === 'rejected'
                          ? 'Rejeitada'
                          : 'Arquivada'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 shrink-0">
                        Pacote Avançado
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-lg font-bold text-slate-900 leading-snug line-clamp-2">
                      {room.title}
                    </h2>
                    <p className="text-xs text-slate-600">
                      Formador: <strong className="text-slate-900">{room.instructorName}</strong>
                    </p>
                    {room.courseTitle && (
                      <p className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11px] text-[#0F766E] font-medium max-w-full truncate">
                        Aprofundamento do curso: {room.courseTitle}
                      </p>
                    )}
                  </div>

                  <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                    {room.description}
                  </p>

                  <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    <CalendarClock className="w-4 h-4 text-[#0F766E] shrink-0" />
                    <span className="truncate">{room.scheduleLabel}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">Valor de Entrada</span>
                    {hasAccess ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Acesso Liberado</span>
                      </span>
                    ) : (
                      <span className="text-xl font-bold text-[#0F766E] tabular-nums">
                        {formatKz(room.priceKz)}
                      </span>
                    )}
                  </div>

                  {hasAccess ? (
                    <button
                      type="button"
                      onClick={() => onEnterRoom(room.id)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                      <span>
                        {currentUser?.role === 'main_admin' && room.instructorId !== currentUser.id
                          ? room.isLive
                            ? 'Inspecionar Sala Ao Vivo'
                            : 'Entrar e Inspecionar Sala'
                          : room.isLive
                          ? 'Entrar na Sala Ao Vivo'
                          : 'Entrar na Sala Virtual'}
                      </span>
                    </button>
                  ) : isPendingOrder ? (
                    <div className="w-full py-2.5 px-3 text-center text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
                      Pagamento submetido · Aguarda Aprovação Admin
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canBuyNow}
                      onClick={() => {
                        if (!currentUser) {
                          onRequireAuth();
                          return;
                        }
                        setCheckoutRoom(room);
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      <span>
                        {canBuyNow
                          ? `Pagar e Entrar (${formatKz(room.priceKz)})`
                          : !isInstructorPaid
                          ? 'Aguarda Ativação do Formador'
                          : 'Aguarda Publicação'}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {checkoutRoom && (
        <CheckoutModal
          itemTitle={checkoutRoom.title}
          itemType="virtual_room"
          sellerName={checkoutRoom.instructorName}
          priceKz={checkoutRoom.priceKz}
          onConfirm={async (method, ref, proof) => {
            const res = await purchaseVirtualRoom(checkoutRoom.id, method, ref, proof);
            if (res.ok) {
              setNotice(res.message);
            }
            return res;
          }}
          onClose={() => setCheckoutRoom(null)}
        />
      )}
    </div>
  );
};
