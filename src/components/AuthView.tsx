import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  LogOut,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  OFFICIAL_PLATFORM_PHONE,
  OFFICIAL_PLATFORM_PHONE_RAW,
  PLATFORM_TERMS_SUMMARY,
} from '../data/seedData';

interface AuthViewProps {
  initialTab?: 'login' | 'register';
  initialRole?: 'student' | 'instructor' | 'seller';
  onSuccess: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialTab = 'login',
  initialRole = 'student',
  onSuccess,
}) => {
  const {
    firebaseUser,
    currentUser,
    needsOnboarding,
    needsPasswordUnlock,
    suspendedNotice,
    isMainAdminBootstrapped,
    signInWithGoogle,
    completeRegistration,
    unlockSessionWithPassword,
    logout,
  } = usePlatform();

  // Google onboarding fields
  const [regName, setRegName] = useState(firebaseUser?.displayName || '');
  const [regPhone, setRegPhone] = useState(firebaseUser?.phoneNumber || '+244 ');
  const [regRole, setRegRole] = useState<'student' | 'instructor' | 'seller'>(initialRole);
  const [regBio, setRegBio] = useState('');
  const [regSecondPassword, setRegSecondPassword] = useState('');
  const [termsChoice, setTermsChoice] = useState<'none' | 'agree' | 'disagree'>('none');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockWarning, setUnlockWarning] = useState<string | null>(null);

  useEffect(() => {
    setRegRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (firebaseUser?.phoneNumber) {
      setRegPhone(firebaseUser.phoneNumber);
    }
    if (firebaseUser?.displayName && !regName) {
      setRegName(firebaseUser.displayName);
    }
  }, [firebaseUser, regName]);

  const handleGoogleLogin = async () => {
    setError(null);
    setBusy(true);
    const res = await signInWithGoogle();
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (termsChoice !== 'agree') {
      setError(
        'Para concluir o registo na KLASSORA, é obrigatório ler e selecionar "Concordo com os termos".'
      );
      return;
    }
    setBusy(true);
    const res = await completeRegistration({
      name: regName || firebaseUser?.displayName || 'Utilizador KLASSORA',
      phone: firebaseUser?.phoneNumber || regPhone,
      email: firebaseUser?.email || '',
      role: isMainAdminBootstrapped ? 'main_admin' : regRole,
      termsAccepted: true,
      bio: regBio,
      secondPassword: regSecondPassword.trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onSuccess();
  };

  const handleUnlockSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockWarning(null);
    setBusy(true);
    const res = await unlockSessionWithPassword(unlockPin);
    setBusy(false);
    if (!res.ok) {
      setUnlockPin('');
      setUnlockWarning(res.message);
      return;
    }
    setUnlockPin('');
    onSuccess();
  };

  if (suspendedNotice) {
    const isFraudSuspension = suspendedNotice.toLowerCase().includes('tentativa de golpe');
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-red-200 rounded-xl p-8 space-y-5 text-center">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            {isFraudSuspension ? (
              <ShieldAlert className="w-6 h-6" />
            ) : (
              <AlertCircle className="w-6 h-6" />
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {isFraudSuspension
              ? 'Conta Suspensa · Tentativa de Golpe Detetada'
              : 'Conta Suspensa'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">{suspendedNotice}</p>
          {isFraudSuspension && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-left space-y-2 text-xs text-amber-950">
              <p className="font-bold text-slate-900">
                Como comprovar que é o titular da conta:
              </p>
              <p>
                Contacte o Administrador Principal da KLASSORA através do WhatsApp oficial{' '}
                <strong className="font-mono">{OFFICIAL_PLATFORM_PHONE}</strong> informando o seu
                nome completo, telefone/e-mail registado e dados de confirmação para que a conta
                seja liberada novamente.
              </p>
              <a
                href={`https://wa.me/${OFFICIAL_PLATFORM_PHONE_RAW}?text=${encodeURIComponent(
                  'Olá Administração KLASSORA, a minha conta foi suspensa após 2 erros na palavra-passe e gostaria de comprovar a titularidade para reativação.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Comprovar Titularidade via WhatsApp</span>
              </a>
            </div>
          )}
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sair desta conta</span>
          </button>
        </div>
      </div>
    );
  }

  if (needsPasswordUnlock && currentUser) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5 shadow-xs">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#0F766E]">Proteção contra Tentativa de Golpe</p>
              <h1 className="text-xl font-bold text-slate-900">Confirmar Palavra-Passe da Conta</h1>
              <p className="text-xs text-slate-500">
                Sessão de <strong>{currentUser.name}</strong> ({currentUser.email || currentUser.phone})
              </p>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
            >
              Sair
            </button>
          </div>

          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Introduza a sua palavra-passe pessoal de segurança para liberar o acesso.{' '}
              <strong>Atenção:</strong> se errar <strong>2 vezes consecutivas</strong>, a conta será
              suspensa automaticamente até o Administrador Principal comprovar a titularidade.
            </span>
          </div>

          {unlockWarning && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{unlockWarning}</span>
            </div>
          )}

          <form onSubmit={handleUnlockSession} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Palavra-Passe Pessoal de Segurança
              </label>
              <input
                type="password"
                autoFocus
                required
                value={unlockPin}
                onChange={(e) => setUnlockPin(e.target.value)}
                placeholder="Digite a sua palavra-passe de proteção"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{busy ? 'A verificar...' : 'Confirmar e Entrar na Conta'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!firebaseUser || !needsOnboarding ? (
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#0F766E]">Acesso Direto com Google · KLASSORA</p>
              <h1 className="text-2xl font-bold text-slate-900">
                {initialTab === 'register'
                  ? 'Criar Conta na KLASSORA'
                  : 'Entrar na sua Conta KLASSORA'}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Basta clicar no botão abaixo para entrar ou criar a sua conta diretamente com a sua
                conta Google — sem códigos de confirmação nem senhas extras.
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="w-full inline-flex items-center justify-center gap-3 py-4 px-5 min-h-[52px] text-sm sm:text-base font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{busy ? 'A autenticar com Google...' : 'Continuar com Google'}</span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="font-semibold text-slate-900">Já tem conta na KLASSORA?</p>
                <p>
                  Ao clicar em <strong>Continuar com Google</strong>, acede diretamente ao seu painel
                  de aluno, formador ou vendedor.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="font-semibold text-slate-900">Primeira vez aqui?</p>
                <p>
                  Após selecionar a sua conta Google, escolhe o seu perfil (Aluno, Formador ou
                  Vendedor) e começa logo a utilizar.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1 text-xs text-emerald-950">
              <p className="font-semibold">Acesso do Administrador Principal</p>
              <p>
                O Administrador Principal (
                <span className="font-mono">joaobatistakufundalaclementecl@gmail.com</span>) acede
                diretamente por este mesmo botão <strong>Continuar com Google</strong>.
              </p>
            </div>
          </div>
        ) : (
          /* Google First-Time Onboarding */
          <form onSubmit={handleCompleteOnboarding} className="space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#0F766E]">Passo Final do Registo Google</p>
                <h1 className="text-xl font-bold text-slate-900">
                  Complete o seu Perfil na KLASSORA
                </h1>
                <p className="text-xs text-slate-500">
                  Conta Google verificada:{' '}
                  <span className="font-mono">
                    {firebaseUser.email || firebaseUser.phoneNumber}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Trocar conta
              </button>
            </div>

            {isMainAdminBootstrapped ? (
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                Perfil identificado automaticamente como <strong>Administrador Principal</strong> da
                plataforma KLASSORA.
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">Tipo de conta</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'student', label: 'Aluno', desc: 'Aprender e obter certificados' },
                      { id: 'instructor', label: 'Formador', desc: 'Publicar cursos e ganhar 80%' },
                      { id: 'seller', label: 'Vendedor de Livros', desc: 'Vender livros na livraria' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRegRole(item.id)}
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        regRole === item.id
                          ? 'border-[#0F766E] bg-emerald-50/50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nome completo</label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Ex: Ana Paula Ferreira"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Telefone (Unitel / Africell)
                </label>
                <input
                  type="tel"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+244 923 000 000"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Apresentação / Especialidade (opcional)
              </label>
              <input
                type="text"
                value={regBio}
                onChange={(e) => setRegBio(e.target.value)}
                placeholder="Breve descrição da sua área de interesse ou ensino"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Palavra-Passe Pessoal de Segurança (opcional · mín. 4 caracteres)
              </label>
              <input
                type="password"
                minLength={4}
                maxLength={64}
                value={regSecondPassword}
                onChange={(e) => setRegSecondPassword(e.target.value)}
                placeholder="Ex.: PIN secreto para bloquear tentativas de golpe após 2 erros"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
              />
              <p className="text-xs text-slate-500 mt-1">
                Se definir esta palavra-passe, qualquer pessoa que errar 2 vezes consecutivas terá a conta suspensa automaticamente até validação pelo Administrador Principal.
              </p>
            </div>

            {/* Mandatory Terms & Discipline Gate */}
            <div className="border border-slate-200 rounded-xl bg-slate-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                <span>Regras de Utilização e Disciplina (KLASSORA / ILASORA)</span>
              </div>
              <div className="max-h-40 overflow-y-auto pr-2 space-y-2 text-xs text-slate-600 leading-relaxed">
                {PLATFORM_TERMS_SUMMARY.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setTermsChoice('agree')}
                  className={`flex-1 py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    termsChoice === 'agree'
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-[#0F766E]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Concordo com os termos</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTermsChoice('disagree')}
                  className={`flex-1 py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    termsChoice === 'disagree'
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-red-400'
                  }`}
                >
                  Não concordo
                </button>
              </div>

              {termsChoice === 'disagree' && (
                <p className="text-xs text-red-700 font-medium">
                  Registo bloqueado: quem não aceitar os termos e regras disciplinares da KLASSORA
                  não pode concluir o registo.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={termsChoice !== 'agree' || busy}
              className={`w-full inline-flex items-center justify-center gap-2 py-3 min-h-[44px] text-sm font-semibold rounded-lg transition-colors ${
                termsChoice === 'agree' && !busy
                  ? 'text-white bg-[#0F766E] hover:bg-[#0D625B] cursor-pointer'
                  : 'text-slate-400 bg-slate-200 cursor-not-allowed'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>{busy ? 'A guardar na nuvem...' : 'Concluir Registo'}</span>
            </button>
          </form>
        )}
      </div>

      {/* Platform Rules & Account Info */}
      <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          Como funcionam as contas na KLASSORA
        </h2>
        <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="font-semibold text-slate-900">Entrada Direta com Google</p>
            <p className="mt-0.5">
              Clique em Continuar com Google para entrar ou criar conta imediatamente com segurança
              e sem código de confirmação.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="font-semibold text-slate-900">Aluno</p>
            <p className="mt-0.5">
              Compra cursos e livros, assiste às aulas em vídeo, acompanha progresso e recebe
              certificados digitais.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="font-semibold text-slate-900">Formador e Vendedor</p>
            <p className="mt-0.5">
              Publica cursos em vídeo ou livros em Kwanza, recebe 80% de cada venda (20% comissão
              KLASSORA) e acompanha os saldos e levantamentos.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="font-semibold text-slate-900">Administração Hierárquica</p>
            <p className="mt-0.5">
              O Administrador Principal supervisiona toda a plataforma e pode nomear Administradores
              Auxiliares para moderação diária com aprovação final centralizada.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
};
