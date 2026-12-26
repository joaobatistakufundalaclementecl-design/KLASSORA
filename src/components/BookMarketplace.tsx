import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Download, FileText, MessageSquare, Search, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { BOOK_CATEGORIES } from '../data/seedData';
import { Book } from '../types';
import { formatKz } from '../utils/format';
import { formatBytesReadable, resolvePlatformMediaBlob } from '../utils/mediaStorage';
import { SmartImage } from './SmartImage';
import { CheckoutModal } from './CheckoutModal';

interface BookMarketplaceProps {
  onBack?: () => void;
  backLabel?: string;
  onRequireAuth: () => void;
  onOpenSellBook: () => void;
  onOpenMessages: (recipientId: string, subject: string) => void;
}

export const BookMarketplace: React.FC<BookMarketplaceProps> = ({
  onBack,
  backLabel = 'Voltar à página anterior',
  onRequireAuth,
  onOpenSellBook,
  onOpenMessages,
}) => {
  const { state, currentUser, hasPurchasedBook, hasPendingOrder, purchaseBook } = usePlatform();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [checkoutBook, setCheckoutBook] = useState<Book | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadBook = async (book: Book) => {
    if (!book.fileUrl) return;
    setDownloadingId(book.id);
    try {
      const resolved = await resolvePlatformMediaBlob(book.fileUrl);
      const a = document.createElement('a');
      a.href = resolved.objectUrl;
      a.download = book.fileName || resolved.fileName || `${book.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (resolved.isObjectUrl) {
        window.setTimeout(() => URL.revokeObjectURL(resolved.objectUrl), 1500);
      }
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : 'Não foi possível descarregar o ficheiro do livro.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  useEffect(() => {
    if (!selectedBook || checkoutBook) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedBook(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedBook, checkoutBook]);

  const publishedBooks = state.books.filter((b) => b.status === 'published');
  const categories = ['Todos', ...BOOK_CATEGORIES];

  const filtered = publishedBooks.filter((b) => {
    const matchesCat = category === 'Todos' || b.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.sellerName.toLowerCase().includes(q);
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
          <p className="text-xs font-medium text-[#0F766E]">Comércio de Livros</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Livraria KLASSORA</h1>
          <p className="text-sm text-slate-600">
            Consulte obras publicadas por autores e vendedores verificados em Kwanza.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Procurar livro ou autor..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </div>
          <button
            type="button"
            onClick={onOpenSellBook}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Publicar Livro</span>
          </button>
        </div>
      </div>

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
              category === cat ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">Nenhum livro encontrado</p>
          <p className="text-sm text-slate-600">
            Ajuste os filtros ou publique o primeiro livro nesta categoria.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((book) => {
            const owned = hasPurchasedBook(book.id);
            return (
              <article
                key={book.id}
                onClick={() => setSelectedBook(book)}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#0F766E] transition-colors cursor-pointer"
              >
                <div className="flex gap-4">
                  <div className="w-28 aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 shrink-0">
                    <SmartImage
                      src={book.imageUrl}
                      alt={book.title}
                      title={book.title}
                      kind="book"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-xs text-slate-500 truncate">{book.category}</p>
                    <h2 className="text-base font-semibold text-slate-900 leading-snug line-clamp-2">
                      {book.title}
                    </h2>
                    <p className="text-xs text-slate-600 truncate">Por {book.author}</p>
                    <p className="text-xs text-slate-500">{book.format}</p>
                    {book.fileUrl && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#0F766E]">
                        <FileText className="w-3 h-3" />
                        <span>Ficheiro Digital Incluído</span>
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-sm text-slate-600 line-clamp-2">{book.description}</p>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 truncate">{book.sellerName}</span>
                  {owned ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Adquirido</span>
                    </span>
                  ) : hasPendingOrder('book', book.id) ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      Aguarda Admin
                    </span>
                  ) : (
                    <span className="text-base font-bold text-[#0F766E] tabular-nums whitespace-nowrap shrink-0">
                      {formatKz(book.priceKz)}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Book Detail Modal */}
      {selectedBook && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedBook(null)}
        >
          <div
            className="bg-white w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedBook(null)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar</span>
                </button>
                <span className="text-sm font-semibold text-slate-900 truncate">
                  Detalhes do Livro
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                aria-label="Fechar"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-12 gap-6">
              <div className="sm:col-span-5 aspect-[3/4] rounded-lg overflow-hidden bg-slate-100">
                <SmartImage
                  src={selectedBook.imageUrl}
                  alt={selectedBook.title}
                  title={selectedBook.title}
                  kind="book"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{selectedBook.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedBook.format}</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">{selectedBook.title}</h3>
                  <p className="text-xs text-slate-600">
                    Autor: <strong>{selectedBook.author}</strong> · Vendedor:{' '}
                    <strong>{selectedBook.sellerName}</strong>
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed pt-2">
                    {selectedBook.description}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums pt-1">
                    Disponibilidade: {selectedBook.stock} unidade(s)
                  </p>
                  {selectedBook.fileUrl && (
                    <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-[#0F766E] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {selectedBook.fileName || 'Livro Digital (PDF)'}
                          </span>
                        </p>
                        {selectedBook.fileSizeBytes ? (
                          <p className="text-[11px] text-emerald-800">
                            Tamanho: {formatBytesReadable(selectedBook.fileSizeBytes)}
                          </p>
                        ) : null}
                      </div>
                      {hasPurchasedBook(selectedBook.id) ||
                      currentUser?.id === selectedBook.sellerId ||
                      currentUser?.role === 'main_admin' ||
                      currentUser?.role === 'aux_admin' ? (
                        <button
                          type="button"
                          disabled={downloadingId === selectedBook.id}
                          onClick={() => void handleDownloadBook(selectedBook)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg shrink-0 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            {downloadingId === selectedBook.id ? 'A abrir...' : 'Descarregar PDF'}
                          </span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-emerald-800 shrink-0">
                          Liberado após compra
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600">Preço</span>
                    <span className="text-2xl font-bold text-[#0F766E] tabular-nums">
                      {formatKz(selectedBook.priceKz)}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    {hasPendingOrder('book', selectedBook.id) ? (
                      <div className="flex-1 py-2.5 px-3 text-center text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
                        Pagamento submetido · Aguarda Aprovação do Administrador Principal
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!currentUser) {
                            setSelectedBook(null);
                            onRequireAuth();
                            return;
                          }
                          setCheckoutBook(selectedBook);
                        }}
                        className="flex-1 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                      >
                        {hasPurchasedBook(selectedBook.id) ? 'Comprar Novo Exemplar' : 'Comprar Livro'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentUser) {
                          setSelectedBook(null);
                          onRequireAuth();
                          return;
                        }
                        const sellerId = selectedBook.sellerId;
                        const title = selectedBook.title;
                        setSelectedBook(null);
                        onOpenMessages(sellerId, `Livro: ${title}`);
                      }}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Contactar Vendedor</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {checkoutBook && (
        <CheckoutModal
          itemTitle={checkoutBook.title}
          itemType="book"
          sellerName={checkoutBook.sellerName}
          priceKz={checkoutBook.priceKz}
          onConfirm={async (method, ref, proof) => {
            const res = await purchaseBook(checkoutBook.id, method, ref, proof);
            if (res.ok) {
              setNotice(res.message);
              setSelectedBook(null);
            }
            return res;
          }}
          onClose={() => setCheckoutBook(null)}
        />
      )}
    </div>
  );
};
