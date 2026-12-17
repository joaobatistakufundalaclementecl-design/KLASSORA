import { UserRole } from '../types';

export function formatKz(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('pt-AO')} Kz`;
}

export function formatDatePt(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('pt-AO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateTimePt(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('pt-AO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function generateVerificationCode(): string {
  const part1 = Math.floor(1000 + Math.random() * 9000);
  const part2 = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `KLS-2026-${part1}-${part2}`;
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'student':
      return 'Aluno';
    case 'instructor':
      return 'Formador';
    case 'seller':
      return 'Vendedor de Livros';
    case 'aux_admin':
      return 'Administrador Auxiliar';
    case 'main_admin':
      return 'Administrador Principal';
  }
}

export function getCourseTotalMinutes(modules: { lessons: { durationMinutes: number }[] }[]): number {
  return modules.reduce(
    (acc, mod) => acc + mod.lessons.reduce((lAcc, l) => lAcc + (l.durationMinutes || 0), 0),
    0
  );
}

export function getCourseTotalLessons(modules: { lessons: unknown[] }[]): number {
  return modules.reduce((acc, mod) => acc + mod.lessons.length, 0);
}
