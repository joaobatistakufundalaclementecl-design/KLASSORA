import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  LogIn,
  LogOut,
  MessageCircle,
  Phone,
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
  invitedBy?: string;
  onSuccess: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialTab = 'login',
  initialRole = 'student',
  invitedBy,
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
    registerWithPhone,
    loginWithPhone,
    completeRegistration,
    unlockSessionWithPassword,
    logout,
  } = usePlatform();

  // Entry method: Phone vs Google
  const [selectedMethod, setSelectedMethod] = useState<'phone' | 'google'>('phone');
  const [phoneTab, setPhoneTab] = useState<'login' | 'register'>(initialTab);

  // Phone login fields
  const [loginPhone, setLoginPhone] = useState('+244 ');
  const [loginPassword, setLoginPassword] = useState('');

  // Phone registration & Google onboarding fields
  const [regName, setRegName] = useState(firebaseUser?.displayName || '');
  const [regUsername, setRegUsername] = useState('');
  const [regPhone, setRegPhone] = useState(firebaseUser?.phoneNumber || '+244 ');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regRole, setRegRole] = useState<'student' | 'instructor' | 'seller'>(initialRole);
  const [regBio, setRegBio] = useState('');
  const [regSecondPassword, setRegSecondPassword] = useState('');
  const [termsChoice, setTermsChoice] = useState<'none' | 'agree' | 'disagree'>('none');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockWarning, setUnlockWarning] = useState<string | null>(null);

  useEffect(() => {
    setPhoneTab(initialTab);
  }, [initialTab]);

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

  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginPhone.trim() || loginPhone.replace(/\D/g, '').length < 9) {
      setError('Introduza o seu número de telefone completo (mínimo 9 dígitos).');
      return;
    }
    if (!loginPassword) {
      setError('Introduza a sua palavra-passe.');
      return;
    }
    setBusy(true);
    try {
      const res = await loginWithPhone({
        phone: loginPhone,
        password: loginPassword,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao iniciar sessão.');
    } finally {
      setBusy(false);
    }
  };

  const handlePhoneRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!regPhone.trim() || regPhone.replace(/\D/g, '').length < 9) {
      setError('Introduza um número de telefone válido (ex: 923 000 000 ou +244 923 000 000).');
      return;
    }
    if (regName.trim().length < 2) {
      setError('Escreva o seu nome completo (mínimo 2 caracteres).');
      return;
    }
    if (regUsername.trim().length < 2) {
      setError('Escreva o seu nome de usuário (mínimo 2 caracteres).');
      return;
    }
    if (regPassword.length < 6) {
      setError('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('A confirmação da palavra-passe não coincide. Verifique e tente novamente.');
      return;
    }
    if (termsChoice !== 'agree') {
      setError(
        'Para criar a sua conta na KLASSORA, leia a política da plataforma acima e clique em "Concordo com os termos".'
      );
      return;
    }
    setBusy(true);
    try {
      const res = await registerWithPhone({
        name: regName,
        username: regUsername,
        phone: regPhone,
        password: regPassword,
        confirmPassword: regConfirmPassword,
        role: regRole,
        termsAccepted: true,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao criar a conta.');
    } finally {
      setBusy(false);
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
    try {
      const res = await completeRegistration({
        name: regName || firebaseUser?.displayName || 'Utilizador KLASSORA',
        phone: firebaseUser?.phoneNumber || regPhone,
        email: firebaseUser?.email || '',
        role: isMainAdminBootstrapped ? 'main_admin' : regRole,
        termsAccepted: true,
        bio: regBio,
        secondPassword: regSecondPassword.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado ao concluir o registo.');
    } finally {
      setBusy(false);
    }
  };

  const isEmailPasswordDisabledError = Boolean(
    error && (error.includes('Email/Password') || error.includes('operation-not-allowed'))
  );

  const renderInlineError = () => {
    if (!error) return null;
    return (
      <div
        role="alert"
        className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 space-y-2.5"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span className="leading-relaxed">{error}</span>
        </div>
        {isEmailPasswordDisabledError && (
          <div className="pt-2 border-t border-red-200/80 space-y-2">
            <p className="text-xs text-red-900">
              Para entrar agora mesmo sem esperar pela ativação no Firebase Console, use a opção{' '}
              <strong>Conta Google</strong> abaixo:
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedMethod('google');
                setError(null);
              }}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
            >
              <span>Entrar com Conta Google</span>
            </button>
          </div>
        )}
      </div>
    );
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
            {invitedBy && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-950">
                <UserPlus className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span>
                  Recebeu um convite de <strong>@{invitedBy}</strong> para se juntar à KLASSORA!
                  Complete o cadastro abaixo para entrar.
                </span>
              </div>
            )}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#0F766E]">Acesso à Plataforma KLASSORA</p>
              <h1 className="text-2xl font-bold text-slate-900">
                Escolha como deseja entrar ou cadastrar-se
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pode entrar diretamente com o seu <strong>Número de Telefone</strong> (sem código de
                confirmação) ou utilizar a sua <strong>Conta Google</strong>.
              </p>
            </div>

            {/* Two Primary Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedMethod('phone');
                  setError(null);
                }}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                  selectedMethod === 'phone'
                    ? 'border-[#0F766E] bg-emerald-50/70 text-[#0F766E]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    selectedMethod === 'phone'
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Número de Telefone</p>
                  <p className="text-xs text-slate-500">Sem código · Entrada direta</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedMethod('google');
                  setError(null);
                }}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                  selectedMethod === 'google'
                    ? 'border-[#0F766E] bg-emerald-50/70 text-[#0F766E]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    selectedMethod === 'google'
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Conta Google</p>
                  <p className="text-xs text-slate-500">1 clique com Google</p>
                </div>
              </button>
            </div>

            {selectedMethod === 'phone' ? (
              <div className="space-y-5 pt-2 border-t border-slate-200">
                {/* Switch Entrar vs Criar Conta */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneTab('login');
                      setError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      phoneTab === 'login'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LogIn className="w-4 h-4 text-[#0F766E]" />
                    <span>Entrar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneTab('register');
                      setError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      phoneTab === 'register'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 text-[#0F766E]" />
                    <span>Criar Conta</span>
                  </button>
                </div>

                {phoneTab === 'login' ? (
                  <form noValidate onSubmit={handlePhoneLogin} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Número de Telefone (Unitel / Africell)
                      </label>
                      <input
                        type="tel"
                        required
                        value={loginPhone}
                        onChange={(e) => setLoginPhone(e.target.value)}
                        placeholder="+244 923 000 000"
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Palavra-Passe
                      </label>
                      <input
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Digite a sua palavra-passe"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                      />
                    </div>

                    {renderInlineError()}

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 min-h-[48px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{busy ? 'A entrar...' : 'Entrar com Número de Telefone'}</span>
                    </button>
                  </form>
                ) : (
                  <form noValidate onSubmit={handlePhoneRegister} className="space-y-4">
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

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Número de Telefone
                      </label>
                      <input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="+244 923 000 000"
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          O teu nome completo
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Ex: Ana Paula Ferreira"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Nome de usuário
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={60}
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value)}
                          placeholder="Ex: ana.ferreira"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Palavra-passe (mín. 6 caracteres)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          maxLength={64}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Crie a sua palavra-passe"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Confirmar palavra-passe
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          maxLength={64}
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          placeholder="Repita a palavra-passe"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                        />
                      </div>
                    </div>

                    {/* Política e Regras da Plataforma */}
                    <div className="border border-slate-200 rounded-xl bg-slate-50 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                        <span>Política da Plataforma e Termos (KLASSORA / ILASORA)</span>
                      </div>
                      <div className="max-h-36 overflow-y-auto pr-2 space-y-2 text-xs text-slate-600 leading-relaxed">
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
                          Cadastro bloqueado: é obrigatório concordar com a política da KLASSORA
                          para criar a sua conta.
                        </p>
                      )}
                    </div>

                    {renderInlineError()}

                    <button
                      type="submit"
                      disabled={busy}
                      className={`w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 min-h-[48px] text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                        termsChoice === 'agree' && !busy
                          ? 'text-white bg-[#0F766E] hover:bg-[#0D625B]'
                          : 'text-slate-600 bg-slate-200 hover:bg-slate-300'
                      }`}
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{busy ? 'A criar conta...' : 'Criar Conta e Entrar Agora'}</span>
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="space-y-4 pt-2 border-t border-slate-200">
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

                <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1 text-xs text-emerald-950">
                  <p className="font-semibold">Acesso do Administrador Principal</p>
                  <p>
                    O Administrador Principal (
                    <span className="font-mono">joaobatistakufundalaclementecl@gmail.com</span>) acede
                    diretamente por este botão <strong>Continuar com Google</strong>.
                  </p>
                </div>
              </div>
            )}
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

            {renderInlineError()}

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
            <p className="font-semibold text-slate-900">Telefone ou Conta Google</p>
            <p className="mt-0.5">
              Escolha cadastrar ou entrar com o seu número de telefone (nome, usuário e
              palavra-passe, sem código de confirmação) ou diretamente com Google.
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
