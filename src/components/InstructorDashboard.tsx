import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  Award,
  BookOpen,
  CheckCircle2,
  DollarSign,
  GraduationCap,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { BOOK_CATEGORIES, COURSE_CATEGORIES, GENERATED_IMAGES } from '../data/seedData';
import { Book, Certificate, Course, Lesson } from '../types';
import {
  formatDatePt,
  formatKz,
  getCourseTotalLessons,
  getCourseTotalMinutes,
} from '../utils/format';
import { CertificateModal } from './CertificateModal';
import { CheckoutModal } from './CheckoutModal';
import { ExtraYieldsPanel } from './ExtraYieldsPanel';
import { InviteFriendCard } from './InviteFriendCard';
import { LessonMediaUploader } from './LessonMediaUploader';
import { SmartImage } from './SmartImage';
import { WalletPhase2Card } from './WalletPhase2Card';

export type InstructorDashboardTab =
  | 'courses'
  | 'books'
  | 'marketplace'
  | 'students'
  | 'finance'
  | 'certificates'
  | 'discipline'
  | 'wallet'
  | 'extra_yields'
  | 'invite';

interface InstructorDashboardProps {
  initialTab?: InstructorDashboardTab;
  onOpenCourse: (courseId: string) => void;
  onBrowseCourses?: () => void;
  onBrowseBooks?: () => void;
  onSwitchToStudent?: () => void;
}

export const InstructorDashboard: React.FC<InstructorDashboardProps> = ({
  initialTab,
  onOpenCourse,
  onBrowseCourses,
  onBrowseBooks,
  onSwitchToStudent,
}) => {
  const {
    state,
    currentUser,
    createCourse,
    updateCourse,
    setCourseStatus,
    addModuleToCourse,
    addLessonToModule,
    updateLessonInModule,
    deleteLessonFromModule,
    createBook,
    setBookStatus,
    deleteBook,
    purchaseBook,
    isEnrolled,
    hasPurchasedBook,
    hasPendingOrder,
    getCreatorFinancials,
    acknowledgeWarning,
  } = usePlatform();

  const isSellerDefault = currentUser?.role === 'seller';
  const [tab, setTab] = useState<InstructorDashboardTab>(
    initialTab || (isSellerDefault ? 'books' : 'courses')
  );
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [walletSection, setWalletSection] = useState<'deposit' | 'withdraw'>('deposit');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);
  const [marketplaceSearch, setMarketplaceSearch] = useState('');
  const [marketplaceFilter, setMarketplaceFilter] = useState<'all' | 'courses' | 'books'>('all');
  const [checkoutBook, setCheckoutBook] = useState<Book | null>(null);

  // New Course Form State
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [cTitle, setCTitle] = useState('');
  const [cCategory, setCCategory] = useState(COURSE_CATEGORIES[0]);
  const [cPrice, setCPrice] = useState('25000');
  const [cDesc, setCDesc] = useState('');
  const [cImage, setCImage] = useState(GENERATED_IMAGES.courseTech);
  const [cModTitle, setCModTitle] = useState('Módulo 1: Introdução Prática');
  const [cLessonTitle, setCLessonTitle] = useState('Aula 1: Boas-vindas e Objetivos');
  const [cLessonMins, setCLessonMins] = useState('15');
  const [cLessonVideo, setCLessonVideo] = useState('');
  const [cLessonVideoFileName, setCLessonVideoFileName] = useState('');
  const [cLessonVideoSource, setCLessonVideoSource] = useState<'upload' | 'recording' | 'builtin'>('builtin');
  const [cLessonNotes, setCLessonNotes] = useState('Material introdutório da primeira aula.');
  const [cLessonMaterialUrl, setCLessonMaterialUrl] = useState('');
  const [cLessonMaterialFileName, setCLessonMaterialFileName] = useState('');

  // Course editing / module management
  const [managingCourseId, setManagingCourseId] = useState<string | null>(null);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [newModTitle, setNewModTitle] = useState('');
  const [targetModId, setTargetModId] = useState('');
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonMins, setNewLessonMins] = useState('15');
  const [newLessonVideo, setNewLessonVideo] = useState('');
  const [newLessonVideoFileName, setNewLessonVideoFileName] = useState('');
  const [newLessonVideoSource, setNewLessonVideoSource] = useState<'upload' | 'recording' | 'builtin'>('builtin');
  const [newLessonSummary, setNewLessonSummary] = useState('');
  const [newLessonMaterialUrl, setNewLessonMaterialUrl] = useState('');
  const [newLessonMaterialFileName, setNewLessonMaterialFileName] = useState('');

  const [editingLesson, setEditingLesson] = useState<{
    moduleId: string;
    lesson: Lesson;
  } | null>(null);
  const [mediaUploadBusy, setMediaUploadBusy] = useState(false);

  // New Book Form State
  const [showNewBook, setShowNewBook] = useState(false);
  const [bTitle, setBTitle] = useState('');
  const [bAuthor, setBAuthor] = useState(currentUser?.name || '');
  const [bCategory, setBCategory] = useState(BOOK_CATEGORIES[0]);
  const [bPrice, setBPrice] = useState('8500');
  const [bFormat, setBFormat] = useState<Book['format']>('Digital (PDF/EPUB)');
  const [bStock, setBStock] = useState('50');
  const [bDesc, setBDesc] = useState('');
  const [bImage, setBImage] = useState(GENERATED_IMAGES.bookGreen);

  if (!currentUser) return null;

  const myCourses = state.courses.filter((c) => c.instructorId === currentUser.id);
  const myBooks = state.books.filter((b) => b.sellerId === currentUser.id);
  const myOrders = state.orders.filter((o) => o.sellerId === currentUser.id);
  const myWarnings = state.warnings.filter((w) => w.instructorId === currentUser.id);
  const myPayouts = state.payouts.filter((p) => p.recipientId === currentUser.id);
  const myCertificates = state.certificates.filter((c) => c.studentId === currentUser.id);
  const myStudentEnrollments = state.enrollments.filter((e) => e.studentId === currentUser.id);
  const financials = getCreatorFinancials(currentUser.id);

  const otherCourses = state.courses.filter(
    (c) => c.status === 'published' && c.instructorId !== currentUser.id
  );
  const otherBooks = state.books.filter(
    (b) => b.status === 'published' && b.sellerId !== currentUser.id
  );

  const enrolledRows = state.enrollments.filter((enr) =>
    myCourses.some((c) => c.id === enr.courseId)
  );

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 4500);
  };

  const handleImageFileUpload = (
    file: File | undefined,
    setter: (val: string) => void
  ) => {
    if (!file) return;
    if (file.size > 400_000) {
      showNotice('A imagem deve ter no máximo 400 KB para armazenamento local rápido.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaUploadBusy) {
      showNotice('Aguarde o envio do vídeo ou material concluir antes de guardar o curso.');
      return;
    }
    const res = await createCourse({
      title: cTitle,
      category: cCategory,
      description: cDesc,
      priceKz: Number(cPrice),
      imageUrl: cImage,
      initialModuleTitle: cModTitle,
      initialLesson: {
        title: cLessonTitle,
        durationMinutes: Number(cLessonMins) || 15,
        videoUrl: cLessonVideo || 'builtin://pending',
        videoFileName: cLessonVideoFileName || undefined,
        videoSourceType: cLessonVideo ? cLessonVideoSource : 'builtin',
        materialSummary: cLessonNotes,
        materialUrl: cLessonMaterialUrl || undefined,
        materialFileName: cLessonMaterialFileName || undefined,
      },
    });
    showNotice(res.message);
    if (res.ok) {
      setShowNewCourse(false);
      setCTitle('');
      setCDesc('');
      setCLessonVideo('');
      setCLessonVideoFileName('');
      setCLessonVideoSource('builtin');
      setCLessonMaterialUrl('');
      setCLessonMaterialFileName('');
      if (res.courseId) {
        setManagingCourseId(res.courseId);
      }
    }
  };

  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createBook({
      title: bTitle,
      author: bAuthor,
      category: bCategory,
      description: bDesc,
      priceKz: Number(bPrice),
      format: bFormat,
      stock: Number(bStock),
      imageUrl: bImage,
    });
    showNotice(res.message);
    if (res.ok) {
      setShowNewBook(false);
      setBTitle('');
      setBDesc('');
    }
  };

  const managingCourse = myCourses.find((c) => c.id === managingCourseId) || null;
  const unacknowledgedWarnings = myWarnings.filter((w) => !w.acknowledgedByInstructor);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#0F766E]">
            Painel do Formador e Criador · Pode também comprar e estudar como Aluno
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{currentUser.name}</h1>
          {(currentUser.username || currentUser.phone) && (
            <p className="text-xs font-medium text-slate-500">
              {currentUser.username ? `@${currentUser.username}` : ''}
              {currentUser.username && currentUser.phone ? ' · ' : ''}
              {currentUser.phone || ''}
            </p>
          )}
          <p className="text-sm text-slate-600">
            Publique conteúdos, acompanhe vendas (80% líquido) ou explore e compre cursos e livros de outros formadores.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('marketplace')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Ver Produtos de Outros</span>
          </button>
          {onSwitchToStudent && (
            <button
              type="button"
              onClick={onSwitchToStudent}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              <span>
                Modo Aluno{myStudentEnrollments.length > 0 ? ` (${myStudentEnrollments.length})` : ''}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('invite')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#0F766E]" />
            <span>Convidar Amigo</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('extra_yields')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TrendingUp className="w-4 h-4" />
            <span>Rendimentos Extras</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setWalletSection('deposit');
              setTab('wallet');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowDownCircle className="w-4 h-4" />
            <span>Fazer Depósito</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('courses');
              setShowNewCourse(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Curso</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('books');
              setShowNewBook(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Publicar Livro</span>
          </button>
        </div>
      </div>

      {unacknowledgedWarnings.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">
                Tem {unacknowledgedWarnings.length} advertência(s) formal(is) a aguardar confirmação
                digital.
              </p>
              <p className="text-xs text-amber-800">
                Consulte o separador "Advertências e Disciplina" para confirmar a receção.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab('discipline')}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Rever Advertência
          </button>
        </div>
      )}

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {/* Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Vendas Brutas</p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatKz(financials.grossSalesKz)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Comissão KLASSORA (20%)</p>
          <p className="text-xl sm:text-2xl font-bold text-slate-600 tabular-nums mt-1">
            {formatKz(financials.platformCommissionKz)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Valor Líquido (80%)</p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatKz(financials.netEarnedKz)}
          </p>
          {financials.penaltiesKz > 0 && (
            <p className="text-xs text-red-700 tabular-nums mt-0.5">
              Penalizações: -{formatKz(financials.penaltiesKz)}
            </p>
          )}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Saldo na Carteira KLASSORA</p>
          <p className="text-xl sm:text-2xl font-bold text-[#0F766E] tabular-nums mt-1">
            {formatKz(financials.availableBalanceKz)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums mt-0.5">
            {financials.depositedKz > 0
              ? `Depositado: ${formatKz(financials.depositedKz)} · Levantado: ${formatKz(financials.paidOutKz + financials.withdrawnGrossKz)}`
              : `Já levantado/pago: ${formatKz(financials.paidOutKz + financials.withdrawnGrossKz)}`}
          </p>
          {financials.lockedYieldKz > 0 && (
            <p className="text-[11px] font-medium text-amber-800 tabular-nums mt-0.5">
              Cativo em Rendimentos: {formatKz(financials.lockedYieldKz)}
            </p>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-lg overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('courses')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'courses' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Video className="w-4 h-4" />
          <span>Meus Cursos ({myCourses.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('books')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'books' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Meus Livros ({myBooks.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('marketplace')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'marketplace' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Produtos de Outros ({otherCourses.length + otherBooks.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('students')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'students' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Alunos Inscritos ({enrolledRows.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('finance')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'finance' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Vendas e Pagamentos</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('discipline')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'discipline' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Advertências ({myWarnings.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('certificates')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'certificates' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Certificados ({myCertificates.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('wallet')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'wallet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>Depósito e Levantamentos</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('extra_yields')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'extra_yields' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Rendimentos Extras</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('invite')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'invite' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>Convidar Amigo</span>
        </button>
      </div>

      {/* COURSES TAB */}
      {tab === 'courses' && (
        <div className="space-y-6">
          {showNewCourse && (
            <form
              onSubmit={handleCreateCourse}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-base font-bold text-slate-900">Criar Novo Curso</h2>
                <button
                  type="button"
                  onClick={() => setShowNewCourse(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Fechar
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Título do Curso
                  </label>
                  <input
                    type="text"
                    required
                    value={cTitle}
                    onChange={(e) => setCTitle(e.target.value)}
                    placeholder="Ex: Contabilidade Geral para Empresas Angolanas"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Preço (Kz)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={cPrice}
                    onChange={(e) => setCPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Categoria</label>
                  <select
                    value={cCategory}
                    onChange={(e) => setCCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    {COURSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Imagem de Capa (Escolher ou carregar ficheiro)
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={cImage}
                      onChange={(e) => setCImage(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    >
                      <option value={GENERATED_IMAGES.courseTech}>Capa Tecnologia</option>
                      <option value={GENERATED_IMAGES.courseFinance}>Capa Negócios & Finanças</option>
                      <option value={GENERATED_IMAGES.courseDesign}>Capa Design & Criatividade</option>
                    </select>
                    <label className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap">
                      Carregar
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageFileUpload(e.target.files?.[0], setCImage)}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Descrição</label>
                <textarea
                  rows={3}
                  required
                  value={cDesc}
                  onChange={(e) => setCDesc(e.target.value)}
                  placeholder="Explique o que o aluno irá aprender neste curso..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <p className="text-xs font-semibold text-slate-800">
                  Primeiro Módulo e Primeira Aula em Vídeo
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nome do Módulo 1
                    </label>
                    <input
                      type="text"
                      required
                      value={cModTitle}
                      onChange={(e) => setCModTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Título da Lição 1
                    </label>
                    <input
                      type="text"
                      required
                      value={cLessonTitle}
                      onChange={(e) => setCLessonTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Duração (minutos)
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={cLessonMins}
                      onChange={(e) => setCLessonMins(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <LessonMediaUploader
                  videoUrl={cLessonVideo}
                  videoFileName={cLessonVideoFileName}
                  videoSourceType={cLessonVideoSource}
                  materialUrl={cLessonMaterialUrl}
                  materialFileName={cLessonMaterialFileName}
                  materialSummary={cLessonNotes}
                  onUploadingStateChange={setMediaUploadBusy}
                  onChange={(patch) => {
                    if (patch.videoUrl !== undefined) setCLessonVideo(patch.videoUrl);
                    if (patch.videoFileName !== undefined) setCLessonVideoFileName(patch.videoFileName);
                    if (patch.videoSourceType !== undefined) setCLessonVideoSource(patch.videoSourceType);
                    if (patch.materialUrl !== undefined) setCLessonMaterialUrl(patch.materialUrl);
                    if (patch.materialFileName !== undefined) setCLessonMaterialFileName(patch.materialFileName);
                    if (patch.materialSummary !== undefined) setCLessonNotes(patch.materialSummary);
                    if (patch.durationMinutes !== undefined) setCLessonMins(String(patch.durationMinutes));
                  }}
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowNewCourse(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={mediaUploadBusy}
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {mediaUploadBusy ? 'A enviar ficheiros...' : 'Submeter Curso para Aprovação'}
                </button>
              </div>
            </form>
          )}

          {/* Edit Course Modal Inline */}
          {editingCourse && (
            <div className="bg-white border border-[#0F766E] rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Editar Curso: {editingCourse.title}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Título</label>
                  <input
                    type="text"
                    value={editingCourse.title}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, title: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Preço (Kz)</label>
                  <input
                    type="number"
                    value={editingCourse.priceKz}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, priceKz: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={editingCourse.description}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, description: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await updateCourse(editingCourse.id, {
                      title: editingCourse.title,
                      priceKz: editingCourse.priceKz,
                      description: editingCourse.description,
                    });
                    showNotice(res.message);
                    setEditingCourse(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
                >
                  Guardar Alterações
                </button>
              </div>
            </div>
          )}

          {/* Manage Modules & Lessons Panel */}
          {managingCourse && (
            <div className="bg-white border border-slate-300 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs text-[#0F766E] font-medium">Gestão de Aulas e Vídeos</p>
                  <h3 className="text-base font-bold text-slate-900">{managingCourse.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setManagingCourseId(null)}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-100 rounded-lg cursor-pointer"
                >
                  Concluir Gestão
                </button>
              </div>

              {/* Add Module */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newModTitle}
                  onChange={(e) => setNewModTitle(e.target.value)}
                  placeholder="Nome do novo módulo..."
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newModTitle.trim()) return;
                    const res = await addModuleToCourse(managingCourse.id, newModTitle);
                    setNewModTitle('');
                    showNotice(res.message);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Adicionar Módulo
                </button>
              </div>

              {/* Existing Modules & Lessons */}
              <div className="space-y-4">
                {managingCourse.modules.map((mod) => (
                  <div key={mod.id} className="border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-slate-900">{mod.title}</h4>
                      <button
                        type="button"
                        onClick={() => setTargetModId(targetModId === mod.id ? '' : mod.id)}
                        className="text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                      >
                        + Adicionar Lição
                      </button>
                    </div>

                    {targetModId === mod.id && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                        <div className="flex items-center justify-between">
                          <h5 className="text-xs font-bold text-slate-900">
                            Nova Aula em {mod.title}
                          </h5>
                          <button
                            type="button"
                            onClick={() => setTargetModId('')}
                            className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Fechar
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Título da Aula
                            </label>
                            <input
                              type="text"
                              value={newLessonTitle}
                              onChange={(e) => setNewLessonTitle(e.target.value)}
                              placeholder="Ex: Aula 2 — Estrutura Prática"
                              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Duração (min)
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={newLessonMins}
                              onChange={(e) => setNewLessonMins(e.target.value)}
                              placeholder="Minutos"
                              className="w-full px-3 py-2 text-xs sm:text-sm font-mono bg-white border border-slate-300 rounded-lg"
                            />
                          </div>
                        </div>

                        <LessonMediaUploader
                          videoUrl={newLessonVideo}
                          videoFileName={newLessonVideoFileName}
                          videoSourceType={newLessonVideoSource}
                          materialUrl={newLessonMaterialUrl}
                          materialFileName={newLessonMaterialFileName}
                          materialSummary={newLessonSummary}
                          onUploadingStateChange={setMediaUploadBusy}
                          onChange={(patch) => {
                            if (patch.videoUrl !== undefined) setNewLessonVideo(patch.videoUrl);
                            if (patch.videoFileName !== undefined) setNewLessonVideoFileName(patch.videoFileName);
                            if (patch.videoSourceType !== undefined) setNewLessonVideoSource(patch.videoSourceType);
                            if (patch.materialUrl !== undefined) setNewLessonMaterialUrl(patch.materialUrl);
                            if (patch.materialFileName !== undefined) setNewLessonMaterialFileName(patch.materialFileName);
                            if (patch.materialSummary !== undefined) setNewLessonSummary(patch.materialSummary);
                            if (patch.durationMinutes !== undefined) setNewLessonMins(String(patch.durationMinutes));
                          }}
                        />

                        <button
                          type="button"
                          disabled={mediaUploadBusy}
                          onClick={async () => {
                            if (!newLessonTitle.trim()) {
                              showNotice('Indique o título da aula antes de guardar.');
                              return;
                            }
                            const res = await addLessonToModule(managingCourse.id, mod.id, {
                              title: newLessonTitle,
                              durationMinutes: Number(newLessonMins) || 15,
                              videoUrl: newLessonVideo || 'builtin://pending',
                              videoFileName: newLessonVideoFileName || undefined,
                              videoSourceType: newLessonVideo ? newLessonVideoSource : 'builtin',
                              materialSummary: newLessonSummary || 'Material de apoio da aula.',
                              materialUrl: newLessonMaterialUrl || undefined,
                              materialFileName: newLessonMaterialFileName || undefined,
                            });
                            setNewLessonTitle('');
                            setNewLessonMins('15');
                            setNewLessonVideo('');
                            setNewLessonVideoFileName('');
                            setNewLessonVideoSource('builtin');
                            setNewLessonSummary('');
                            setNewLessonMaterialUrl('');
                            setNewLessonMaterialFileName('');
                            setTargetModId('');
                            showNotice(res.message);
                          }}
                          className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                        >
                          {mediaUploadBusy ? 'A enviar ficheiros...' : 'Guardar Aula no Módulo'}
                        </button>
                      </div>
                    )}

                    <div className="divide-y divide-slate-100">
                      {mod.lessons.map((l) => {
                        const isEditingThisLesson =
                          editingLesson?.moduleId === mod.id && editingLesson.lesson.id === l.id;
                        const hasRealVideo = Boolean(
                          l.videoUrl && !l.videoUrl.startsWith('builtin://')
                        );
                        return (
                          <div key={l.id} className="py-2.5 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                              <div className="space-y-0.5">
                                <p className="text-slate-900 font-semibold">{l.title}</p>
                                <p className="text-slate-500">
                                  {hasRealVideo
                                    ? `Vídeo na plataforma: ${l.videoFileName || 'Aula em vídeo carregada'}`
                                    : l.videoUrl === 'builtin://pending'
                                    ? 'Sem vídeo carregado ainda — clique em "Colocar / Editar Vídeo"'
                                    : 'Aula interativa interna'}
                                  {l.materialFileName ? ` · Material: ${l.materialFileName}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <span className="text-slate-500 font-mono tabular-nums">
                                  {l.durationMinutes} min
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingLesson(
                                      isEditingThisLesson
                                        ? null
                                        : { moduleId: mod.id, lesson: { ...l } }
                                    )
                                  }
                                  className="px-2.5 py-1 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 rounded-md cursor-pointer"
                                >
                                  {isEditingThisLesson ? 'Fechar Edição' : 'Colocar / Editar Vídeo'}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await deleteLessonFromModule(
                                      managingCourse.id,
                                      mod.id,
                                      l.id
                                    );
                                    if (isEditingThisLesson) setEditingLesson(null);
                                    showNotice(res.message);
                                  }}
                                  className="text-red-600 hover:underline cursor-pointer"
                                >
                                  Remover
                                </button>
                              </div>
                            </div>

                            {isEditingThisLesson && editingLesson && (
                              <div className="bg-slate-50 border border-[#0F766E]/40 rounded-xl p-4 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <div className="sm:col-span-2">
                                    <label className="block text-xs font-medium text-slate-700 mb-1">
                                      Título da Aula
                                    </label>
                                    <input
                                      type="text"
                                      value={editingLesson.lesson.title}
                                      onChange={(e) =>
                                        setEditingLesson({
                                          ...editingLesson,
                                          lesson: {
                                            ...editingLesson.lesson,
                                            title: e.target.value,
                                          },
                                        })
                                      }
                                      className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">
                                      Duração (min)
                                    </label>
                                    <input
                                      type="number"
                                      min={1}
                                      value={editingLesson.lesson.durationMinutes}
                                      onChange={(e) =>
                                        setEditingLesson({
                                          ...editingLesson,
                                          lesson: {
                                            ...editingLesson.lesson,
                                            durationMinutes: Number(e.target.value) || 1,
                                          },
                                        })
                                      }
                                      className="w-full px-3 py-2 text-xs sm:text-sm font-mono bg-white border border-slate-300 rounded-lg"
                                    />
                                  </div>
                                </div>

                                <LessonMediaUploader
                                  videoUrl={editingLesson.lesson.videoUrl}
                                  videoFileName={editingLesson.lesson.videoFileName}
                                  videoSourceType={editingLesson.lesson.videoSourceType}
                                  materialUrl={editingLesson.lesson.materialUrl}
                                  materialFileName={editingLesson.lesson.materialFileName}
                                  materialSummary={editingLesson.lesson.materialSummary}
                                  onUploadingStateChange={setMediaUploadBusy}
                                  onChange={(patch) =>
                                    setEditingLesson((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            lesson: {
                                              ...prev.lesson,
                                              ...patch,
                                            },
                                          }
                                        : null
                                    )
                                  }
                                />

                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingLesson(null)}
                                    className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    disabled={mediaUploadBusy}
                                    onClick={async () => {
                                      const res = await updateLessonInModule(
                                        managingCourse.id,
                                        mod.id,
                                        editingLesson.lesson.id,
                                        {
                                          title: editingLesson.lesson.title,
                                          durationMinutes: editingLesson.lesson.durationMinutes,
                                          videoUrl: editingLesson.lesson.videoUrl || 'builtin://pending',
                                          videoFileName: editingLesson.lesson.videoFileName,
                                          videoSourceType: editingLesson.lesson.videoSourceType,
                                          materialSummary: editingLesson.lesson.materialSummary,
                                          materialUrl: editingLesson.lesson.materialUrl,
                                          materialFileName: editingLesson.lesson.materialFileName,
                                          materialDownloadLabel:
                                            editingLesson.lesson.materialDownloadLabel,
                                        }
                                      );
                                      if (res.ok) setEditingLesson(null);
                                      showNotice(res.message);
                                    }}
                                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                                  >
                                    {mediaUploadBusy
                                      ? 'A enviar ficheiros...'
                                      : 'Guardar Vídeo e Material da Aula'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Course List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {myCourses.map((course) => (
              <div
                key={course.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500">
                      {course.category} ·{' '}
                      <span className="font-semibold text-slate-700">
                        {course.status === 'published'
                          ? 'Publicado'
                          : course.status === 'pending_approval'
                          ? 'Aguarda Aprovação'
                          : course.status === 'archived'
                          ? 'Arquivado'
                          : 'Rejeitado'}
                      </span>
                    </p>
                    <h3 className="text-lg font-semibold text-slate-900">{course.title}</h3>
                    <p className="text-sm font-bold text-[#0F766E] tabular-nums">
                      {formatKz(course.priceKz)}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {getCourseTotalLessons(course.modules)} aulas
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpenCourse(course.id)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Ver Página
                  </button>
                  <button
                    type="button"
                    onClick={() => setManagingCourseId(course.id)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                  >
                    Gerir Módulos/Vídeos
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCourse(course)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Editar
                  </button>
                  {course.status === 'published' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await setCourseStatus(course.id, 'archived');
                        showNotice(res.message);
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg cursor-pointer"
                    >
                      Arquivar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await setCourseStatus(course.id, 'pending_approval');
                        showNotice(res.message);
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                    >
                      Publicar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BOOKS TAB */}
      {tab === 'books' && (
        <div className="space-y-6">
          {showNewBook && (
            <form
              onSubmit={handleCreateBook}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-base font-bold text-slate-900">Publicar Livro para Venda</h2>
                <button
                  type="button"
                  onClick={() => setShowNewBook(false)}
                  className="text-xs text-slate-500 cursor-pointer"
                >
                  Fechar
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Título do Livro
                  </label>
                  <input
                    type="text"
                    required
                    value={bTitle}
                    onChange={(e) => setBTitle(e.target.value)}
                    placeholder="Ex: Guia Prático de Direito Comercial Angolano"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Autor</label>
                  <input
                    type="text"
                    required
                    value={bAuthor}
                    onChange={(e) => setBAuthor(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Categoria</label>
                  <select
                    value={bCategory}
                    onChange={(e) => setBCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    {BOOK_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Preço (Kz)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={bPrice}
                    onChange={(e) => setBPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Formato</label>
                  <select
                    value={bFormat}
                    onChange={(e) => setBFormat(e.target.value as Book['format'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="Digital (PDF/EPUB)">Digital (PDF/EPUB)</option>
                    <option value="Físico (Entrega)">Físico (Entrega)</option>
                    <option value="Digital + Físico">Digital + Físico</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Stock</label>
                  <input
                    type="number"
                    min={1}
                    value={bStock}
                    onChange={(e) => setBStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Fotografia do Livro
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={bImage}
                      onChange={(e) => setBImage(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    >
                      <option value={GENERATED_IMAGES.bookGreen}>Capa Verde Editorial</option>
                      <option value={GENERATED_IMAGES.bookCharcoal}>Capa Carvão Executivo</option>
                    </select>
                    <label className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                      Carregar Foto
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageFileUpload(e.target.files?.[0], setBImage)}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Descrição</label>
                  <input
                    type="text"
                    required
                    value={bDesc}
                    onChange={(e) => setBDesc(e.target.value)}
                    placeholder="Resumo da obra..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewBook(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
                >
                  Publicar Livro
                </button>
              </div>
            </form>
          )}

          {myBooks.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-slate-900">Ainda não publicou nenhum livro</p>
              <button
                type="button"
                onClick={() => setShowNewBook(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
              >
                Publicar Primeiro Livro
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myBooks.map((bk) => (
                <div
                  key={bk.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-slate-500">
                      {bk.category} · {bk.format} ·{' '}
                      <span
                        className={`font-semibold ${
                          bk.status === 'published'
                            ? 'text-[#0F766E]'
                            : bk.status === 'pending_approval'
                            ? 'text-amber-700'
                            : bk.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {bk.status === 'published'
                          ? 'Publicado'
                          : bk.status === 'pending_approval'
                          ? 'Aguarda Aprovação Admin'
                          : bk.status === 'rejected'
                          ? 'Rejeitado'
                          : 'Arquivado'}
                      </span>
                    </p>
                    <h3 className="text-base font-semibold text-slate-900 truncate">{bk.title}</h3>
                    <p className="text-sm font-bold text-[#0F766E] tabular-nums">
                      {formatKz(bk.priceKz)} · Stock: {bk.stock}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {bk.status === 'published' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await setBookStatus(bk.id, 'archived');
                          showNotice(res.message);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                      >
                        Arquivar
                      </button>
                    ) : bk.status === 'pending_approval' ? (
                      <span className="px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
                        Em Análise Admin
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          const nextStatus =
                            currentUser.role === 'main_admin' ? 'published' : 'pending_approval';
                          const res = await setBookStatus(bk.id, nextStatus);
                          showNotice(
                            res.ok && nextStatus === 'pending_approval'
                              ? 'Livro submetido para aprovação do Administrador Principal.'
                              : res.message
                          );
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 rounded-lg cursor-pointer"
                      >
                        {currentUser.role === 'main_admin'
                          ? 'Publicar'
                          : 'Submeter p/ Aprovação'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await deleteBook(bk.id);
                        showNotice(res.message);
                      }}
                      aria-label="Remover livro"
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STUDENTS TAB */}
      {tab === 'students' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Aluno</th>
                  <th className="py-3 px-4">Curso</th>
                  <th className="py-3 px-4">Data de Inscrição</th>
                  <th className="py-3 px-4 text-right">Progresso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {enrolledRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-500">
                      Ainda não existem alunos inscritos nos seus cursos.
                    </td>
                  </tr>
                ) : (
                  enrolledRows.map((enr) => {
                    const student = state.users.find((u) => u.id === enr.studentId);
                    const course = myCourses.find((c) => c.id === enr.courseId);
                    if (!student || !course) return null;
                    const total = getCourseTotalLessons(course.modules);
                    const pct = total > 0 ? Math.round((enr.completedLessonIds.length / total) * 100) : 0;
                    return (
                      <tr key={enr.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {student.name}
                          <span className="block text-xs text-slate-500">{student.email || student.phone}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{course.title}</td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                          {formatDatePt(enr.enrolledAt)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#0F766E] tabular-nums">
                          {pct}% ({enr.completedLessonIds.length}/{total})
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FINANCE TAB */}
      {tab === 'finance' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                Registo de Vendas e Comissões (80% Criador / 20% KLASSORA)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Item Vendido</th>
                    <th className="py-3 px-4">Comprador</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4 text-right">Bruto</th>
                    <th className="py-3 px-4 text-right">Comissão (20%)</th>
                    <th className="py-3 px-4 text-right">Líquido (80%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {myOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Ainda sem vendas registadas.
                      </td>
                    </tr>
                  ) : (
                    myOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-medium text-slate-900">{o.itemTitle}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{o.buyerName}</td>
                        <td className="py-3 px-4 text-xs">
                          {o.status === 'confirmed' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-[#0F766E] border border-emerald-200">
                              Aprovado
                            </span>
                          ) : o.status === 'rejected' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                              Rejeitado
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              Aguarda Admin
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                          {formatDatePt(o.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatKz(o.grossAmountKz)}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-500 tabular-nums">
                          -{formatKz(o.platformCommissionKz)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#0F766E] tabular-nums">
                          {formatKz(o.sellerNetKz)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">
                Pagamentos Confirmados pela Administração
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Referência</th>
                    <th className="py-3 px-4">Método</th>
                    <th className="py-3 px-4">Confirmado por</th>
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4 text-right">Valor Pago</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {myPayouts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Ainda sem liquidações registadas.
                      </td>
                    </tr>
                  ) : (
                    myPayouts.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">{p.reference}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">{p.method}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{p.confirmedByName}</td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                          {formatDatePt(p.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#0F766E] tabular-nums">
                          {formatKz(p.amountKz)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DISCIPLINE TAB */}
      {tab === 'discipline' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Histórico Disciplinar e Advertências
            </h2>
            <p className="text-xs text-slate-600">
              1.ª infração: advertência formal com confirmação digital obrigatória. 2.ª infração:
              penalização financeira aplicada sobre os valores a receber.
            </p>
          </div>

          {myWarnings.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Excelente conduta! Não possui nenhuma advertência ou infração registada.
            </div>
          ) : (
            <div className="space-y-3">
              {myWarnings.map((w) => (
                <div
                  key={w.id}
                  className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">
                        {w.infractionLevel === 1
                          ? '1.ª Infração — Advertência Formal'
                          : '2.ª Infração — Penalização Financeira'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDatePt(w.createdAt)}</span>
                    </div>
                    <p className="text-sm text-slate-800">{w.reason}</p>
                    {w.penaltyAmountKz > 0 && (
                      <p className="text-xs font-semibold text-red-700 tabular-nums">
                        Penalização deduzida: -{formatKz(w.penaltyAmountKz)}
                      </p>
                    )}
                    <p className="text-xs text-slate-500">Emitida por: {w.issuedByName}</p>
                  </div>

                  {w.acknowledgedByInstructor ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirmada em {formatDatePt(w.acknowledgedAt || '')}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await acknowledgeWarning(w.id);
                        showNotice(res.message);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Confirmar Receção Digital
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'certificates' && (
        <div className="space-y-4">
          {myCertificates.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900">
                Ainda não possui certificados recebidos
              </p>
              <p className="text-sm text-slate-600">
                Os certificados emitidos para a sua conta aparecerão aqui para visualização e impressão.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {myCertificates.map((cert) => (
                <div
                  key={cert.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-[#0F766E] tabular-nums">
                      {cert.verificationCode}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900">{cert.courseTitle}</h3>
                    <p className="text-xs text-slate-500">
                      Emissor: {cert.instructorName} · Emitido em {formatDatePt(cert.issuedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCert(cert)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    <span>Abrir e Imprimir Certificado</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'marketplace' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                Produtos de Outros Formadores e Vendedores
              </h2>
              <p className="text-xs text-slate-600">
                Como formador também pode atuar como aluno: veja cursos e livros de outros criadores e compre usando o saldo da carteira ou transferência.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onBrowseCourses && (
                <button
                  type="button"
                  onClick={onBrowseCourses}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Catálogo Completo de Cursos
                </button>
              )}
              {onBrowseBooks && (
                <button
                  type="button"
                  onClick={onBrowseBooks}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Livraria Completa
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  { id: 'all', label: `Todos (${otherCourses.length + otherBooks.length})` },
                  { id: 'courses', label: `Cursos (${otherCourses.length})` },
                  { id: 'books', label: `Livros (${otherBooks.length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMarketplaceFilter(f.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    marketplaceFilter === f.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={marketplaceSearch}
                onChange={(e) => setMarketplaceSearch(e.target.value)}
                placeholder="Procurar produto ou formador..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>
          </div>

          {(() => {
            const q = marketplaceSearch.trim().toLowerCase();
            const filteredCourses =
              marketplaceFilter === 'books'
                ? []
                : otherCourses.filter(
                    (c) =>
                      !q ||
                      c.title.toLowerCase().includes(q) ||
                      c.category.toLowerCase().includes(q) ||
                      c.instructorName.toLowerCase().includes(q)
                  );
            const filteredBooks =
              marketplaceFilter === 'courses'
                ? []
                : otherBooks.filter(
                    (b) =>
                      !q ||
                      b.title.toLowerCase().includes(q) ||
                      b.author.toLowerCase().includes(q) ||
                      b.sellerName.toLowerCase().includes(q)
                  );

            if (filteredCourses.length === 0 && filteredBooks.length === 0) {
              return (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
                  <p className="text-base font-semibold text-slate-900">
                    Nenhum produto de outro criador encontrado
                  </p>
                  <p className="text-xs text-slate-600">
                    Assim que outros formadores ou vendedores publicarem cursos e livros, aparecerão aqui para visualização e compra.
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-8">
                {filteredCourses.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      Cursos de Outros Formadores ({filteredCourses.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredCourses.map((course) => {
                        const enrolled = isEnrolled(course.id);
                        const pending = !enrolled && hasPendingOrder('course', course.id);
                        return (
                          <article
                            key={course.id}
                            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                          >
                            <div>
                              <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                                <SmartImage
                                  src={course.imageUrl}
                                  alt={course.title}
                                  title={course.title}
                                  kind="course"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="p-4 space-y-2">
                                <p className="text-xs text-slate-500">
                                  {course.category} · {getCourseTotalLessons(course.modules)} aulas ·{' '}
                                  {getCourseTotalMinutes(course.modules)} min
                                </p>
                                <h4 className="text-base font-semibold text-slate-900 line-clamp-2">
                                  {course.title}
                                </h4>
                                <p className="text-xs text-slate-600">
                                  Formador: <strong>{course.instructorName}</strong>
                                </p>
                                <p className="text-xs text-slate-500 line-clamp-2">
                                  {course.description}
                                </p>
                              </div>
                            </div>

                            <div className="p-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                              <span className="text-base font-bold text-[#0F766E] tabular-nums">
                                {enrolled
                                  ? 'Inscrito'
                                  : pending
                                  ? 'Aguarda Admin'
                                  : formatKz(course.priceKz)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onOpenCourse(course.id)}
                                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                              >
                                {enrolled ? 'Abrir Aulas' : pending ? 'Ver Estado' : 'Ver e Comprar'}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredBooks.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      Livros de Outros Autores e Vendedores ({filteredBooks.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredBooks.map((book) => {
                        const owned = hasPurchasedBook(book.id);
                        const pendingBook = !owned && hasPendingOrder('book', book.id);
                        return (
                          <article
                            key={book.id}
                            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-4"
                          >
                            <div className="flex gap-3.5">
                              <div className="w-20 aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 shrink-0">
                                <SmartImage
                                  src={book.imageUrl}
                                  alt={book.title}
                                  title={book.title}
                                  kind="book"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 space-y-1">
                                <p className="text-[11px] text-slate-500 truncate">
                                  {book.category} · {book.format}
                                </p>
                                <h4 className="text-sm font-semibold text-slate-900 line-clamp-2">
                                  {book.title}
                                </h4>
                                <p className="text-xs text-slate-600 truncate">
                                  Autor: {book.author}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  Vendedor: {book.sellerName}
                                </p>
                              </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                              <div>
                                <span className="text-base font-bold text-[#0F766E] tabular-nums">
                                  {formatKz(book.priceKz)}
                                </span>
                                {owned && (
                                  <span className="block text-[11px] font-semibold text-emerald-700">
                                    Já adquirido
                                  </span>
                                )}
                                {pendingBook && (
                                  <span className="block text-[11px] font-semibold text-amber-700">
                                    Aguarda Aprovação Admin
                                  </span>
                                )}
                              </div>
                              {pendingBook ? (
                                <span className="px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
                                  Em Análise
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setCheckoutBook(book)}
                                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                                >
                                  {owned ? 'Comprar Outro' : 'Comprar Livro'}
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {tab === 'wallet' && (
        <WalletPhase2Card
          availableBalanceKz={financials.availableBalanceKz}
          initialSection={walletSection}
        />
      )}

      {tab === 'extra_yields' && <ExtraYieldsPanel />}

      {tab === 'invite' && <InviteFriendCard />}

      {checkoutBook && (
        <CheckoutModal
          itemTitle={checkoutBook.title}
          itemType="book"
          sellerName={checkoutBook.sellerName}
          priceKz={checkoutBook.priceKz}
          onConfirm={async (method, ref, proof) => {
            const res = await purchaseBook(checkoutBook.id, method, ref, proof);
            if (res.ok) {
              showNotice(res.message);
            }
            return res;
          }}
          onClose={() => setCheckoutBook(null)}
        />
      )}

      {selectedCert && (
        <CertificateModal certificate={selectedCert} onClose={() => setSelectedCert(null)} />
      )}
    </div>
  );
};
