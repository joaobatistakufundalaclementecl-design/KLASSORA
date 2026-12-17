import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { COURSE_CATEGORIES } from '../data/seedData';
import { formatKz, getCourseTotalLessons, getCourseTotalMinutes } from '../utils/format';
import { SmartImage } from './SmartImage';

interface CourseCatalogProps {
  onSelectCourse: (courseId: string) => void;
}

export const CourseCatalog: React.FC<CourseCatalogProps> = ({ onSelectCourse }) => {
  const { state, isEnrolled } = usePlatform();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  const publishedCourses = state.courses.filter((c) => c.status === 'published');
  const categories = ['Todos', ...COURSE_CATEGORIES];

  const filtered = publishedCourses.filter((c) => {
    const matchesCat = selectedCategory === 'Todos' || c.category === selectedCategory;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.instructorName.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#0F766E]">Catálogo de Formação Online</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Cursos Disponíveis</h1>
          <p className="text-sm text-slate-600">
            Pesquise por categoria, consulte os módulos de aulas e inscreva-se com acesso imediato.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Procurar curso ou formador..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
          />
        </div>
      </div>

      {/* Interactive category filter bar */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-lg overflow-x-auto">
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-900">
            Nenhum curso encontrado com esses filtros
          </p>
          <p className="text-sm text-slate-600">
            Tente outro termo de pesquisa ou selecione a categoria "Todos".
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCategory('Todos');
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
          >
            Limpar Filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((course) => {
            const enrolled = isEnrolled(course.id);
            const totalLessons = getCourseTotalLessons(course.modules);
            const totalMins = getCourseTotalMinutes(course.modules);

            return (
              <article
                key={course.id}
                onClick={() => onSelectCourse(course.id)}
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
                      <span className="tabular-nums">{totalLessons} lições</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{totalMins} min</span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 leading-snug group-hover:text-[#0F766E]">
                      {course.title}
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-2">{course.description}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                    <span className="text-xs text-slate-500 truncate">{course.instructorName}</span>
                    {enrolled ? (
                      <span className="text-xs font-semibold text-[#0F766E] whitespace-nowrap shrink-0">
                        Inscrito · Ver aulas
                      </span>
                    ) : (
                      <span className="text-base font-bold text-[#0F766E] tabular-nums whitespace-nowrap shrink-0">
                        {formatKz(course.priceKz)}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
