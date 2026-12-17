import React from 'react';
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { GENERATED_IMAGES } from '../data/seedData';
import { formatKz, getCourseTotalLessons } from '../utils/format';
import { SmartImage } from './SmartImage';
import { OfficialContactsSection } from './OfficialContactsSection';
import { AppRoute } from './Navbar';

interface LandingPageProps {
  onNavigate: (
    route: AppRoute,
    options?: {
      courseId?: string;
      authTab?: 'login' | 'register';
      authRole?: 'student' | 'instructor' | 'seller';
    }
  ) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { state, currentUser } = usePlatform();

  const publishedCourses = state.courses.filter((c) => c.status === 'published').slice(0, 3);
  const publishedBooks = state.books.filter((b) => b.status === 'published').slice(0, 2);

  const totalPublishedCourses = state.courses.filter((c) => c.status === 'published').length;
  const totalPublishedBooks = state.books.filter((b) => b.status === 'published').length;
  const totalCertificates = state.certificates.length;

  return (
    <div className="space-y-4">
      {/* Hero Section — 2-column stretch split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#0F766E]">
                  KLASSORA · ILASORA — Formação Online e Comércio Digital
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#0F172A] leading-tight text-balance">
                  Aprenda competências práticas, ensine e venda livros em Kwanza.
                </h1>
                <p className="text-base text-slate-600 max-w-xl leading-relaxed">
                  Uma plataforma angolana pensada para ligar alunos, formadores, vendedores de
                  livros e administração num só espaço simples, funcional em telemóvel e computador.
                </p>
              </div>

              {/* Clear buttons for Aluno, Formador and Entrar */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    currentUser
                      ? onNavigate('courses')
                      : onNavigate('auth', { authTab: 'register', authRole: 'student' })
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>{currentUser ? 'Explorar Cursos' : 'Sou Aluno'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    currentUser
                      ? onNavigate('dashboard')
                      : onNavigate('auth', { authTab: 'register', authRole: 'instructor' })
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{currentUser ? 'Ir para o Painel' : 'Sou Formador'}</span>
                </button>

                {!currentUser && (
                  <button
                    type="button"
                    onClick={() => onNavigate('auth', { authTab: 'login' })}
                    className="inline-flex items-center gap-1.5 px-4 py-3 min-h-[44px] text-sm font-semibold text-[#0F766E] hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Entrar</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-2">
                <span>80% para o formador / vendedor</span>
                <span aria-hidden="true">·</span>
                <span>20% comissão da plataforma</span>
                <span aria-hidden="true">·</span>
                <span>Certificados digitais verificáveis</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[400px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <SmartImage
                  src={GENERATED_IMAGES.hero}
                  alt="Ambiente moderno de estudo e criação digital na plataforma KLASSORA"
                  kind="hero"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-column summary strip below hero split */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-10 pt-8 border-t border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Cursos Publicados</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {totalPublishedCourses}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Livros em Catálogo</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {totalPublishedBooks}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Repartição ao Criador</p>
              <p className="text-2xl font-bold text-[#0F766E] tabular-nums mt-1">80% Líquido</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Certificados Emitidos</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {totalCertificates}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Courses Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#0F766E]">Formação Online em Vídeo</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Cursos em Destaque
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Ver todos os cursos</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {publishedCourses.map((course) => (
            <article
              key={course.id}
              onClick={() => onNavigate('course_detail', { courseId: course.id })}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-[#0F766E] hover:-translate-y-0.5 transition-all cursor-pointer group"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <SmartImage
                  src={course.imageUrl}
                  alt={course.title}
                  title={course.title}
                  kind="course"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{course.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {getCourseTotalLessons(course.modules)} lições
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 leading-snug group-hover:text-[#0F766E] transition-colors">
                    {course.title}
                  </h3>
                  <p className="text-sm text-slate-600 line-clamp-2">{course.description}</p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500 truncate">{course.instructorName}</span>
                  <span className="text-base font-bold text-[#0F766E] tabular-nums whitespace-nowrap shrink-0">
                    {formatKz(course.priceKz)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Featured Books Marketplace Section */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#0F766E]">Livraria Digital e Física</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Livros Publicados na KLASSORA
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('books')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Abrir livraria completa</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {publishedBooks.map((book) => (
              <article
                key={book.id}
                onClick={() => onNavigate('books')}
                className="bg-[#F8F9FA] border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-5 hover:border-[#0F766E] transition-colors cursor-pointer"
              >
                <div className="w-full sm:w-36 aspect-[3/4] rounded-lg overflow-hidden bg-slate-200 shrink-0">
                  <SmartImage
                    src={book.imageUrl}
                    alt={book.title}
                    title={book.title}
                    kind="book"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{book.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{book.format}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">{book.title}</h3>
                    <p className="text-xs text-slate-600">
                      Autor: {book.author} · Vendedor: {book.sellerName}
                    </p>
                    <p className="text-sm text-slate-600 line-clamp-2 pt-1">{book.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                    <span className="text-base font-bold text-[#0F766E] tabular-nums">
                      {formatKz(book.priceKz)}
                    </span>
                    <span className="text-xs font-semibold text-slate-800">Ver livro</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Transparent Governance & Phase 1 / Phase 2 Roadmap */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F766E]">
              <ShieldCheck className="w-4 h-4" />
              <span>Regras Claras e Disciplina</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900">Proteção para Alunos e Formadores</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Todos os utilizadores aceitam os termos antes do registo. Formadores seguem um código
              de conduta com advertência formal na 1.ª infração e penalização financeira na 2.ª.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0F766E]">Comissão Justa 80% / 20%</p>
            <h3 className="text-lg font-bold text-slate-900">Rendimentos Transparentes</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Por cada curso ou livro vendido na KLASSORA, 80% do valor pertence ao formador ou
              vendedor e 20% remunera a manutenção e crescimento da plataforma.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0F766E]">Crescimento por Etapas</p>
            <h3 className="text-lg font-bold text-slate-900">Fase 1 Ativa · Fase 2 Preparada</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Hoje a plataforma opera com registo simples de pagamentos e confirmação
              administrativa. A estrutura de carteira digital, Multicaixa Express e levantamentos
              com 2.ª palavra-passe já está preparada.
            </p>
          </div>
        </div>
      </section>

      {/* Official Contact Channels */}
      <OfficialContactsSection
        onRequireAuth={() => onNavigate('auth', { authTab: 'login' })}
      />
    </div>
  );
};
