import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  Eye,
  FileCheck2,
  FileText,
  Flag,
  GraduationCap,
  KeyRound,
  Landmark,
  Link2,
  Lock,
  MessageCircle,
  Pause,
  Play,
  Power,
  Radio,
  Receipt,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sliders,
  Trash2,
  TrendingUp,
  UploadCloud,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ,
  DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ,
  OFFICIAL_BANK_ACCOUNTS,
  OFFICIAL_PLATFORM_PHONE,
  OFFICIAL_PLATFORM_PHONE_RAW,
} from '../data/seedData';
import { BankTransferProof, Certificate, UserRole } from '../types';
import {
  formatDatePt,
  formatDateTimePt,
  formatKz,
  generateVerificationCode,
  getCourseTotalLessons,
  getCourseTotalMinutes,
  getRoleLabel,
} from '../utils/format';
import { formatBytesReadable, resolvePlatformMediaBlob } from '../utils/mediaStorage';
import {
  AdminBookQualityInspectorModal,
  AdminCourseVideoInspectorModal,
} from './AdminQualityInspectors';
import { CertificateModal } from './CertificateModal';
import { PlatformQRCode } from './PlatformQRCode';
import { ReceiptProofUploader } from './ReceiptProofUploader';
import { SmartImage } from './SmartImage';
import { WalletPhase2Card } from './WalletPhase2Card';

interface AdminDashboardProps {
  onOpenCourse: (courseId: string) => void;
  onOpenVirtualRoom?: (roomId: string) => void;
}

const OFFICIAL_SHARED_URL = 'https://klassora.vercel.app';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onOpenCourse,
  onOpenVirtualRoom,
}) => {
  const {
    state,
    currentUser,
    setUserAccountStatus,
    setUserRole,
    issueAdminCertificate,
    deleteCertificate,
    setCourseStatus,
    updateCourse,
    deleteCourse,
    setBookStatus,
    deleteBook,
    setVirtualRoomStatus,
    updateVirtualRoomFees,
    deleteVirtualRoom,
    getCreatorFinancials,
    recordPayout,
    approveOrder,
    rejectOrder,
    approveDeposit,
    rejectDeposit,
    approveExtraYield,
    rejectExtraYield,
    adminManageExtraYield,
    settleExtraYield,
    setExtraYieldsEnabled,
    submitTransferProof,
    approveTransferProof,
    rejectTransferProof,
    issueWarning,
    resolveAdminChangeRequest,
    updateComplaintStatus,
    seedInitialCatalog,
    updateSecondPassword,
    verifySecondPassword,
    resolveFraudAttempt,
    platformStatus,
    setPlatformNeutralized,
  } = usePlatform();

  const [tab, setTab] = useState<
    | 'users'
    | 'bank_proofs'
    | 'extra_yields_control'
    | 'aux_transfers'
    | 'fraud'
    | 'courses'
    | 'books'
    | 'virtual_rooms'
    | 'finance'
    | 'withdrawal_fees'
    | 'certificates'
    | 'discipline'
    | 'requests'
    | 'complaints'
    | 'logs'
  >('users');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [userFilter, setUserFilter] = useState<string>('all');
  const [busy, setBusy] = useState(false);

  // Bank proof analysis & extra yields governance state
  const [proofTypeFilter, setProofTypeFilter] = useState<
    'all' | 'deposit' | 'order' | 'extra_yield' | 'transfer'
  >('all');
  const [proofStatusFilter, setProofStatusFilter] = useState<
    'pending' | 'approved' | 'rejected' | 'all'
  >('pending');
  const [proofRejectionReasons, setProofRejectionReasons] = useState<Record<string, string>>({});
  const [yieldPauseReason, setYieldPauseReason] = useState(
    'Pausa administrativa temporária para auditoria dos rendimentos extras.'
  );
  const [yieldActionNotes, setYieldActionNotes] = useState<Record<string, string>>({});
  const [inspectProofModal, setInspectProofModal] = useState<{
    title: string;
    subtitle: string;
    fileName: string;
    objectUrl: string;
    contentType: string;
  } | null>(null);
  const [inspectProofLoading, setInspectProofLoading] = useState(false);

  // Aux Admin / Admin Bank Transfer Proof Submission State
  const [auxCategory, setAuxCategory] = useState<BankTransferProof['category']>(
    'Repasse / Transferência Administrativa'
  );
  const [auxAmount, setAuxAmount] = useState('');
  const [auxMethod, setAuxMethod] =
    useState<BankTransferProof['method']>('Transferência Bancária IBAN');
  const [auxReference, setAuxReference] = useState(
    () => `TRF-${Math.floor(100000 + Math.random() * 899999)}`
  );
  const [auxProofUrl, setAuxProofUrl] = useState('');
  const [auxProofFileName, setAuxProofFileName] = useState('');
  const [auxNotes, setAuxNotes] = useState('');
  const [auxBusy, setAuxBusy] = useState(false);

  const [fraudNotesMap, setFraudNotesMap] = useState<Record<string, string>>({});
  const [fraudVerifiedCheckMap, setFraudVerifiedCheckMap] = useState<Record<string, boolean>>({});
  const [showNeutralizeModal, setShowNeutralizeModal] = useState(false);
  const [neutralizeReason, setNeutralizeReason] = useState(
    'Irregularidade detetada — plataforma temporariamente neutralizada para verificação administrativa.'
  );
  const [neutralizeBusy, setNeutralizeBusy] = useState(false);

  // Virtual room fee settings state (Principal Admin)
  const [vrPkgFeeDraft, setVrPkgFeeDraft] = useState('');
  const [vrClassFeeDraft, setVrClassFeeDraft] = useState('');
  const [vrFeeSaving, setVrFeeSaving] = useState(false);

  // Quality inspection filters & active modals (Principal Admin)
  const [courseSearch, setCourseSearch] = useState('');
  const [courseStatusFilter, setCourseStatusFilter] = useState<'all' | 'pending_approval' | 'published' | 'archived' | 'rejected'>('all');
  const [bookSearch, setBookSearch] = useState('');
  const [bookStatusFilter, setBookStatusFilter] = useState<'all' | 'pending_approval' | 'published' | 'archived' | 'rejected'>('all');
  const [inspectCourseId, setInspectCourseId] = useState<string | null>(null);
  const [inspectBookId, setInspectBookId] = useState<string | null>(null);

  // Discipline form state (include dual-role users who created courses)
  const instructors = state.users.filter(
    (u) => u.role === 'instructor' || state.courses.some((c) => c.instructorId === u.id)
  );
  const [warnInstructorId, setWarnInstructorId] = useState('');
  const [warnLevel, setWarnLevel] = useState<1 | 2>(1);
  const [warnReason, setWarnReason] = useState('');
  const [warnPenalty, setWarnPenalty] = useState('5000');

  // Payout form state (include dual-role users who created courses/books or sold items)
  const creators = state.users.filter(
    (u) =>
      u.role === 'instructor' ||
      u.role === 'seller' ||
      state.courses.some((c) => c.instructorId === u.id) ||
      state.books.some((b) => b.sellerId === u.id) ||
      state.orders.some((o) => o.sellerId === u.id)
  );
  const [payoutRecipientId, setPayoutRecipientId] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('Transferência Bancária IBAN');
  const [payoutRef, setPayoutRef] = useState('');

  // Inline course price quick edit
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceVal, setEditingPriceVal] = useState('');

  // Invite modal state (Principal Admin)
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Certificate creator modal & preview state (Principal Admin)
  const [showCertModal, setShowCertModal] = useState(false);
  const [certRecipientId, setCertRecipientId] = useState('');
  const [certStudentName, setCertStudentName] = useState('');
  const [certCourseId, setCertCourseId] = useState('custom');
  const [certCourseTitle, setCertCourseTitle] = useState('');
  const [certInstructorName, setCertInstructorName] = useState('KLASSORA · Administração Principal');
  const [certTotalHours, setCertTotalHours] = useState('12');
  const [certCode, setCertCode] = useState('');
  const [certNotifyUser, setCertNotifyUser] = useState(true);
  const [certSubmitting, setCertSubmitting] = useState(false);
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);

  // Security / 2nd Password state (Principal Admin)
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [secCurrentPin, setSecCurrentPin] = useState('');
  const [secNewPin, setSecNewPin] = useState('');
  const [secConfirmPin, setSecConfirmPin] = useState('');
  const [secError, setSecError] = useState<string | null>(null);
  const [secSaving, setSecSaving] = useState(false);

  const [pendingProtectedAction, setPendingProtectedAction] = useState<{
    label: string;
    details: string;
    run: () => Promise<void>;
  } | null>(null);
  const [pinPromptValue, setPinPromptValue] = useState('');
  const [pinPromptError, setPinPromptError] = useState<string | null>(null);
  const [pinVerifying, setPinVerifying] = useState(false);
  const [rememberUnlock, setRememberUnlock] = useState(false);
  const [unlockedUntil, setUnlockedUntil] = useState(0);

  if (!currentUser || (currentUser.role !== 'main_admin' && currentUser.role !== 'aux_admin')) {
    return null;
  }

  const isMainAdmin = currentUser.role === 'main_admin';
  const hasSecondPassword = Boolean(currentUser.secondPassword);
  const effectiveWarnInstructorId = warnInstructorId || instructors[0]?.id || '';
  const effectivePayoutRecipientId = payoutRecipientId || creators[0]?.id || '';

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 4500);
  };

  const openSecurityModal = () => {
    setSecCurrentPin('');
    setSecNewPin('');
    setSecConfirmPin('');
    setSecError(null);
    setShowSecurityModal(true);
  };

  const handleSaveSecurityPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecError(null);
    if (hasSecondPassword && !secCurrentPin.trim()) {
      setSecError('Introduza a 2.ª palavra-passe atual para confirmar.');
      return;
    }
    if (secNewPin.trim().length < 4) {
      setSecError('A nova 2.ª palavra-passe deve ter pelo menos 4 caracteres.');
      return;
    }
    if (secNewPin.trim() !== secConfirmPin.trim()) {
      setSecError('A confirmação não coincide com a nova 2.ª palavra-passe.');
      return;
    }
    setSecSaving(true);
    const res = await updateSecondPassword(
      secNewPin,
      hasSecondPassword ? secCurrentPin : undefined
    );
    setSecSaving(false);
    if (!res.ok) {
      setSecError(res.message);
      return;
    }
    setUnlockedUntil(0);
    setShowSecurityModal(false);
    notify(res.message);
  };

  const requirePinConfirmation = async (
    label: string,
    details: string,
    action: () => Promise<void>
  ) => {
    if (!isMainAdmin || !currentUser.secondPassword || Date.now() < unlockedUntil) {
      await action();
      return;
    }
    setPinPromptValue('');
    setPinPromptError(null);
    setRememberUnlock(false);
    setPendingProtectedAction({ label, details, run: action });
  };

  const handleConfirmProtectedAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingProtectedAction) return;
    if (!pinPromptValue.trim()) {
      setPinPromptError('Introduza a sua 2.ª palavra-passe.');
      return;
    }
    setPinVerifying(true);
    setPinPromptError(null);
    const valid = await verifySecondPassword(pinPromptValue);
    if (!valid) {
      setPinVerifying(false);
      setPinPromptError('2.ª palavra-passe incorreta. Tente novamente.');
      return;
    }
    if (rememberUnlock) {
      setUnlockedUntil(Date.now() + 10 * 60 * 1000);
    }
    const actionToRun = pendingProtectedAction.run;
    setPendingProtectedAction(null);
    setPinPromptValue('');
    setPinVerifying(false);
    await actionToRun();
  };

  const totalGrossKz = state.orders
    .filter((o) => o.status === 'confirmed')
    .reduce((acc, o) => acc + o.grossAmountKz, 0);
  const totalCommissionKz = state.orders
    .filter((o) => o.status === 'confirmed')
    .reduce((acc, o) => acc + o.platformCommissionKz, 0);
  const totalWithdrawalCount = state.withdrawals.length;
  const totalWithdrawalFeesKz = state.withdrawals.reduce((acc, w) => acc + w.adminFeeKz, 0);
  const totalWithdrawalGrossKz = state.withdrawals.reduce((acc, w) => acc + w.grossAmountKz, 0);
  const totalWithdrawalNetKz = state.withdrawals.reduce((acc, w) => acc + w.netAmountKz, 0);
  const pendingRequestsCount = state.adminRequests.filter((r) => r.status === 'pending').length;
  const openComplaintsCount = state.complaints.filter((c) => c.status !== 'resolved').length;
  const pendingCoursesCount = state.courses.filter((c) => c.status === 'pending_approval').length;
  const pendingBooksCount = state.books.filter((b) => b.status === 'pending_approval').length;
  const pendingVirtualRoomsCount = state.virtualRooms.filter(
    (r) => r.status === 'pending_approval'
  ).length;
  const pendingFraudCount = state.fraudAttempts.filter((f) => f.status === 'pending_review').length;

  const pendingOrdersCount = state.orders.filter(
    (o) => o.status === 'pending_verification'
  ).length;
  const pendingDepositsCount = state.deposits.filter(
    (d) => d.status === 'pending_approval'
  ).length;
  const pendingExtraYieldsCount = state.extraYields.filter(
    (y) => y.status === 'pending_approval'
  ).length;
  const pendingTransferProofsCount = state.transferProofs.filter(
    (t) => t.status === 'pending_approval'
  ).length;
  const totalPendingBankProofsCount =
    pendingOrdersCount +
    pendingDepositsCount +
    pendingExtraYieldsCount +
    pendingTransferProofsCount;

  const extraYieldsEnabled = platformStatus.extraYieldsEnabled !== false;
  const auxAdmins = state.users.filter((u) => u.role === 'aux_admin');

  const closeInspectProofModal = () => {
    if (inspectProofModal?.objectUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(inspectProofModal.objectUrl);
    }
    setInspectProofModal(null);
  };

  const openInspectProof = async (
    proofUrl: string,
    fileName: string,
    title: string,
    subtitle: string
  ) => {
    if (!proofUrl) return;
    setInspectProofLoading(true);
    try {
      const resolved = await resolvePlatformMediaBlob(proofUrl);
      if (inspectProofModal?.objectUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(inspectProofModal.objectUrl);
      }
      setInspectProofModal({
        title,
        subtitle,
        fileName: fileName || resolved.fileName || 'comprovativo',
        objectUrl: resolved.objectUrl,
        contentType: resolved.contentType || '',
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível abrir o comprovativo.');
    } finally {
      setInspectProofLoading(false);
    }
  };

  const handleSubmitAuxTransferProof = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = auxAmount.replace(/[^\d]/g, '');
    const parsedAmount = digits ? Number(digits) : 0;
    if (parsedAmount < 100) {
      notify('Indique um valor de transferência válido (mínimo 100 Kz).');
      return;
    }
    if (!auxProofUrl) {
      notify('Anexe o comprovativo da transferência bancária antes de enviar.');
      return;
    }
    setAuxBusy(true);
    try {
      const res = await submitTransferProof({
        category: auxCategory,
        amountKz: parsedAmount,
        method: auxMethod,
        reference: auxReference.trim(),
        proofUrl: auxProofUrl,
        proofFileName: auxProofFileName,
        notes: auxNotes.trim() || undefined,
      });
      notify(res.message);
      if (res.ok) {
        setAuxAmount('');
        setAuxProofUrl('');
        setAuxProofFileName('');
        setAuxNotes('');
        setAuxReference(`TRF-${Math.floor(100000 + Math.random() * 899999)}`);
      }
    } finally {
      setAuxBusy(false);
    }
  };

  const filteredUsers = state.users.filter((u) => {
    if (userFilter === 'all') return true;
    return u.role === userFilter;
  });

  const handleIssueWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveWarnInstructorId) {
      notify('Selecione um formador válido.');
      return;
    }
    setBusy(true);
    const res = await issueWarning({
      instructorId: effectiveWarnInstructorId,
      infractionLevel: warnLevel,
      reason: warnReason,
      penaltyAmountKz: warnLevel === 2 ? Number(warnPenalty) : 0,
    });
    setBusy(false);
    notify(res.message);
    if (res.ok) setWarnReason('');
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectivePayoutRecipientId) {
      notify('Selecione um formador ou vendedor válido.');
      return;
    }
    const recipient = creators.find((c) => c.id === effectivePayoutRecipientId);
    await requirePinConfirmation(
      'Confirmar Liquidação Financeira',
      `Registar pagamento de ${formatKz(Number(payoutAmount) || 0)} para ${recipient?.name || 'criador selecionado'}.`,
      async () => {
        setBusy(true);
        const res = await recordPayout({
          recipientId: effectivePayoutRecipientId,
          amountKz: Number(payoutAmount),
          method: payoutMethod,
          reference: payoutRef,
        });
        setBusy(false);
        notify(res.message);
        if (res.ok) {
          setPayoutAmount('');
          setPayoutRef('');
        }
      }
    );
  };

  const handleSeedCatalog = async () => {
    setBusy(true);
    const res = await seedInitialCatalog();
    setBusy(false);
    notify(res.message);
  };

  const platformInviteUrl =
    typeof window !== 'undefined' &&
    !window.location.hostname.includes('ais-dev-') &&
    !window.location.hostname.includes('ais-pre-') &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
      ? window.location.origin
      : OFFICIAL_SHARED_URL;

  const inviteMessage = `Olá! Foste convidado(a) para a plataforma KLASSORA.\n\nAcede ao site oficial aqui:\n${platformInviteUrl}\n\nPodes entrar ou criar a tua conta com o teu Número de Telefone ou com a tua Conta Google.\nContacto / WhatsApp Oficial: ${OFFICIAL_PLATFORM_PHONE}`;

  const copyToClipboard = async (text: string, field: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API indisponível');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedField(field);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 2500);
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: 'KLASSORA · Educação e Livros Digitais',
        text: inviteMessage,
        url: platformInviteUrl,
      });
    } catch {
      // Ignora cancelamento do utilizador
    }
  };

  const openCreateCertModal = (preselectedUserId?: string) => {
    const defaultUser =
      (preselectedUserId && state.users.find((u) => u.id === preselectedUserId)) ||
      state.users.find((u) => u.role === 'student') ||
      state.users.find((u) => u.id !== currentUser.id) ||
      state.users[0];

    const defaultCourse = state.courses[0];
    setCertRecipientId(defaultUser?.id || '');
    setCertStudentName(defaultUser?.name || '');
    if (defaultCourse) {
      setCertCourseId(defaultCourse.id);
      setCertCourseTitle(defaultCourse.title);
      setCertInstructorName(defaultCourse.instructorName || 'KLASSORA · Administração Principal');
      setCertTotalHours(String(Math.max(1, Math.round(getCourseTotalMinutes(defaultCourse.modules) / 60))));
    } else {
      setCertCourseId('custom');
      setCertCourseTitle('');
      setCertInstructorName('KLASSORA · Administração Principal');
      setCertTotalHours('12');
    }
    setCertCode(generateVerificationCode());
    setCertNotifyUser(true);
    setShowCertModal(true);
  };

  const handleCertCourseChange = (nextCourseId: string) => {
    setCertCourseId(nextCourseId);
    if (nextCourseId === 'custom') {
      setCertCourseTitle('');
      setCertInstructorName('KLASSORA · Administração Principal');
      return;
    }
    const found = state.courses.find((c) => c.id === nextCourseId);
    if (found) {
      setCertCourseTitle(found.title);
      setCertInstructorName(found.instructorName || 'KLASSORA · Administração Principal');
      setCertTotalHours(String(Math.max(1, Math.round(getCourseTotalMinutes(found.modules) / 60))));
    }
  };

  const handleCreateCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    await requirePinConfirmation(
      'Emitir e Enviar Certificado',
      `Emitir certificado oficial para ${certStudentName || 'o destinatário selecionado'} (${certCourseTitle || 'curso'}).`,
      async () => {
        setCertSubmitting(true);
        const res = await issueAdminCertificate({
          recipientId: certRecipientId,
          studentName: certStudentName,
          courseId: certCourseId === 'custom' ? undefined : certCourseId,
          courseTitle: certCourseTitle,
          instructorName: certInstructorName,
          totalHours: Number(certTotalHours) || 1,
          verificationCode: certCode,
          sendNotificationMessage: certNotifyUser,
        });
        setCertSubmitting(false);
        notify(res.message);
        if (res.ok) {
          setShowCertModal(false);
          setTab('certificates');
        }
      }
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#0F766E]">
            {isMainAdmin
              ? 'Administração Principal · Controlo Total'
              : 'Administração Auxiliar · Moderação e Pedidos'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Painel Administrativo KLASSORA
          </h1>
          <p className="text-sm text-slate-600">
            {isMainAdmin
              ? 'Aprova alterações críticas, gere utilizadores, cursos, livros, comissões e disciplina.'
              : 'Gere moderação diária. Alterações críticas são enviadas para aprovação do Administrador Principal.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isMainAdmin ? (
            <>
              <button
                type="button"
                onClick={() => setTab('bank_proofs')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  totalPendingBankProofsCount > 0
                    ? 'text-white bg-amber-700 hover:bg-amber-800 border-amber-700'
                    : 'text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                }`}
              >
                <FileCheck2 className="w-4 h-4" />
                <span>
                  Análise de Comprovativos Bancários ({totalPendingBankProofsCount})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('extra_yields_control')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <Sliders className="w-4 h-4 text-[#0F766E]" />
                <span>Controlo Total Rendimentos Extras</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateCertModal()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg transition-colors cursor-pointer"
              >
                <Award className="w-4 h-4" />
                Criar Certificado
              </button>
              <button
                type="button"
                onClick={() => {
                  setCopiedField(null);
                  setShowInviteModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Convidar
              </button>
              <button
                type="button"
                onClick={openSecurityModal}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  hasSecondPassword
                    ? 'text-slate-700 bg-white hover:bg-slate-50 border-slate-300'
                    : 'text-amber-900 bg-amber-50 hover:bg-amber-100 border-amber-300'
                }`}
              >
                <KeyRound className="w-4 h-4" />
                <span>{hasSecondPassword ? 'Segurança (2.ª Senha)' : 'Ativar 2.ª Senha'}</span>
              </button>
              {platformStatus.isNeutralized ? (
                <button
                  type="button"
                  disabled={neutralizeBusy}
                  onClick={() =>
                    requirePinConfirmation(
                      'Ligar Plataforma de Volta',
                      'Restabelecer o acesso normal a todos os alunos, formadores, vendedores e visitantes da KLASSORA.',
                      async () => {
                        setNeutralizeBusy(true);
                        const res = await setPlatformNeutralized(false);
                        setNeutralizeBusy(false);
                        notify(res.message);
                      }
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Power className="w-4 h-4" />
                  <span>{neutralizeBusy ? 'A ligar...' : 'Ligar Plataforma de Volta'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowNeutralizeModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors cursor-pointer"
                >
                  <ShieldOff className="w-4 h-4" />
                  <span>Neutralizar Plataforma</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => setTab('aux_transfers')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg transition-colors cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Enviar Comprovativo ao Admin Principal</span>
            </button>
          )}
          {isMainAdmin && state.courses.length === 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSeedCatalog}
              className="px-4 py-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              Publicar Catálogo Inicial
            </button>
          )}
          <div className="text-xs text-slate-500">
            Sessão: <strong className="text-slate-900">{currentUser.name}</strong>
          </div>
        </div>
      </div>

      {isMainAdmin && totalPendingBankProofsCount > 0 && tab !== 'bank_proofs' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-amber-50 border border-amber-300">
          <div className="flex items-start gap-3">
            <FileCheck2 className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-xs text-amber-950">
              <p className="font-bold text-sm">
                {totalPendingBankProofsCount} comprovativo(s) e pagamento(s) a aguardar a sua análise e aprovação
              </p>
              <p className="text-amber-900">
                Inclui {pendingOrdersCount} compra(s) de cursos/livros/salas virtuais, {pendingDepositsCount} depósito(s),{' '}
                {pendingExtraYieldsCount} rendimento(s) extra(s) e {pendingTransferProofsCount} transferência(s) administrativa(s). Os produtos e créditos só são disponibilizados após a sua aprovação.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab('bank_proofs')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-800 hover:bg-amber-900 rounded-lg shrink-0 cursor-pointer"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Analisar Comprovativos Agora</span>
          </button>
        </div>
      )}

      {isMainAdmin && platformStatus.isNeutralized && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-red-50 border-2 border-red-300">
          <div className="flex items-start gap-3">
            <ShieldOff className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-red-950">
              <p className="font-bold text-sm">
                Plataforma Inteira Neutralizada Manualmente
              </p>
              <p className="text-red-900">
                Todos os utilizadores e visitantes estão bloqueados neste momento. Motivo registado:{' '}
                <strong>{platformStatus.neutralizedReason || 'Intervenção administrativa.'}</strong>
                {platformStatus.neutralizedAt && (
                  <span className="block text-red-700 mt-0.5">
                    Desativada em {formatDateTimePt(platformStatus.neutralizedAt)}
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={neutralizeBusy}
            onClick={() =>
              requirePinConfirmation(
                'Ligar Plataforma de Volta',
                'Restabelecer o acesso normal a todos os alunos, formadores, vendedores e visitantes da KLASSORA.',
                async () => {
                  setNeutralizeBusy(true);
                  const res = await setPlatformNeutralized(false);
                  setNeutralizeBusy(false);
                  notify(res.message);
                }
              )
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg shrink-0 cursor-pointer"
          >
            <Power className="w-4 h-4" />
            <span>{neutralizeBusy ? 'A ligar...' : 'Ligar Plataforma de Volta'}</span>
          </button>
        </div>
      )}

      {isMainAdmin && !hasSecondPassword && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-amber-50 border border-amber-200">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-xs text-amber-950">
              <p className="font-bold text-sm">Reforce a proteção da conta de Administrador Principal</p>
              <p className="text-amber-900">
                Defina uma 2.ª palavra-passe (PIN) para exigir confirmação antes de promover administradores auxiliares, emitir certificados, confirmar pagamentos ou apagar registos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openSecurityModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg shrink-0 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Definir 2.ª Senha Agora</span>
          </button>
        </div>
      )}

      {isMainAdmin && pendingFraudCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-red-50 border border-red-200">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-xs text-red-950">
              <p className="font-bold text-sm">
                Alerta: {pendingFraudCount} conta(s) suspensa(s) por Tentativa de Golpe
              </p>
              <p className="text-red-900">
                Utilizadores erraram a palavra-passe 2 vezes consecutivas. Comprove a titularidade no espaço Tentativa de Golpe antes de liberar a conta.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab('fraud')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg shrink-0 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Ver Tentativa de Golpe</span>
          </button>
        </div>
      )}

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Utilizadores Registados</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {state.users.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {pendingCoursesCount} curso(s) a aguardar aprovação
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Volume Total de Vendas</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatKz(totalGrossKz)}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {state.orders.length} transação(ões)
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Comissões de Vendas (20%)</p>
          <p className="text-2xl font-bold text-[#0F766E] tabular-nums mt-1">
            {formatKz(totalCommissionKz)}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Sobre cursos e livros vendidos
          </p>
        </div>
        <button
          type="button"
          onClick={() => setTab('withdrawal_fees')}
          className="text-left bg-amber-50/70 hover:bg-amber-50 border border-amber-200 rounded-xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-amber-900">Taxas Adm. Levantamento (20%)</p>
          <p className="text-2xl font-bold text-amber-950 tabular-nums mt-1">
            {formatKz(totalWithdrawalFeesKz)}
          </p>
          <p className="text-xs font-semibold text-amber-800 mt-0.5 tabular-nums">
            {totalWithdrawalCount} taxa(s) / levantamento(s)
          </p>
        </button>
        <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 md:col-span-1">
          <p className="text-xs text-slate-500">Aprovações & Denúncias</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {pendingRequestsCount} / {openComplaintsCount}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Pedidos pendentes / Ocorrências</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-lg overflow-x-auto">
        {(
          [
            { id: 'users', label: 'Utilizadores', icon: Users },
            ...(isMainAdmin
              ? [
                  {
                    id: 'bank_proofs' as const,
                    label: `Análise Comprovativos (${totalPendingBankProofsCount})`,
                    icon: FileCheck2,
                  },
                  {
                    id: 'extra_yields_control' as const,
                    label: `Controlo Rendimentos Extras (${state.extraYields.length})`,
                    icon: Sliders,
                  },
                  {
                    id: 'fraud' as const,
                    label: `Tentativa de Golpe (${pendingFraudCount})`,
                    icon: ShieldAlert,
                  },
                ]
              : []),
            {
              id: 'aux_transfers' as const,
              label: 'Transferências e Comprovativos',
              icon: UploadCloud,
            },
            { id: 'courses', label: `Cursos (${state.courses.length})`, icon: GraduationCap },
            {
              id: 'books',
              label: `Livros (${state.books.length}${pendingBooksCount > 0 ? ` · ${pendingBooksCount} pend.` : ''})`,
              icon: BookOpen,
            },
            {
              id: 'virtual_rooms' as const,
              label: `Salas Virtuais (${state.virtualRooms.length}${pendingVirtualRoomsCount > 0 ? ` · ${pendingVirtualRoomsCount} pend.` : ''})`,
              icon: Radio,
            },
            { id: 'finance', label: 'Finanças e Pagamentos', icon: DollarSign },
            {
              id: 'withdrawal_fees',
              label: `Taxas Administrativas (${totalWithdrawalCount})`,
              icon: Receipt,
            },
            { id: 'certificates', label: `Certificados (${state.certificates.length})`, icon: Award },
            { id: 'discipline', label: 'Disciplina Formadores', icon: AlertTriangle },
            { id: 'requests', label: `Pedidos (${pendingRequestsCount})`, icon: ShieldCheck },
            { id: 'complaints', label: `Denúncias (${openComplaintsCount})`, icon: Flag },
            { id: 'logs', label: 'Atividades e Histórico', icon: Activity },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: USERS */}
      {tab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden space-y-4">
          <div className="px-5 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">
              Gestão de Alunos, Formadores, Vendedores e Administradores
            </h2>
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="all">Todos os perfis</option>
              <option value="student">Alunos</option>
              <option value="instructor">Formadores</option>
              <option value="seller">Vendedores de Livros</option>
              <option value="aux_admin">Administradores Auxiliares</option>
              <option value="main_admin">Administrador Principal</option>
            </select>
          </div>

          {isMainAdmin && (
            <div className="mx-5 p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-900">
                  Administradores Auxiliares Ativos: {auxAdmins.length}
                </p>
                <p className="text-xs text-slate-600">
                  Como Administrador Principal, decide livremente quantos administradores auxiliares deseja ter na plataforma, promovendo ou despromovendo qualquer utilizador abaixo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUserFilter(userFilter === 'aux_admin' ? 'all' : 'aux_admin')}
                className="px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-white border border-slate-300 hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {userFilter === 'aux_admin' ? 'Mostrar Todos' : `Ver Adm. Auxiliares (${auxAdmins.length})`}
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nome</th>
                  <th className="py-3 px-4">Perfil</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email || u.phone}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {isMainAdmin && u.id !== currentUser.id && u.role !== 'main_admin' ? (
                        <select
                          aria-label={`Alterar perfil de ${u.name}`}
                          value={u.role}
                          onChange={async (e) => {
                            const nextRole = e.target.value as UserRole;
                            await requirePinConfirmation(
                              'Alterar Perfil de Utilizador',
                              `Alterar o perfil de ${u.name} para ${getRoleLabel(nextRole)}.`,
                              async () => {
                                const res = await setUserRole(u.id, nextRole);
                                notify(res.message);
                              }
                            );
                          }}
                          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md"
                        >
                          <option value="student">Aluno</option>
                          <option value="instructor">Formador</option>
                          <option value="seller">Vendedor de Livros</option>
                          <option value="aux_admin">Administrador Auxiliar</option>
                        </select>
                      ) : (
                        getRoleLabel(u.role)
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600 tabular-nums">
                      {u.phone}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {u.status === 'active' ? (
                        <span className="font-semibold text-[#0F766E]">Ativa</span>
                      ) : (
                        <span className="font-semibold text-red-700">Suspensa</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {isMainAdmin && u.id !== currentUser.id && u.role !== 'main_admin' && (
                          u.role === 'aux_admin' ? (
                            <button
                              type="button"
                              onClick={() =>
                                requirePinConfirmation(
                                  'Despromover Administrador Auxiliar',
                                  `Retirar permissões de Administrador Auxiliar de ${u.name}.`,
                                  async () => {
                                    const res = await setUserRole(u.id, 'student');
                                    notify(
                                      res.ok
                                        ? `${u.name} foi despromovido(a) de Administrador Auxiliar.`
                                        : res.message
                                    );
                                  }
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                            >
                              <ArrowDownCircle className="w-3.5 h-3.5" />
                              <span>Despromover Adm. Auxiliar</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                requirePinConfirmation(
                                  'Promover a Administrador Auxiliar',
                                  `Conceder acesso de Administrador Auxiliar a ${u.name}.`,
                                  async () => {
                                    const res = await setUserRole(u.id, 'aux_admin');
                                    notify(
                                      res.ok
                                        ? `${u.name} foi promovido(a) a Administrador Auxiliar.`
                                        : res.message
                                    );
                                  }
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                              <span>Promover Adm. Auxiliar</span>
                            </button>
                          )
                        )}
                        {isMainAdmin &&
                          state.fraudAttempts.some(
                            (f) => f.userId === u.id && f.status === 'pending_review'
                          ) && (
                            <button
                              type="button"
                              onClick={() => setTab('fraud')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>Verificar Titular</span>
                            </button>
                          )}
                        {u.role !== 'main_admin' && (
                          <button
                            type="button"
                            onClick={() => {
                              const hasPendingFraud = state.fraudAttempts.some(
                                (f) => f.userId === u.id && f.status === 'pending_review'
                              );
                              if (isMainAdmin && u.status === 'suspended' && hasPendingFraud) {
                                setTab('fraud');
                                notify(
                                  `A conta de ${u.name} foi suspensa por tentativa de golpe. Comprove a titularidade neste separador antes de liberar.`
                                );
                                return;
                              }
                              const nextStatus = u.status === 'active' ? 'suspended' : 'active';
                              const runStatusChange = async () => {
                                const res = await setUserAccountStatus(
                                  u.id,
                                  nextStatus,
                                  nextStatus === 'suspended'
                                    ? 'Suspensão preventiva aplicada pela administração.'
                                    : undefined
                                );
                                notify(res.message);
                              };
                              if (isMainAdmin) {
                                void requirePinConfirmation(
                                  nextStatus === 'suspended'
                                    ? 'Suspender Conta de Utilizador'
                                    : 'Reativar Conta de Utilizador',
                                  `${nextStatus === 'suspended' ? 'Suspender' : 'Reativar'} a conta de ${u.name}.`,
                                  runStatusChange
                                );
                              } else {
                                void runStatusChange();
                              }
                            }}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                              u.status === 'active'
                                ? 'text-red-700 bg-red-50 hover:bg-red-100'
                                : 'text-[#0F766E] bg-emerald-50 hover:bg-emerald-100'
                            }`}
                          >
                            {u.status === 'active'
                              ? isMainAdmin
                                ? 'Suspender'
                                : 'Pedir Suspensão'
                              : isMainAdmin
                              ? 'Reativar'
                              : 'Pedir Reativação'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: COURSES */}
      {tab === 'courses' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Inspeção de Cursos e Vídeos Publicados
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Veja a capa, assista aos vídeos publicados por cada formador no mesmo ecrã da sala virtual e verifique materiais antes de aprovar ou manter publicado.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Procurar curso ou formador..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E] w-52"
                />
              </div>
              <select
                value={courseStatusFilter}
                onChange={(e) =>
                  setCourseStatusFilter(e.target.value as typeof courseStatusFilter)
                }
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="all">Todos ({state.courses.length})</option>
                <option value="pending_approval">Pendentes ({pendingCoursesCount})</option>
                <option value="published">Publicados</option>
                <option value="archived">Arquivados</option>
                <option value="rejected">Rejeitados</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Capa / Curso</th>
                  <th className="py-3 px-4">Formador</th>
                  <th className="py-3 px-4">Qualidade (Vídeos / Materiais)</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Preço (Kz)</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {state.courses
                  .filter((c) => {
                    if (courseStatusFilter !== 'all' && c.status !== courseStatusFilter) return false;
                    const q = courseSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      c.title.toLowerCase().includes(q) ||
                      c.instructorName.toLowerCase().includes(q) ||
                      c.category.toLowerCase().includes(q)
                    );
                  })
                  .map((c) => {
                    const flat = c.modules.flatMap((m) => m.lessons);
                    const totalLessons = getCourseTotalLessons(c.modules);
                    const withVideo = flat.filter(
                      (l) =>
                        l.videoUrl &&
                        l.videoUrl !== 'builtin://pending' &&
                        !l.videoUrl.startsWith('builtin://')
                    ).length;
                    const withMaterial = flat.filter((l) => Boolean(l.materialUrl)).length;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-[220px]">
                            <button
                              type="button"
                              onClick={() => setInspectCourseId(c.id)}
                              className="w-20 h-12 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer"
                              title="Inspecionar curso e vídeos"
                            >
                              <SmartImage
                                src={c.imageUrl}
                                alt={c.title}
                                title={c.title}
                                kind="course"
                                className="w-full h-full object-cover"
                              />
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setInspectCourseId(c.id)}
                                className="font-medium text-slate-900 hover:text-[#0F766E] text-left cursor-pointer block truncate max-w-[260px]"
                              >
                                {c.title}
                              </button>
                              <p className="text-xs text-slate-500">{c.category}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">{c.instructorName}</td>
                        <td className="py-3 px-4 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
                                withVideo === totalLessons && totalLessons > 0
                                  ? 'bg-emerald-50 text-[#0F766E] border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              <Video className="w-3 h-3" />
                              <span>
                                {withVideo}/{totalLessons} vídeo(s)
                              </span>
                            </span>
                            {withMaterial > 0 && (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                                {withMaterial} mat.
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {c.status === 'published' && (
                            <span className="font-semibold text-[#0F766E]">Publicado</span>
                          )}
                          {c.status === 'pending_approval' && (
                            <span className="font-semibold text-amber-700">Aguarda Aprovação</span>
                          )}
                          {c.status === 'rejected' && (
                            <span className="font-semibold text-red-700">Rejeitado</span>
                          )}
                          {c.status === 'archived' && (
                            <span className="font-semibold text-slate-500">Arquivado</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">
                          {editingPriceId === c.id ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                value={editingPriceVal}
                                onChange={(e) => setEditingPriceVal(e.target.value)}
                                className="w-24 px-2 py-1 text-xs font-mono border border-slate-300 rounded"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await updateCourse(c.id, {
                                    priceKz: Number(editingPriceVal),
                                  });
                                  setEditingPriceId(null);
                                  notify(res.message);
                                }}
                                className="px-2 py-1 text-xs bg-[#0F766E] text-white rounded cursor-pointer"
                              >
                                OK
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPriceId(c.id);
                                setEditingPriceVal(String(c.priceKz));
                              }}
                              className="hover:text-[#0F766E] cursor-pointer"
                            >
                              {formatKz(c.priceKz)}
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setInspectCourseId(c.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Inspecionar Vídeos</span>
                            </button>
                            {c.status !== 'published' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await setCourseStatus(c.id, 'published');
                                  notify(
                                    res.ok
                                      ? `Curso "${c.title}" aprovado e publicado.`
                                      : res.message
                                  );
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
                              >
                                Aprovar
                              </button>
                            )}
                            {isMainAdmin && c.status === 'pending_approval' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await setCourseStatus(c.id, 'rejected');
                                  notify(res.message);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                              >
                                Rejeitar
                              </button>
                            )}
                            {c.status === 'published' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await setCourseStatus(c.id, 'archived');
                                  notify(res.message);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                              >
                                Arquivar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const runDelete = async () => {
                                  const res = await deleteCourse(
                                    c.id,
                                    'Remoção administrativa solicitada.'
                                  );
                                  notify(res.message);
                                };
                                if (isMainAdmin) {
                                  void requirePinConfirmation(
                                    'Remover Curso da Plataforma',
                                    `Apagar permanentemente o curso "${c.title}".`,
                                    runDelete
                                  );
                                } else {
                                  void runDelete();
                                }
                              }}
                              aria-label="Remover curso"
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: BANK PROOFS ANALYSIS (MAIN ADMIN ONLY) */}
      {tab === 'bank_proofs' && isMainAdmin && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-[#0F766E]" />
                  <h2 className="text-base font-bold text-slate-900">
                    Análise de Comprovativos Bancários e Aprovação de Pagamentos
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Todos os comprovativos enviados por alunos, formadores, vendedores e administradores auxiliares caem diretamente aqui. Nenhum produto, depósito ou rendimento extra é disponibilizado sem a sua aprovação.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center shrink-0">
                <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-base font-bold text-amber-900 tabular-nums">
                    {pendingOrdersCount}
                  </p>
                  <p className="text-[11px] text-amber-800">Compras</p>
                </div>
                <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-base font-bold text-amber-900 tabular-nums">
                    {pendingDepositsCount}
                  </p>
                  <p className="text-[11px] text-amber-800">Depósitos</p>
                </div>
                <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-base font-bold text-amber-900 tabular-nums">
                    {pendingExtraYieldsCount}
                  </p>
                  <p className="text-[11px] text-amber-800">Rend. Extras</p>
                </div>
                <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-base font-bold text-amber-900 tabular-nums">
                    {pendingTransferProofsCount}
                  </p>
                  <p className="text-[11px] text-amber-800">Transferências</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'order', label: `Compras / Produtos (${state.orders.length})` },
                    { id: 'deposit', label: `Depósitos (${state.deposits.length})` },
                    { id: 'extra_yield', label: `Rendimentos Extras (${state.extraYields.length})` },
                    { id: 'transfer', label: `Transferências (${state.transferProofs.length})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setProofTypeFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                      proofTypeFilter === f.id
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filtrar por estado"
                value={proofStatusFilter}
                onChange={(e) =>
                  setProofStatusFilter(
                    e.target.value as 'pending' | 'approved' | 'rejected' | 'all'
                  )
                }
                className="px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg"
              >
                <option value="pending">Pendentes de Análise ({totalPendingBankProofsCount})</option>
                <option value="approved">Aprovados</option>
                <option value="rejected">Rejeitados</option>
                <option value="all">Todos os Estados</option>
              </select>
            </div>

            {(() => {
              type UnifiedProofItem = {
                uid: string;
                kind: 'deposit' | 'order' | 'extra_yield' | 'transfer';
                rawId: string;
                kindLabel: string;
                userName: string;
                userRoleLabel: string;
                title: string;
                method: string;
                reference: string;
                amountKz: number;
                proofUrl?: string;
                proofFileName?: string;
                notes?: string;
                statusNorm: 'pending' | 'approved' | 'rejected';
                rejectionReason?: string;
                reviewedByName?: string;
                reviewedAt?: string;
                createdAt: string;
              };

              const items: UnifiedProofItem[] = [
                ...state.orders.map((o) => {
                  const buyer = state.users.find((u) => u.id === o.buyerId);
                  return {
                    uid: `order-${o.id}`,
                    kind: 'order' as const,
                    rawId: o.id,
                    kindLabel:
                      o.itemType === 'course'
                        ? 'Compra de Curso / Vídeo-Aulas'
                        : o.itemType === 'virtual_room'
                        ? 'Compra de Sala Virtual (Aluno)'
                        : o.itemType === 'virtual_room_fee'
                        ? 'Pacote Sala Virtual (Formador)'
                        : o.itemType === 'virtual_room_class_fee'
                        ? 'Taxa de Aula Ao Vivo (Formador)'
                        : 'Compra de Livro',
                    userName: o.buyerName,
                    userRoleLabel: buyer ? getRoleLabel(buyer.role) : 'Comprador',
                    title:
                      o.itemType === 'virtual_room_fee' || o.itemType === 'virtual_room_class_fee'
                        ? `${o.itemTitle} (Taxa Plataforma 100%)`
                        : `${o.itemTitle} (Criador: ${o.sellerName})`,
                    method: o.paymentMethod,
                    reference: o.paymentReference,
                    amountKz: o.grossAmountKz,
                    proofUrl: o.proofUrl,
                    proofFileName: o.proofFileName,
                    statusNorm:
                      o.status === 'confirmed'
                        ? ('approved' as const)
                        : o.status === 'rejected'
                        ? ('rejected' as const)
                        : ('pending' as const),
                    rejectionReason: o.rejectionReason,
                    reviewedByName: o.reviewedByName,
                    reviewedAt: o.reviewedAt,
                    createdAt: o.createdAt,
                  };
                }),
                ...state.deposits.map((d) => ({
                  uid: `deposit-${d.id}`,
                  kind: 'deposit' as const,
                  rawId: d.id,
                  kindLabel: 'Depósito na Carteira',
                  userName: d.userName,
                  userRoleLabel: getRoleLabel(d.userRole),
                  title: 'Carregamento de Saldo na Carteira KLASSORA',
                  method: d.method,
                  reference: d.reference,
                  amountKz: d.amountKz,
                  proofUrl: d.proofUrl,
                  proofFileName: d.proofFileName,
                  notes: d.notes,
                  statusNorm:
                    d.status === 'confirmed'
                      ? ('approved' as const)
                      : d.status === 'rejected'
                      ? ('rejected' as const)
                      : ('pending' as const),
                  rejectionReason: d.rejectionReason,
                  reviewedByName: d.reviewedByName,
                  reviewedAt: d.reviewedAt,
                  createdAt: d.createdAt,
                })),
                ...state.extraYields.map((y) => ({
                  uid: `yield-${y.id}`,
                  kind: 'extra_yield' as const,
                  rawId: y.id,
                  kindLabel: 'Pedido de Rendimento Extra',
                  userName: y.userName,
                  userRoleLabel: getRoleLabel(y.userRole),
                  title: `${y.planName} · Retorno previsto: ${formatKz(y.totalReturnKz)}`,
                  method: y.fundingMethod,
                  reference: y.reference,
                  amountKz: y.principalKz,
                  proofUrl: y.proofUrl,
                  proofFileName: y.proofFileName,
                  notes: y.notes,
                  statusNorm:
                    y.status === 'pending_approval'
                      ? ('pending' as const)
                      : y.status === 'rejected' || y.status === 'cancelled'
                      ? ('rejected' as const)
                      : ('approved' as const),
                  rejectionReason: y.rejectionReason || y.adminNotes,
                  reviewedByName: y.reviewedByName,
                  reviewedAt: y.reviewedAt,
                  createdAt: y.createdAt,
                })),
                ...state.transferProofs.map((t) => ({
                  uid: `transfer-${t.id}`,
                  kind: 'transfer' as const,
                  rawId: t.id,
                  kindLabel: t.category,
                  userName: t.userName,
                  userRoleLabel: getRoleLabel(t.userRole),
                  title: t.category,
                  method: t.method,
                  reference: t.reference,
                  amountKz: t.amountKz,
                  proofUrl: t.proofUrl,
                  proofFileName: t.proofFileName,
                  notes: t.notes,
                  statusNorm:
                    t.status === 'approved'
                      ? ('approved' as const)
                      : t.status === 'rejected'
                      ? ('rejected' as const)
                      : ('pending' as const),
                  rejectionReason: t.rejectionReason,
                  reviewedByName: t.reviewedByName,
                  reviewedAt: t.reviewedAt,
                  createdAt: t.createdAt,
                })),
              ]
                .filter((item) => proofTypeFilter === 'all' || item.kind === proofTypeFilter)
                .filter(
                  (item) => proofStatusFilter === 'all' || item.statusNorm === proofStatusFilter
                )
                .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

              if (items.length === 0) {
                return (
                  <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                    Nenhum comprovativo ou pagamento encontrado para o filtro selecionado.
                  </div>
                );
              }

              return (
                <div className="divide-y divide-slate-200">
                  {items.map((item) => {
                    const reasonInput = proofRejectionReasons[item.uid] ?? '';
                    return (
                      <div key={item.uid} className="py-4 space-y-3">
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="px-2 py-0.5 rounded font-semibold bg-slate-100 text-slate-800">
                                {item.kindLabel}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded font-semibold ${
                                  item.statusNorm === 'approved'
                                    ? 'bg-emerald-50 text-[#0F766E] border border-emerald-200'
                                    : item.statusNorm === 'rejected'
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {item.statusNorm === 'approved'
                                  ? 'Aprovado'
                                  : item.statusNorm === 'rejected'
                                  ? 'Rejeitado'
                                  : 'Aguarda Aprovação'}
                              </span>
                              <span className="font-mono text-slate-500 tabular-nums">
                                {formatDateTimePt(item.createdAt)}
                              </span>
                            </div>

                            <p className="text-sm font-bold text-slate-900">
                              {item.userName}{' '}
                              <span className="text-xs font-medium text-slate-500">
                                ({item.userRoleLabel})
                              </span>
                            </p>
                            <p className="text-xs text-slate-700">
                              <strong>Detalhes:</strong> {item.title}
                            </p>
                            <p className="text-xs text-slate-600">
                              Método: <strong>{item.method}</strong> · Referência:{' '}
                              <span className="font-mono text-slate-900">{item.reference}</span>
                            </p>
                            {item.notes && (
                              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
                                Observação: {item.notes}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-col sm:items-end gap-2 shrink-0">
                            <p className="text-lg font-bold text-[#0F766E] tabular-nums">
                              {formatKz(item.amountKz)}
                            </p>
                            {item.proofUrl ? (
                              <button
                                type="button"
                                disabled={inspectProofLoading}
                                onClick={() =>
                                  void openInspectProof(
                                    item.proofUrl!,
                                    item.proofFileName || 'comprovativo',
                                    `${item.kindLabel} · ${item.userName}`,
                                    `${item.method} · Ref: ${item.reference} · ${formatKz(item.amountKz)}`
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>
                                  {inspectProofLoading
                                    ? 'A abrir...'
                                    : `Ver Comprovativo (${item.proofFileName || 'Anexo'})`}
                                </span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-500">
                                Pago com Saldo da Carteira (sem talão bancário)
                              </span>
                            )}
                          </div>
                        </div>

                        {item.statusNorm === 'pending' ? (
                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center gap-3">
                            <input
                              type="text"
                              value={reasonInput}
                              onChange={(e) =>
                                setProofRejectionReasons((prev) => ({
                                  ...prev,
                                  [item.uid]: e.target.value,
                                }))
                              }
                              placeholder="Motivo em caso de rejeição (ex: Comprovativo ilegível ou valor não caiu na conta)"
                              className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  requirePinConfirmation(
                                    `Aprovar ${item.kindLabel}`,
                                    `Aprovar ${item.kindLabel} de ${item.userName} no valor de ${formatKz(item.amountKz)}.`,
                                    async () => {
                                      const res =
                                        item.kind === 'order'
                                          ? await approveOrder(item.rawId)
                                          : item.kind === 'deposit'
                                          ? await approveDeposit(item.rawId)
                                          : item.kind === 'extra_yield'
                                          ? await approveExtraYield(item.rawId)
                                          : await approveTransferProof(item.rawId);
                                      notify(res.message);
                                    }
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Aprovar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const finalReason =
                                    reasonInput.trim() ||
                                    'Comprovativo não validado ou transferência bancária não confirmada.';
                                  void requirePinConfirmation(
                                    `Rejeitar ${item.kindLabel}`,
                                    `Rejeitar ${item.kindLabel} de ${item.userName} (${finalReason}).`,
                                    async () => {
                                      const res =
                                        item.kind === 'order'
                                          ? await rejectOrder(item.rawId, finalReason)
                                          : item.kind === 'deposit'
                                          ? await rejectDeposit(item.rawId, finalReason)
                                          : item.kind === 'extra_yield'
                                          ? await rejectExtraYield(item.rawId, finalReason)
                                          : await rejectTransferProof(item.rawId, finalReason);
                                      notify(res.message);
                                    }
                                  );
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Rejeitar</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500">
                            Analisado por{' '}
                            <strong className="text-slate-700">
                              {item.reviewedByName || 'Administrador Principal'}
                            </strong>
                            {item.reviewedAt ? ` em ${formatDateTimePt(item.reviewedAt)}` : ''}
                            {item.rejectionReason ? (
                              <span className="text-red-700">
                                {' '}
                                · Motivo: {item.rejectionReason}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* TAB: TOTAL EXTRA YIELDS CONTROL (MAIN ADMIN ONLY) */}
      {tab === 'extra_yields_control' && isMainAdmin && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-[#0F766E]" />
                  <h2 className="text-base font-bold text-slate-900">
                    Controlo Total de Rendimentos Extras (Funcionários, Formadores, Vendedores e Alunos)
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Autorize, pause, retome, liquide ou cancele qualquer rendimento extra na plataforma e controle se novos pedidos estão abertos. Regra: saldo mínimo de 2.000 Kz (15d +500 Kz · 30d +1.000 Kz).
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    extraYieldsEnabled
                      ? 'bg-emerald-50 text-[#0F766E] border-emerald-200'
                      : 'bg-red-50 text-red-700 border-red-200'
                  }`}
                >
                  {extraYieldsEnabled ? 'Sistema Ativo' : 'Sistema Pausado'}
                </span>
              </div>
            </div>

            {/* Global Toggle Controls */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex-1 space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  Controlo Global de Ativações de Rendimentos Extras
                </label>
                <input
                  type="text"
                  value={yieldPauseReason}
                  onChange={(e) => setYieldPauseReason(e.target.value)}
                  placeholder="Motivo apresentado se suspender novas ativações..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  requirePinConfirmation(
                    extraYieldsEnabled
                      ? 'Pausar Rendimentos Extras Globalmente'
                      : 'Ativar Rendimentos Extras Globalmente',
                    extraYieldsEnabled
                      ? 'Impedir temporariamente novos pedidos de Rendimentos Extras na plataforma.'
                      : 'Reabrir pedidos de Rendimentos Extras para utilizadores elegíveis.',
                    async () => {
                      const res = await setExtraYieldsEnabled(
                        !extraYieldsEnabled,
                        !extraYieldsEnabled ? undefined : yieldPauseReason
                      );
                      notify(res.message);
                    }
                  )
                }
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white rounded-lg shrink-0 cursor-pointer ${
                  extraYieldsEnabled
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#0F766E] hover:bg-[#0D625B]'
                }`}
              >
                {extraYieldsEnabled ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pausar Novos Pedidos</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Reativar Rendimentos Extras</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-xs font-medium text-amber-900">Pendentes de Aprovação</p>
                <p className="text-2xl font-bold text-amber-950 tabular-nums mt-1">
                  {pendingExtraYieldsCount}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs font-medium text-emerald-900">Ativos (Cativos em Curso)</p>
                <p className="text-2xl font-bold text-[#0F766E] tabular-nums mt-1">
                  {state.extraYields.filter((y) => y.status === 'active').length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-100 border border-slate-200">
                <p className="text-xs font-medium text-slate-700">Pausados pelo Admin</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {state.extraYields.filter((y) => y.status === 'paused').length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-medium text-slate-700">Já Creditados na Carteira</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {state.extraYields.filter((y) => y.status === 'matured').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Todos os Rendimentos Extras da Plataforma ({state.extraYields.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Utilizador / Cargo</th>
                    <th className="py-3 px-4">Plano / Método</th>
                    <th className="py-3 px-4 text-right">Cativo</th>
                    <th className="py-3 px-4 text-right">Acréscimo</th>
                    <th className="py-3 px-4 text-right">Retorno</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4">Comandos do Admin Principal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {state.extraYields.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Nenhum pedido de Rendimento Extra registado até ao momento.
                      </td>
                    </tr>
                  ) : (
                    state.extraYields.map((y) => {
                      const noteVal = yieldActionNotes[y.id] ?? '';
                      return (
                        <tr key={y.id} className="hover:bg-slate-50 align-top">
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900">{y.userName}</p>
                            <p className="text-[11px] font-medium text-[#0F766E]">
                              {getRoleLabel(y.userRole)}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{y.planName}</p>
                            <p className="text-[11px] text-slate-600">
                              {y.fundingMethod} · <span className="font-mono">{y.reference}</span>
                            </p>
                            {y.proofUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  void openInspectProof(
                                    y.proofUrl!,
                                    y.proofFileName || 'comprovativo-rendimento',
                                    `Comprovativo · ${y.userName}`,
                                    `${y.planName} · ${formatKz(y.principalKz)}`
                                  )
                                }
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer"
                              >
                                <Eye className="w-3 h-3" /> Ver Comprovativo
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums">
                            {formatKz(y.principalKz)}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-[#0F766E] tabular-nums">
                            +{formatKz(y.bonusKz)}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                            {formatKz(y.totalReturnKz)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {y.status === 'pending_approval' ? (
                              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                                Aguarda Aprovação
                              </span>
                            ) : y.status === 'active' ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#0F766E] border border-emerald-200 font-semibold">
                                Ativo · Vence {formatDatePt(y.maturityAt)}
                              </span>
                            ) : y.status === 'paused' ? (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300 font-semibold">
                                Pausado
                              </span>
                            ) : y.status === 'matured' ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-semibold">
                                Creditado
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-semibold">
                                {y.status === 'rejected' ? 'Rejeitado' : 'Cancelado'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 space-y-2 min-w-[230px]">
                            {y.status === 'pending_approval' ? (
                              <div className="space-y-1.5">
                                <input
                                  type="text"
                                  value={noteVal}
                                  onChange={(e) =>
                                    setYieldActionNotes((prev) => ({
                                      ...prev,
                                      [y.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Motivo se rejeitar..."
                                  className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-slate-300 rounded"
                                />
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requirePinConfirmation(
                                        'Aprovar Rendimento Extra',
                                        `Ativar rendimento extra de ${y.userName} (${formatKz(y.principalKz)} -> ${formatKz(y.totalReturnKz)}).`,
                                        async () => {
                                          const res = await approveExtraYield(y.id);
                                          notify(res.message);
                                        }
                                      )
                                    }
                                    className="px-2.5 py-1 font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded cursor-pointer"
                                  >
                                    Aprovar e Ativar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requirePinConfirmation(
                                        'Rejeitar Rendimento Extra',
                                        `Rejeitar pedido de rendimento extra de ${y.userName}.`,
                                        async () => {
                                          const res = await rejectExtraYield(
                                            y.id,
                                            noteVal.trim() ||
                                              'Pedido não autorizado pelo Administrador Principal.'
                                          );
                                          notify(res.message);
                                        }
                                      )
                                    }
                                    className="px-2.5 py-1 font-semibold text-red-700 bg-red-50 border border-red-200 rounded cursor-pointer"
                                  >
                                    Rejeitar
                                  </button>
                                </div>
                              </div>
                            ) : y.status === 'active' || y.status === 'paused' ? (
                              <div className="space-y-1.5">
                                <input
                                  type="text"
                                  value={noteVal}
                                  onChange={(e) =>
                                    setYieldActionNotes((prev) => ({
                                      ...prev,
                                      [y.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Nota administrativa (opcional)..."
                                  className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-slate-300 rounded"
                                />
                                <div className="flex flex-wrap gap-1.5">
                                  {y.status === 'active' ? (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const res = await adminManageExtraYield(
                                          y.id,
                                          'pause',
                                          noteVal
                                        );
                                        notify(res.message);
                                      }}
                                      className="px-2.5 py-1 font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded cursor-pointer"
                                    >
                                      Pausar
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const res = await adminManageExtraYield(
                                          y.id,
                                          'resume',
                                          noteVal
                                        );
                                        notify(res.message);
                                      }}
                                      className="px-2.5 py-1 font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 rounded cursor-pointer"
                                    >
                                      Retomar
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requirePinConfirmation(
                                        'Liquidar Rendimento Extra na Carteira',
                                        `Creditar ${formatKz(y.totalReturnKz)} na carteira de ${y.userName}.`,
                                        async () => {
                                          const res = await adminManageExtraYield(
                                            y.id,
                                            'settle',
                                            noteVal
                                          );
                                          notify(res.message);
                                        }
                                      )
                                    }
                                    className="px-2.5 py-1 font-semibold text-white bg-[#0F766E] rounded cursor-pointer"
                                  >
                                    Creditar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requirePinConfirmation(
                                        'Cancelar Rendimento Extra',
                                        `Cancelar o plano ${y.planName} de ${y.userName}.`,
                                        async () => {
                                          const res = await adminManageExtraYield(
                                            y.id,
                                            'cancel',
                                            noteVal || 'Cancelado pelo Administrador Principal.'
                                          );
                                          notify(res.message);
                                        }
                                      )
                                    }
                                    className="px-2.5 py-1 font-semibold text-red-700 bg-red-50 border border-red-200 rounded cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-500">
                                {y.adminNotes || y.rejectionReason || 'Concluído'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: AUXILIAR TRANSFERS & PROOFS SUBMISSION */}
      {tab === 'aux_transfers' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="space-y-1 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-[#0F766E]" />
                <h2 className="text-base font-bold text-slate-900">
                  Submeter Comprovativo de Transferência Bancária ao Administrador Principal
                </h2>
              </div>
              <p className="text-xs text-slate-600">
                Após efetuar qualquer transferência bancária ou Multicaixa (repasse administrativo ou movimento de caixa), anexe aqui o comprovativo. Ele cai diretamente no painel do Administrador Principal para análise e aprovação.
              </p>
            </div>

            <form onSubmit={handleSubmitAuxTransferProof} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Finalidade da Transferência
                  </label>
                  <select
                    value={auxCategory}
                    onChange={(e) =>
                      setAuxCategory(e.target.value as BankTransferProof['category'])
                    }
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="Repasse / Transferência Administrativa">
                      Repasse / Transferência Administrativa
                    </option>
                    <option value="Depósito / Transferência Geral">
                      Depósito / Transferência Geral
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Valor Transferido (Kz)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={auxAmount}
                    onChange={(e) => setAuxAmount(e.target.value.replace(/[^\d]/g, '').slice(0, 9))}
                    placeholder="Ex: 25000"
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Método Bancário
                  </label>
                  <select
                    value={auxMethod}
                    onChange={(e) =>
                      setAuxMethod(e.target.value as BankTransferProof['method'])
                    }
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="Transferência Bancária IBAN">Transferência Bancária IBAN</option>
                    <option value="Multicaixa Express">Multicaixa Express</option>
                    <option value="Depósito Presencial / Comprovativo">
                      Depósito Presencial / Comprovativo
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Referência / Talão
                  </label>
                  <input
                    type="text"
                    required
                    value={auxReference}
                    onChange={(e) => setAuxReference(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Observações (opcional)
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={auxNotes}
                  onChange={(e) => setAuxNotes(e.target.value)}
                  placeholder="Ex: Transferência referente a fecho diário ou depósito de caixa"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <ReceiptProofUploader
                  ownerId={currentUser.id}
                  proofUrl={auxProofUrl}
                  proofFileName={auxProofFileName}
                  onChange={({ proofUrl: nextUrl, proofFileName: nextName }) => {
                    setAuxProofUrl(nextUrl);
                    setAuxProofFileName(nextName);
                  }}
                  label="Comprovativo da Transferência (Obrigatório)"
                  helperText="Anexe a foto ou PDF do comprovativo. Será enviado diretamente ao Administrador Principal."
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={auxBusy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>
                    {auxBusy
                      ? 'A enviar...'
                      : 'Enviar Comprovativo ao Administrador Principal'}
                  </span>
                </button>
              </div>
            </form>

            {(() => {
              const mySubmittedProofs = state.transferProofs.filter(
                (t) => t.userId === currentUser.id
              );
              if (mySubmittedProofs.length === 0) return null;
              return (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                    <h3 className="text-xs font-bold text-slate-900">
                      Meus Comprovativos Submetidos ({mySubmittedProofs.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                          <th className="py-2.5 px-3">Referência</th>
                          <th className="py-2.5 px-3">Finalidade / Método</th>
                          <th className="py-2.5 px-3">Data</th>
                          <th className="py-2.5 px-3">Estado</th>
                          <th className="py-2.5 px-3 text-right">Valor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {mySubmittedProofs.map((t) => (
                          <tr key={t.id}>
                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                              {t.reference}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {t.category} · {t.method}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500 tabular-nums">
                              {formatDateTimePt(t.createdAt)}
                            </td>
                            <td className="py-2.5 px-3">
                              {t.status === 'approved' ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#0F766E] border border-emerald-200 font-semibold">
                                  Aprovado
                                </span>
                              ) : t.status === 'rejected' ? (
                                <div>
                                  <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-semibold">
                                    Rejeitado
                                  </span>
                                  {t.rejectionReason && (
                                    <span className="block text-[11px] text-red-700 mt-0.5">
                                      {t.rejectionReason}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                                  Aguarda Adm. Principal
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-[#0F766E] tabular-nums">
                              {formatKz(t.amountKz)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>

          <WalletPhase2Card
            availableBalanceKz={getCreatorFinancials(currentUser.id).availableBalanceKz}
            initialSection="deposit"
          />
        </div>
      )}

      {/* TAB: BOOKS */}
      {tab === 'books' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Inspeção e Aprovação de Livros Publicados
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Abra a capa e pré-visualize o PDF/ficheiro de qualquer livro para verificar a qualidade antes de aprovar ou manter à venda.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={bookSearch}
                  onChange={(e) => setBookSearch(e.target.value)}
                  placeholder="Procurar livro, autor..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E] w-48"
                />
              </div>
              <select
                value={bookStatusFilter}
                onChange={(e) =>
                  setBookStatusFilter(e.target.value as typeof bookStatusFilter)
                }
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="all">Todos ({state.books.length})</option>
                <option value="pending_approval">Pendentes ({pendingBooksCount})</option>
                <option value="published">Publicados</option>
                <option value="rejected">Rejeitados</option>
                <option value="archived">Arquivados</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Capa / Livro</th>
                  <th className="py-3 px-4">Vendedor</th>
                  <th className="py-3 px-4">Qualidade do Ficheiro</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Preço</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {state.books
                  .filter((b) => {
                    if (bookStatusFilter !== 'all' && b.status !== bookStatusFilter) return false;
                    const q = bookSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      b.title.toLowerCase().includes(q) ||
                      b.author.toLowerCase().includes(q) ||
                      b.sellerName.toLowerCase().includes(q)
                    );
                  })
                  .map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <button
                            type="button"
                            onClick={() => setInspectBookId(b.id)}
                            className="w-12 h-16 rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer"
                            title="Inspecionar capa e ficheiro do livro"
                          >
                            <SmartImage
                              src={b.imageUrl}
                              alt={b.title}
                              title={b.title}
                              kind="book"
                              className="w-full h-full object-cover"
                            />
                          </button>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setInspectBookId(b.id)}
                              className="font-medium text-slate-900 hover:text-[#0F766E] text-left cursor-pointer block truncate max-w-[240px]"
                            >
                              {b.title}
                            </button>
                            <p className="text-xs text-slate-500">Autor: {b.author}</p>
                            <p className="text-[11px] text-slate-400">{b.format}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{b.sellerName}</td>
                      <td className="py-3 px-4 text-xs">
                        {b.fileUrl ? (
                          <button
                            type="button"
                            onClick={() => setInspectBookId(b.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-[#0F766E] hover:bg-emerald-100 cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            <span className="truncate max-w-[160px]">
                              {b.fileName || 'PDF'}
                              {b.fileSizeBytes
                                ? ` · ${formatBytesReadable(b.fileSizeBytes)}`
                                : ''}
                            </span>
                          </button>
                        ) : b.format !== 'Físico (Entrega)' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700">
                            Sem ficheiro anexado
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">Livro Físico</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        {b.status === 'published' ? (
                          <span className="text-[#0F766E]">Publicado</span>
                        ) : b.status === 'pending_approval' ? (
                          <span className="text-amber-700">Aguarda Aprovação</span>
                        ) : b.status === 'rejected' ? (
                          <span className="text-red-700">Rejeitado</span>
                        ) : (
                          <span className="text-slate-500">Arquivado</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">
                        {formatKz(b.priceKz)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setInspectBookId(b.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspecionar Livro</span>
                          </button>
                          {isMainAdmin ? (
                            <>
                              {b.status !== 'published' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await setBookStatus(b.id, 'published');
                                    notify(
                                      res.ok
                                        ? `Livro "${b.title}" aprovado e publicado.`
                                        : res.message
                                    );
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold bg-[#0F766E] text-white rounded-lg cursor-pointer"
                                >
                                  Aprovar
                                </button>
                              )}
                              {b.status === 'pending_approval' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await setBookStatus(b.id, 'rejected');
                                    notify(res.message);
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 rounded-lg cursor-pointer"
                                >
                                  Rejeitar
                                </button>
                              )}
                              {b.status === 'published' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await setBookStatus(b.id, 'archived');
                                    notify(res.message);
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg cursor-pointer"
                                >
                                  Arquivar
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-500">
                              {b.status === 'pending_approval'
                                ? 'Aguarda Adm. Principal'
                                : 'Controlo Adm. Principal'}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const runDeleteBook = async () => {
                                const res = await deleteBook(
                                  b.id,
                                  'Remoção administrativa de livro.'
                                );
                                notify(res.message);
                              };
                              if (isMainAdmin) {
                                void requirePinConfirmation(
                                  'Remover Livro da Plataforma',
                                  `Apagar permanentemente o livro "${b.title}".`,
                                  runDeleteBook
                                );
                              } else {
                                void runDeleteBook();
                              }
                            }}
                            aria-label="Remover livro"
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: VIRTUAL ROOMS */}
      {tab === 'virtual_rooms' && (
        <div className="space-y-4">
          {isMainAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <h3 className="text-sm font-bold text-slate-900">
                  Taxas da Sala Virtual para Formadores (100% Plataforma)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Defina quanto cada formador paga para ativar o pacote de uma nova Sala Virtual e
                  quanto paga por cada aula dada ao vivo. Além destas taxas, a plataforma retém{' '}
                  <strong>20% de comissão</strong> em cada aluno inscrito.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3 shrink-0">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Pacote da Sala (Kz)
                  </label>
                  <input
                    type="number"
                    min={500}
                    value={
                      vrPkgFeeDraft ||
                      String(
                        platformStatus.virtualRoomPackageFeeKz ??
                          DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ
                      )
                    }
                    onChange={(e) => setVrPkgFeeDraft(e.target.value)}
                    className="w-32 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Por Aula Ao Vivo (Kz)
                  </label>
                  <input
                    type="number"
                    min={500}
                    value={
                      vrClassFeeDraft ||
                      String(
                        platformStatus.virtualRoomClassFeeKz ?? DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ
                      )
                    }
                    onChange={(e) => setVrClassFeeDraft(e.target.value)}
                    className="w-32 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <button
                  type="button"
                  disabled={vrFeeSaving}
                  onClick={async () => {
                    const pkgVal = Number(
                      vrPkgFeeDraft ||
                        platformStatus.virtualRoomPackageFeeKz ||
                        DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ
                    );
                    const classVal = Number(
                      vrClassFeeDraft ||
                        platformStatus.virtualRoomClassFeeKz ||
                        DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ
                    );
                    setVrFeeSaving(true);
                    const res = await updateVirtualRoomFees(pkgVal, classVal);
                    setVrFeeSaving(false);
                    notify(res.message);
                    if (res.ok) {
                      setVrPkgFeeDraft('');
                      setVrClassFeeDraft('');
                    }
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {vrFeeSaving ? 'A guardar...' : 'Guardar Taxas'}
                </button>
              </div>
            </div>
          )}

          {/* Summary strip for Principal Admin inspection */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-[11px] text-slate-500">Total de Salas</p>
              <p className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                {state.virtualRooms.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-[11px] text-slate-500">Ao Vivo Agora</p>
              <p className="text-xl font-bold text-red-700 tabular-nums mt-0.5">
                {state.virtualRooms.filter((r) => r.isLive).length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-[11px] text-slate-500">Aguardam Aprovação</p>
              <p className="text-xl font-bold text-amber-700 tabular-nums mt-0.5">
                {pendingVirtualRoomsCount}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-[11px] text-slate-500">Comissões Salas (20%)</p>
              <p className="text-xl font-bold text-[#0F766E] tabular-nums mt-0.5">
                {formatKz(
                  state.orders
                    .filter((o) => o.itemType === 'virtual_room' && o.status === 'confirmed')
                    .reduce((acc, o) => acc + o.platformCommissionKz, 0)
                )}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Gestão e Inspeção de Salas Virtuais Pagas
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Como Administrador Principal, entre em <strong>qualquer sala virtual</strong> criada por formadores para inspecionar a aula ao vivo, o chat único e os materiais de apoio.
                </p>
              </div>
              {!isMainAdmin && (
                <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                  Modo consulta (aprovação exclusiva do Administrador Principal)
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Sala Virtual</th>
                    <th className="py-3 px-4">Formador</th>
                    <th className="py-3 px-4">Pacote Formador</th>
                    <th className="py-3 px-4">Créditos / Dadas</th>
                    <th className="py-3 px-4">Alunos / Valor</th>
                    <th className="py-3 px-4">Comissão (20%)</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {state.virtualRooms.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                        Nenhuma sala virtual submetida até ao momento.
                      </td>
                    </tr>
                  ) : (
                    state.virtualRooms.map((room) => {
                      const enrolledCount = state.virtualRoomAccess.filter(
                        (a) => a.roomId === room.id
                      ).length;
                      const roomCommissionKz = state.orders
                        .filter(
                          (o) =>
                            o.itemType === 'virtual_room' &&
                            o.itemId === room.id &&
                            o.status === 'confirmed'
                        )
                        .reduce((acc, o) => acc + o.platformCommissionKz, 0);
                      const isInstructorPaid = room.instructorPaid !== false;

                      return (
                        <tr key={room.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">{room.title}</span>
                              {room.isLive && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                                  AO VIVO
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500">
                              {room.category} · {room.scheduleLabel}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700">
                            {room.instructorName}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                isInstructorPaid
                                  ? 'bg-emerald-50 text-[#0F766E] border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {isInstructorPaid ? 'Pago' : 'Pendente'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 tabular-nums">
                            <strong>{room.paidClassCredits ?? 0}</strong> /{' '}
                            {room.classesConducted ?? 0}
                          </td>
                          <td className="py-3 px-4 text-xs tabular-nums">
                            <span className="font-bold text-[#0F766E]">
                              {formatKz(room.priceKz)}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {enrolledCount} aluno(s)
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-slate-900 tabular-nums">
                            {formatKz(roomCommissionKz)}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {room.status === 'published' ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-[#0F766E] border border-emerald-200">
                                Publicada
                              </span>
                          ) : room.status === 'pending_approval' ? (
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              Pendente
                            </span>
                          ) : room.status === 'rejected' ? (
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                              Rejeitada
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              Arquivada
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                            {onOpenVirtualRoom && (
                              <button
                                type="button"
                                onClick={() => onOpenVirtualRoom(room.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{room.isLive ? 'Inspecionar Ao Vivo' : 'Entrar e Inspecionar'}</span>
                              </button>
                            )}
                            {isMainAdmin && room.status !== 'published' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await setVirtualRoomStatus(room.id, 'published');
                                  notify(res.message);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                              >
                                Aprovar e Publicar
                              </button>
                            )}
                            {isMainAdmin && room.status === 'pending_approval' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await setVirtualRoomStatus(room.id, 'rejected');
                                  notify(res.message);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                              >
                                Rejeitar
                              </button>
                            )}
                            {isMainAdmin && room.status === 'published' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await setVirtualRoomStatus(room.id, 'archived');
                                  notify(res.message);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                              >
                                Arquivar
                              </button>
                            )}
                            {isMainAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  const runDeleteRoom = async () => {
                                    const res = await deleteVirtualRoom(room.id);
                                    notify(res.message);
                                  };
                                  if (currentUser.secondPassword) {
                                    void requirePinConfirmation(
                                      'Remover Sala Virtual',
                                      `Remover permanentemente a sala virtual "${room.title}".`,
                                      runDeleteRoom
                                    );
                                  } else {
                                    void runDeleteRoom();
                                  }
                                }}
                                aria-label="Remover sala virtual"
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      )}

      {/* TAB: FINANCE & PAYOUTS */}
      {tab === 'finance' && (
        <div className="space-y-6">
          {/* Official Platform Bank Accounts & Support Line */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-[#0F766E]" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Contas Bancárias Oficiais da Plataforma
                  </h2>
                  <p className="text-xs text-slate-600">
                    Titular oficial: <strong className="text-slate-900">{OFFICIAL_BANK_ACCOUNTS.accountHolder}</strong>
                  </p>
                </div>
              </div>
              <a
                href={`https://wa.me/${OFFICIAL_PLATFORM_PHONE_RAW}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors self-start sm:self-auto"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Oficial: {OFFICIAL_PLATFORM_PHONE}</span>
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {OFFICIAL_BANK_ACCOUNTS.accounts.map((acc) => (
                <div
                  key={acc.shortName}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5"
                >
                  <p className="text-sm font-bold text-slate-900">{acc.bank}</p>
                  <div className="flex items-center justify-between gap-2 text-xs bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <span className="text-slate-600">
                      Conta: <strong className="font-mono text-slate-900">{acc.accountNumber}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(acc.accountNumber, `adm-acc-${acc.shortName}`)}
                      className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline cursor-pointer shrink-0"
                    >
                      {copiedField === `adm-acc-${acc.shortName}` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <span className="text-slate-600 truncate">
                      IBAN: <strong className="font-mono text-slate-900">{acc.iban}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(acc.iban, `adm-iban-${acc.shortName}`)}
                      className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline cursor-pointer shrink-0"
                    >
                      {copiedField === `adm-iban-${acc.shortName}` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Payout Registration Form */}
          <form
            onSubmit={handleRecordPayout}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              Registar e Confirmar Pagamento a Formador / Vendedor
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Formador / Vendedor
                </label>
                <select
                  value={effectivePayoutRecipientId}
                  onChange={(e) => setPayoutRecipientId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {creators.length === 0 ? (
                    <option value="">Sem formadores/vendedores registados</option>
                  ) : (
                    creators.map((c) => {
                      const fin = getCreatorFinancials(c.id);
                      return (
                        <option key={c.id} value={c.id}>
                          {c.name} (Saldo: {formatKz(fin.availableBalanceKz)})
                        </option>
                      );
                    })
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Valor a Pagar (Kz)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  placeholder="Ex: 15000"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Método</label>
                <input
                  type="text"
                  required
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Referência Comprovativo
                </label>
                <input
                  type="text"
                  value={payoutRef}
                  onChange={(e) => setPayoutRef(e.target.value)}
                  placeholder="LIQ-2026-..."
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
            >
              {isMainAdmin
                ? 'Confirmar Liquidação'
                : 'Submeter Pedido de Liquidação ao Admin Principal'}
            </button>
          </form>

          {/* All Orders & 20% Commission Ledger */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Compras Registadas e Comissões (20% KLASSORA / 80% Criador)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Referência</th>
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4">Comprador</th>
                    <th className="py-3 px-4">Criador</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Bruto</th>
                    <th className="py-3 px-4 text-right">Comissão 20%</th>
                    <th className="py-3 px-4 text-right">Líquido 80%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {state.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">
                        {o.paymentReference}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{o.itemTitle}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{o.buyerName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{o.sellerName}</td>
                      <td className="py-3 px-4 text-xs">
                        {o.status === 'confirmed' ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#0F766E] border border-emerald-200 font-semibold">
                            Aprovado
                          </span>
                        ) : o.status === 'rejected' ? (
                          <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-semibold">
                            Rejeitado
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => isMainAdmin && setTab('bank_proofs')}
                            className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold cursor-pointer"
                          >
                            Aguarda Admin
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {formatKz(o.grossAmountKz)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#0F766E] tabular-nums">
                        {formatKz(o.platformCommissionKz)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {formatKz(o.sellerNetKz)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Wallet Deposits Ledger */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Depósitos na Carteira KLASSORA (Alunos e Formadores)
              </h3>
              <span className="text-xs font-semibold text-[#0F766E] tabular-nums">
                Total Depositado:{' '}
                {formatKz(
                  state.deposits
                    .filter((d) => d.status === 'confirmed')
                    .reduce((acc, d) => acc + d.amountKz, 0)
                )}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Referência</th>
                    <th className="py-3 px-4">Utilizador</th>
                    <th className="py-3 px-4">Método</th>
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4 text-right">Depositado</th>
                    <th className="py-3 px-4 text-right">Saldo Após</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {state.deposits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Nenhum depósito registado na carteira até ao momento.
                      </td>
                    </tr>
                  ) : (
                    state.deposits.map((dep) => (
                      <tr key={dep.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">
                          {dep.reference}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{dep.userName}</td>
                        <td className="py-3 px-4 text-xs text-slate-600">{dep.method}</td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">
                          {formatDateTimePt(dep.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#0F766E] tabular-nums">
                          +{formatKz(dep.amountKz)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatKz(dep.balanceAfterKz)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Rendimentos Extras Ledger */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Rendimentos Extras (Valores Cativos e Acréscimos)
              </h3>
              <span className="text-xs font-semibold text-amber-800 tabular-nums">
                Cativo Ativo:{' '}
                {formatKz(
                  state.extraYields
                    .filter((y) => y.status === 'active')
                    .reduce((acc, y) => acc + y.principalKz, 0)
                )}{' '}
                · Creditado:{' '}
                {formatKz(
                  state.extraYields
                    .filter((y) => y.status === 'matured')
                    .reduce((acc, y) => acc + y.totalReturnKz, 0)
                )}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Utilizador / Plano</th>
                    <th className="py-3 px-4">Pagamento</th>
                    <th className="py-3 px-4">Vencimento</th>
                    <th className="py-3 px-4 text-right">Cativado</th>
                    <th className="py-3 px-4 text-right">Acréscimo</th>
                    <th className="py-3 px-4 text-right">Total Carteira</th>
                    <th className="py-3 px-4">Estado / Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {state.extraYields.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        Nenhuma aplicação em Rendimentos Extras registada até ao momento.
                      </td>
                    </tr>
                  ) : (
                    state.extraYields.map((y) => (
                      <tr key={y.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-900 block">{y.userName}</span>
                          <span className="text-xs text-slate-500">
                            {y.planName} · {y.reference}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{y.fundingMethod}</td>
                        <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                          {formatDatePt(y.maturityAt)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatKz(y.principalKz)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#0F766E] tabular-nums">
                          +{formatKz(y.bonusKz)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                          {formatKz(y.totalReturnKz)}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {y.status === 'matured' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 text-[#0F766E] border border-emerald-200 font-semibold">
                              Creditado na Carteira
                            </span>
                          ) : y.status === 'pending_approval' ? (
                            <button
                              type="button"
                              onClick={() => isMainAdmin && setTab('extra_yields_control')}
                              className="inline-flex items-center px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold cursor-pointer"
                            >
                              Aguarda Aprovação
                            </button>
                          ) : y.status === 'rejected' || y.status === 'cancelled' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 font-semibold">
                              {y.status === 'rejected' ? 'Rejeitado' : 'Cancelado'}
                            </span>
                          ) : isMainAdmin && (y.status === 'active' || y.status === 'paused') ? (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await settleExtraYield(y.id);
                                notify(res.message);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-md cursor-pointer"
                            >
                              Creditar na Carteira
                            </button>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                              {y.status === 'paused' ? 'Pausado' : 'Cativo em Curso'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-amber-950">
                Taxas Administrativas de Levantamento (20%)
              </h3>
              <p className="text-xs text-amber-900">
                Já ocorreram <strong className="tabular-nums">{totalWithdrawalCount}</strong> levantamento(s) com desconto automático de 20%, somando{' '}
                <strong className="tabular-nums">{formatKz(totalWithdrawalFeesKz)}</strong> em taxas administrativas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('withdrawal_fees')}
              className="px-4 py-2 text-xs font-semibold text-white bg-amber-800 hover:bg-amber-900 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Abrir Painel de Taxas ({totalWithdrawalCount})
            </button>
          </div>
        </div>
      )}

      {/* TAB: WITHDRAWAL ADMINISTRATIVE FEES (20%) */}
      {tab === 'withdrawal_fees' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-[#0F766E]" />
                  <h2 className="text-base font-bold text-slate-900">
                    Painel de Taxas Administrativas de Levantamento (20%)
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Controlo automático de todos os levantamentos efetuados por alunos, formadores e vendedores na plataforma, com registo da taxa administrativa de 20% descontada e do saldo restante de cada conta.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#0F766E] bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg self-start sm:self-auto">
                Regra Automática: 20% por levantamento
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <p className="text-xs font-medium text-amber-900">
                  Quantas Taxas Adm. Já Houve
                </p>
                <p className="text-2xl font-bold text-amber-950 tabular-nums mt-1">
                  {totalWithdrawalCount}
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Levantamentos com taxa de 20%
                </p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs font-medium text-emerald-900">
                  Total Arrecadado em Taxas (20%)
                </p>
                <p className="text-2xl font-bold text-[#0F766E] tabular-nums mt-1">
                  {formatKz(totalWithdrawalFeesKz)}
                </p>
                <p className="text-xs text-emerald-800 mt-0.5">Receita administrativa automática</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Valor Bruto Solicitado</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatKz(totalWithdrawalGrossKz)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Total movimentado pelos utilizadores</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">Valor Líquido Entregue (80%)</p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                  {formatKz(totalWithdrawalNetKz)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Após desconto de 20%</p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Registo Completo de Taxas de Levantamento ({totalWithdrawalCount})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Referência</th>
                    <th className="py-3 px-4">Utilizador / Perfil</th>
                    <th className="py-3 px-4">Método / Destino</th>
                    <th className="py-3 px-4">Data / Hora</th>
                    <th className="py-3 px-4 text-right">Saldo Antes</th>
                    <th className="py-3 px-4 text-right">Levantado</th>
                    <th className="py-3 px-4 text-right">Taxa Adm. (20%)</th>
                    <th className="py-3 px-4 text-right">Líquido (80%)</th>
                    <th className="py-3 px-4 text-right">Saldo Restante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {state.withdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-500">
                        Ainda não houve nenhum levantamento efetuado pelos utilizadores. Quando um aluno, formador ou vendedor levantar saldo, a taxa administrativa de 20% aparecerá automaticamente aqui.
                      </td>
                    </tr>
                  ) : (
                    state.withdrawals.map((w) => (
                      <tr key={w.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {w.reference}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 text-xs">{w.userName}</p>
                          <p className="text-[11px] text-slate-500">{getRoleLabel(w.userRole)}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          <span className="font-medium text-slate-900">{w.method}</span>
                          <span className="block font-mono text-[11px] text-slate-500">
                            {w.destination}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTimePt(w.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right text-xs text-slate-600 tabular-nums">
                          {formatKz(w.balanceBeforeKz)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatKz(w.grossAmountKz)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-amber-800 tabular-nums">
                          {formatKz(w.adminFeeKz)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#0F766E] tabular-nums">
                          {formatKz(w.netAmountKz)}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-slate-800 tabular-nums">
                          {formatKz(w.remainingBalanceKz)}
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

      {/* TAB: DISCIPLINE */}
      {tab === 'discipline' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleIssueWarning}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              Aplicar Regra Disciplinar a Formador
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Formador</label>
              <select
                value={effectiveWarnInstructorId}
                onChange={(e) => setWarnInstructorId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {instructors.length === 0 ? (
                  <option value="">Sem formadores registados</option>
                ) : (
                  instructors.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nível da Infração
              </label>
              <select
                value={warnLevel}
                onChange={(e) => setWarnLevel(Number(e.target.value) as 1 | 2)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value={1}>1.ª Infração — Advertência Formal (Confirmação Digital)</option>
                <option value={2}>2.ª Infração — Penalização Financeira sobre Saldo</option>
              </select>
            </div>
            {warnLevel === 2 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Valor da Penalização (Kz)
                </label>
                <input
                  type="number"
                  min={500}
                  required
                  value={warnPenalty}
                  onChange={(e) => setWarnPenalty(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fundamentação / Motivo
              </label>
              <textarea
                rows={3}
                required
                value={warnReason}
                onChange={(e) => setWarnReason(e.target.value)}
                placeholder="Descreva a infração conforme os termos aceites..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer"
            >
              {warnLevel === 2 && !isMainAdmin
                ? 'Submeter Penalização ao Admin Principal'
                : 'Registar Medida Disciplinar'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Histórico Completo de Advertências e Penalizações
            </h3>
            <div className="divide-y divide-slate-200">
              {state.warnings.map((w) => (
                <div key={w.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-900">
                      {w.instructorName} · {w.infractionLevel}.ª Infração
                    </span>
                    <span className="tabular-nums">{formatDatePt(w.createdAt)}</span>
                  </div>
                  <p className="text-sm text-slate-700">{w.reason}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                    {w.penaltyAmountKz > 0 && (
                      <span className="font-semibold text-red-700 tabular-nums">
                        Penalização: -{formatKz(w.penaltyAmountKz)}
                      </span>
                    )}
                    <span className={w.acknowledgedByInstructor ? 'text-[#0F766E]' : 'text-amber-700'}>
                      {w.acknowledgedByInstructor
                        ? `Confirmada digitalmente em ${formatDatePt(w.acknowledgedAt || '')}`
                        : 'Aguarda confirmação digital do formador'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ADMIN CHANGE REQUESTS (Aux Admin -> Main Admin) */}
      {tab === 'requests' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              Pedidos de Alteração Administrativa
            </h2>
            <p className="text-xs text-slate-600">
              Alterações críticas submetidas por administradores auxiliares exigem aprovação do
              Administrador Principal antes de serem executadas.
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {state.adminRequests.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Nenhum pedido de alteração registado.
              </p>
            ) : (
              state.adminRequests.map((req) => (
                <div
                  key={req.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500">
                      Solicitado por <strong>{req.requestedByName}</strong> ·{' '}
                      <span className="tabular-nums">{formatDateTimePt(req.createdAt)}</span>
                    </p>
                    <p className="text-sm font-semibold text-slate-900">{req.targetLabel}</p>
                    <p className="text-xs text-slate-600">{req.justification}</p>
                    {req.status !== 'pending' && (
                      <p className="text-xs font-medium text-slate-500">
                        Decisão: {req.status === 'approved' ? 'Aprovado' : 'Rejeitado'} por{' '}
                        {req.reviewedByName}
                      </p>
                    )}
                  </div>

                  {req.status === 'pending' ? (
                    isMainAdmin ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            requirePinConfirmation(
                              'Aprovar Pedido Administrativo',
                              `Executar pedido "${req.targetLabel}" submetido por ${req.requestedByName}.`,
                              async () => {
                                const res = await resolveAdminChangeRequest(req.id, 'approved');
                                notify(res.message);
                              }
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Aprovar e Executar</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await resolveAdminChangeRequest(req.id, 'rejected');
                            notify(res.message);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Rejeitar</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-amber-700 whitespace-nowrap">
                        Aguarda Admin Principal
                      </span>
                    )
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                        req.status === 'approved' ? 'text-[#0F766E]' : 'text-red-700'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{req.status === 'approved' ? 'Executado' : 'Rejeitado'}</span>
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: COMPLAINTS */}
      {tab === 'complaints' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Denúncias e Reclamações</h2>
          <div className="divide-y divide-slate-200">
            {state.complaints.map((cmp) => (
              <div
                key={cmp.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>Por: {cmp.reporterName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDatePt(cmp.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-800">
                      {cmp.status === 'open'
                        ? 'Aberta'
                        : cmp.status === 'in_review'
                        ? 'Em Análise'
                        : 'Resolvida'}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{cmp.targetTitle}</p>
                  <p className="text-sm text-slate-600">{cmp.description}</p>
                  {cmp.adminNotes && (
                    <p className="text-xs text-[#0F766E]">Nota administrativa: {cmp.adminNotes}</p>
                  )}
                </div>

                {cmp.status !== 'resolved' && (
                  <div className="flex items-center gap-2 shrink-0">
                    {cmp.status === 'open' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateComplaintStatus(
                            cmp.id,
                            'in_review',
                            'Em verificação pela equipa administrativa.'
                          );
                          notify(res.ok ? 'Ocorrência marcada em análise.' : res.message);
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        Analisar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateComplaintStatus(
                          cmp.id,
                          'resolved',
                          'Caso resolvido e verificado pela administração.'
                        );
                        notify(res.ok ? 'Reclamação marcada como resolvida.' : res.message);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg cursor-pointer"
                    >
                      Marcar Resolvida
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: CERTIFICATES */}
      {tab === 'certificates' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Certificados Digitais Emitidos ({state.certificates.length})
              </h2>
              <p className="text-xs text-slate-500">
                Emitidos automaticamente ao concluir cursos ou criados e enviados diretamente pelo Administrador Principal.
              </p>
            </div>
            {isMainAdmin && (
              <button
                type="button"
                onClick={() => openCreateCertModal()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer self-start sm:self-auto"
              >
                <Award className="w-4 h-4" />
                <span>Criar Certificado</span>
              </button>
            )}
          </div>

          {state.certificates.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Ainda não existem certificados emitidos na plataforma.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Destinatário</th>
                    <th className="py-3 px-4">Curso / Formação</th>
                    <th className="py-3 px-4">Emissor / Formador</th>
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {state.certificates.map((cert) => (
                    <tr key={cert.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs font-mono font-semibold text-[#0F766E] whitespace-nowrap">
                        {cert.verificationCode}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{cert.studentName}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {cert.courseTitle}
                        <span className="block text-slate-400">{cert.totalHours} hora(s)</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{cert.instructorName}</td>
                      <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDatePt(cert.issuedAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewCert(cert)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                          >
                            Ver / Imprimir
                          </button>
                          {isMainAdmin && (
                            <button
                              type="button"
                              aria-label="Remover certificado"
                              onClick={() =>
                                requirePinConfirmation(
                                  'Remover Certificado Emitido',
                                  `Apagar o certificado ${cert.verificationCode} de ${cert.studentName}.`,
                                  async () => {
                                    const res = await deleteCertificate(cert.id);
                                    notify(res.message);
                                  }
                                )
                              }
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: TENTATIVA DE GOLPE */}
      {tab === 'fraud' && isMainAdmin && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-red-700" />
                  <h2 className="text-base font-bold text-slate-900">
                    Tentativa de Golpe e Suspensões Automáticas
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Quando um utilizador erra a palavra-passe 2 vezes consecutivas, a conta é suspensa automaticamente. Comprove primeiro a identidade do titular antes de liberar o funcionamento normal.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center shrink-0">
                <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200">
                  <p className="text-base font-bold text-red-700 tabular-nums">
                    {state.fraudAttempts.filter((f) => f.status === 'pending_review').length}
                  </p>
                  <p className="text-[11px] text-red-900">Pendentes</p>
                </div>
                <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="text-base font-bold text-[#0F766E] tabular-nums">
                    {state.fraudAttempts.filter((f) => f.status === 'verified_released').length}
                  </p>
                  <p className="text-[11px] text-emerald-900">Liberadas</p>
                </div>
                <div className="px-3 py-2 rounded-lg bg-slate-100 border border-slate-200">
                  <p className="text-base font-bold text-slate-800 tabular-nums">
                    {state.fraudAttempts.filter((f) => f.status === 'confirmed_fraud').length}
                  </p>
                  <p className="text-[11px] text-slate-700">Bloqueadas</p>
                </div>
              </div>
            </div>

            {state.fraudAttempts.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <ShieldCheck className="w-8 h-8 text-[#0F766E] mx-auto" />
                <p className="text-sm font-semibold text-slate-900">
                  Nenhuma tentativa de golpe registada
                </p>
                <p className="text-xs text-slate-500">
                  Se algum utilizador errar a palavra-passe 2 vezes seguidas, a conta será bloqueada e aparecerá aqui para verificação.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {state.fraudAttempts.map((item) => {
                  const notesVal = fraudNotesMap[item.id] ?? '';
                  const isChecked = Boolean(fraudVerifiedCheckMap[item.id]);
                  const cleanDigits = (item.userPhone || '').replace(/\D/g, '');
                  const targetUser = state.users.find((u) => u.id === item.userId);
                  return (
                    <div key={item.id} className="py-5 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`px-2 py-0.5 font-semibold rounded ${
                                item.status === 'pending_review'
                                  ? 'bg-red-100 text-red-800'
                                  : item.status === 'verified_released'
                                  ? 'bg-emerald-100 text-[#0F766E]'
                                  : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {item.status === 'pending_review'
                                ? 'Suspensa · Aguarda Comprovação'
                                : item.status === 'verified_released'
                                ? 'Titular Comprovado · Conta Liberada'
                                : 'Golpe Confirmado · Suspensa'}
                            </span>
                            <span className="font-mono text-slate-500 tabular-nums">
                              {formatDateTimePt(item.createdAt)}
                            </span>
                            <span className="text-slate-500">
                              · {item.attemptCount} erros consecutivos
                            </span>
                          </div>

                          <p className="text-base font-bold text-slate-900">
                            {item.userName}{' '}
                            <span className="text-xs font-medium text-slate-500">
                              ({getRoleLabel(item.userRole)})
                            </span>
                          </p>
                          <p className="text-xs text-slate-600">
                            Telefone:{' '}
                            <strong className="font-mono text-slate-900">
                              {item.userPhone || 'Não informado'}
                            </strong>{' '}
                            · E-mail:{' '}
                            <strong className="text-slate-900">
                              {item.userEmail || 'Não informado'}
                            </strong>
                            {targetUser && (
                              <>
                                {' '}
                                · Estado atual:{' '}
                                <strong
                                  className={
                                    targetUser.status === 'active'
                                      ? 'text-[#0F766E]'
                                      : 'text-red-700'
                                  }
                                >
                                  {targetUser.status === 'active' ? 'Ativa' : 'Suspensa'}
                                </strong>
                              </>
                            )}
                          </p>
                          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                            Ocorrência: {item.context}
                          </p>
                        </div>

                        {cleanDigits.length >= 9 && (
                          <a
                            href={`https://wa.me/${cleanDigits}?text=${encodeURIComponent(
                              `Olá ${item.userName}, aqui é o Administrador Principal da KLASSORA. Detetámos 2 erros de palavra-passe na sua conta. Para comprovarmos que é o titular e liberar o acesso, confirme o seu nome completo e dados da conta.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg shrink-0 self-start"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Contactar Titular (WhatsApp)</span>
                          </a>
                        )}
                      </div>

                      {item.status === 'pending_review' ? (
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                          <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) =>
                                setFraudVerifiedCheckMap((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.checked,
                                }))
                              }
                              className="mt-0.5 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                            />
                            <span>
                              <strong>Comprovação de Titularidade:</strong> Confirmo que verifiquei a
                              identidade do utilizador (telefone, e-mail, documento ou histórico) e
                              trata-se do verdadeiro titular da conta.
                            </span>
                          </label>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Registo da Comprovação / Observação do Administrador Principal
                            </label>
                            <input
                              type="text"
                              value={notesVal}
                              onChange={(e) =>
                                setFraudNotesMap((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder="Ex.: Titular ligou pelo número registado e confirmou dados pessoais e compras."
                              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              disabled={!isChecked || notesVal.trim().length < 5}
                              onClick={() =>
                                requirePinConfirmation(
                                  'Comprovar Titular e Liberar Conta',
                                  `Liberar a funcionalidade normal da conta de ${item.userName} após comprovação.`,
                                  async () => {
                                    const res = await resolveFraudAttempt(
                                      item.id,
                                      'verified_released',
                                      notesVal
                                    );
                                    notify(res.message);
                                  }
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Comprovar Titular e Liberar Conta</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                requirePinConfirmation(
                                  'Confirmar Tentativa de Golpe',
                                  `Manter a conta de ${item.userName} suspensa por tentativa de golpe.`,
                                  async () => {
                                    const res = await resolveFraudAttempt(
                                      item.id,
                                      'confirmed_fraud',
                                      notesVal || 'Titularidade não comprovada; conta mantida suspensa.'
                                    );
                                    notify(res.message);
                                  }
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Confirmar Golpe (Manter Suspensa)</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                          <p>
                            <strong>Analisado por:</strong> {item.reviewedByName || 'Administrador Principal'}{' '}
                            {item.reviewedAt && (
                              <span className="text-slate-500">
                                em {formatDateTimePt(item.reviewedAt)}
                              </span>
                            )}
                          </p>
                          {item.verificationNotes && (
                            <p>
                              <strong>Nota de verificação:</strong> {item.verificationNotes}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: AUDIT LOGS */}
      {tab === 'logs' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              Atividades Recentes e Histórico de Alterações Administrativas
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Data / Hora</th>
                  <th className="py-3 px-4">Utilizador</th>
                  <th className="py-3 px-4">Ação</th>
                  <th className="py-3 px-4">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {state.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTimePt(log.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-900">
                      {log.actorName}
                      <span className="block text-slate-500">{getRoleLabel(log.actorRole)}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#0F766E] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create & Send Certificate Modal (Principal Admin) */}
      {isMainAdmin && showCertModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-cert-modal-title"
          onClick={() => setShowCertModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0F766E] flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="create-cert-modal-title" className="text-base font-bold text-slate-900">
                    Criar e Enviar Certificado
                  </h2>
                  <p className="text-xs text-slate-500">
                    Preencha os dados do certificado e envie diretamente para a conta do utilizador.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setShowCertModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCertificate} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Utilizador Destinatário
                </label>
                <select
                  required
                  value={certRecipientId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setCertRecipientId(nextId);
                    const found = state.users.find((u) => u.id === nextId);
                    if (found) setCertStudentName(found.name);
                  }}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                >
                  {state.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {getRoleLabel(u.role)} ({u.email || u.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome Completo no Certificado
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={certStudentName}
                  onChange={(e) => setCertStudentName(e.target.value)}
                  placeholder="Nome completo do aluno / participante"
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Curso / Formação
                </label>
                <select
                  value={certCourseId}
                  onChange={(e) => handleCertCourseChange(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                >
                  {state.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                  <option value="custom">Formação / Certificado Personalizado (escrever título)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Título que Aparece no Certificado
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={certCourseTitle}
                  onChange={(e) => setCertCourseTitle(e.target.value)}
                  placeholder="Ex: Formação em Empreendedorismo e Gestão Digital"
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Formador / Entidade Emissora
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={certInstructorName}
                    onChange={(e) => setCertInstructorName(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Carga Horária (horas)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={10000}
                    value={certTotalHours}
                    onChange={(e) => setCertTotalHours(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Código de Verificação
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={64}
                    value={certCode}
                    onChange={(e) => setCertCode(e.target.value)}
                    className="flex-1 px-3 py-2.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                  <button
                    type="button"
                    onClick={() => setCertCode(generateVerificationCode())}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Gerar</span>
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={certNotifyUser}
                  onChange={(e) => setCertNotifyUser(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                />
                <span>Enviar aviso automático por mensagem interna para o utilizador</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCertModal(false)}
                  className="px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={certSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>{certSubmitting ? 'A enviar...' : 'Criar e Enviar Certificado'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewCert && (
        <CertificateModal certificate={previewCert} onClose={() => setPreviewCert(null)} />
      )}

      {/* Invite Modal for Principal Admin */}
      {isMainAdmin && showInviteModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-modal-title"
          onClick={() => setShowInviteModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0F766E] flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="invite-modal-title" className="text-base font-bold text-slate-900">
                    Convidar para a KLASSORA
                  </h2>
                  <p className="text-xs text-slate-500">
                    Copie o link oficial do site ou o convite completo para enviar a quem solicitou.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setShowInviteModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              {/* Official Link */}
              <div className="space-y-2">
                <label
                  htmlFor="platform-invite-link"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#0F766E]" />
                  Link oficial da plataforma
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="platform-invite-link"
                    type="text"
                    readOnly
                    value={platformInviteUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 px-3 py-2.5 text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F766E]"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(platformInviteUrl, 'link')}
                    className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 ${
                      copiedField === 'link'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#0F766E] hover:bg-[#0D625B] text-white'
                    }`}
                  >
                    {copiedField === 'link' ? (
                      <>
                        <Check className="w-4 h-4" />
                        Link Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copiar Link
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Ready-to-send invitation message */}
              <div className="space-y-2">
                <label
                  htmlFor="platform-invite-message"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Mensagem pronta para enviar (WhatsApp / SMS)
                </label>
                <textarea
                  id="platform-invite-message"
                  readOnly
                  rows={5}
                  value={inviteMessage}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full px-3 py-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg resize-none focus:outline-none focus:border-[#0F766E]"
                />
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(inviteMessage, 'message')}
                    className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      copiedField === 'message'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
                    }`}
                  >
                    {copiedField === 'message' ? (
                      <>
                        <Check className="w-4 h-4" />
                        Convite Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copiar Convite Completo
                      </>
                    )}
                  </button>

                  {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      Partilhar
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <PlatformQRCode
                  value={platformInviteUrl}
                  size={86}
                  alt="Código QR Oficial da KLASSORA"
                  downloadFileName="KLASSORA-Convite-QR.png"
                  className="shrink-0"
                />
                <div className="space-y-1 text-xs text-slate-600">
                  <p className="font-bold text-slate-900">Código QR Direto para a Página Inicial</p>
                  <p>
                    Quem apontar a câmara do telemóvel para este QR abre diretamente a página inicial
                    da KLASSORA. WhatsApp oficial:{' '}
                    <strong className="font-mono text-slate-900">{OFFICIAL_PLATFORM_PHONE}</strong>.
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                Quem receber este link ou ler o código QR abre diretamente a página inicial da
                KLASSORA em <strong>https://klassora.vercel.app</strong> e pode instalar o
                aplicativo no telemóvel ou entrar com a sua conta Google.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Security / 2nd Password Configuration (Principal Admin) */}
      {showSecurityModal && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="security-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0F766E]" />
                <h2 id="security-modal-title" className="text-base font-bold text-slate-900">
                  Segurança da Conta Principal
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSecurityModal(false)}
                aria-label="Fechar janela de segurança"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSecurityPin} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                A 2.ª palavra-passe funciona como um PIN pessoal cifrado. Sempre que tentar promover administradores auxiliares, emitir certificados, confirmar pagamentos ou apagar registos, a plataforma pede esta confirmação antes de executar.
              </p>

              {hasSecondPassword && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    2.ª Palavra-Passe Atual
                  </label>
                  <input
                    type="password"
                    autoFocus
                    value={secCurrentPin}
                    onChange={(e) => setSecCurrentPin(e.target.value)}
                    placeholder="Introduza o PIN atual"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {hasSecondPassword ? 'Nova 2.ª Palavra-Passe (mínimo 4 dígitos/caracteres)' : 'Definir 2.ª Palavra-Passe (mínimo 4 dígitos/caracteres)'}
                </label>
                <input
                  type="password"
                  autoFocus={!hasSecondPassword}
                  value={secNewPin}
                  onChange={(e) => setSecNewPin(e.target.value)}
                  placeholder="Ex.: PIN secreto pessoal"
                  minLength={4}
                  maxLength={64}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirmar 2.ª Palavra-Passe
                </label>
                <input
                  type="password"
                  value={secConfirmPin}
                  onChange={(e) => setSecConfirmPin(e.target.value)}
                  placeholder="Repita a 2.ª palavra-passe"
                  minLength={4}
                  maxLength={64}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  required
                />
              </div>

              {secError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {secError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSecurityModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={secSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{secSaving ? 'A guardar...' : 'Guardar 2.ª Senha'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: 2nd Password Confirmation Prompt for Critical Actions */}
      {pendingProtectedAction && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-pin-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0F766E]" />
                <h2 id="confirm-pin-modal-title" className="text-base font-bold text-slate-900">
                  Confirmação de Segurança
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingProtectedAction(null)}
                aria-label="Cancelar confirmação"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmProtectedAction} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-xs font-bold text-slate-900">{pendingProtectedAction.label}</p>
                <p className="text-xs text-slate-600">{pendingProtectedAction.details}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Introduza a sua 2.ª Palavra-Passe (PIN)
                </label>
                <input
                  type="password"
                  autoFocus
                  value={pinPromptValue}
                  onChange={(e) => setPinPromptValue(e.target.value)}
                  placeholder="Digite o seu PIN de administrador principal"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  required
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberUnlock}
                  onChange={(e) => setRememberUnlock(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                />
                <span>Manter desbloqueado por 10 minutos nesta sessão</span>
              </label>

              {pinPromptError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {pinPromptError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingProtectedAction(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={pinVerifying}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{pinVerifying ? 'A verificar...' : 'Confirmar e Executar'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Neutralize Platform Confirmation */}
      {isMainAdmin && showNeutralizeModal && (
        <div
          className="fixed inset-0 z-[55] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="neutralize-modal-title"
          onClick={() => setShowNeutralizeModal(false)}
        >
          <div
            className="bg-white border border-red-200 rounded-2xl shadow-xl max-w-md w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-red-100 flex items-center justify-between bg-red-50">
              <div className="flex items-center gap-2">
                <ShieldOff className="w-4 h-4 text-red-700" />
                <h2 id="neutralize-modal-title" className="text-base font-bold text-red-950">
                  Neutralizar Plataforma Inteira
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNeutralizeModal(false)}
                aria-label="Fechar janela"
                className="p-1.5 text-red-700 hover:bg-red-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setShowNeutralizeModal(false);
                void requirePinConfirmation(
                  'Neutralizar Plataforma Inteira',
                  `Suspender imediatamente toda a plataforma para visitantes e utilizadores. Motivo: ${neutralizeReason}`,
                  async () => {
                    setNeutralizeBusy(true);
                    const res = await setPlatformNeutralized(true, neutralizeReason);
                    setNeutralizeBusy(false);
                    notify(res.message);
                  }
                );
              }}
              className="p-6 space-y-4"
            >
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                Ao ativar este comando, todos os alunos, formadores, vendedores, administradores auxiliares e visitantes serão bloqueados imediatamente. Apenas o <strong>Administrador Principal</strong> continuará com acesso para poder clicar em <strong>Ligar Plataforma de Volta</strong>.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Motivo / Comunicado a apresentar na tela
                </label>
                <textarea
                  rows={3}
                  required
                  value={neutralizeReason}
                  onChange={(e) => setNeutralizeReason(e.target.value)}
                  maxLength={500}
                  placeholder="Explique o motivo da paragem temporária..."
                  className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-red-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNeutralizeModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={neutralizeBusy || neutralizeReason.trim().length < 5}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  <span>{neutralizeBusy ? 'A neutralizar...' : 'Neutralizar Agora'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Inspect Uploaded Transfer Proof */}
      {inspectProofModal && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeInspectProofModal}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {inspectProofModal.title}
                </h3>
                <p className="text-xs text-slate-500 truncate">{inspectProofModal.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={closeInspectProofModal}
                aria-label="Fechar pré-visualização"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {inspectProofModal.contentType.includes('pdf') ||
              inspectProofModal.fileName.toLowerCase().endsWith('.pdf') ? (
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-3">
                  <FileText className="w-10 h-10 text-[#0F766E] mx-auto" />
                  <p className="text-sm font-semibold text-slate-900">
                    {inspectProofModal.fileName}
                  </p>
                  <p className="text-xs text-slate-600">
                    Ficheiro PDF do comprovativo bancário pronto para transferência e verificação.
                  </p>
                  <a
                    href={inspectProofModal.objectUrl}
                    download={inspectProofModal.fileName}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg"
                  >
                    Descarregar PDF do Comprovativo
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  <img
                    src={inspectProofModal.objectUrl}
                    alt={inspectProofModal.fileName}
                    className="w-full max-h-[65vh] object-contain rounded-xl border border-slate-200 bg-slate-50"
                  />
                  <div className="flex justify-end">
                    <a
                      href={inspectProofModal.objectUrl}
                      download={inspectProofModal.fileName}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F766E] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg"
                    >
                      Descarregar Comprovativo ({inspectProofModal.fileName})
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Modal: Course & Video Quality Inspector */}
      {inspectCourseId && (() => {
        const target = state.courses.find((c) => c.id === inspectCourseId);
        if (!target) return null;
        return (
          <AdminCourseVideoInspectorModal
            course={target}
            isMainAdmin={isMainAdmin}
            onClose={() => setInspectCourseId(null)}
            onOpenCoursePage={() => {
              setInspectCourseId(null);
              onOpenCourse(target.id);
            }}
            onSetStatus={async (nextStatus) => {
              const res = await setCourseStatus(target.id, nextStatus);
              notify(
                res.ok
                  ? `Estado do curso "${target.title}" atualizado.`
                  : res.message
              );
            }}
          />
        );
      })()}

      {/* Modal: Book Quality Inspector */}
      {inspectBookId && (() => {
        const target = state.books.find((b) => b.id === inspectBookId);
        if (!target) return null;
        return (
          <AdminBookQualityInspectorModal
            book={target}
            isMainAdmin={isMainAdmin}
            onClose={() => setInspectBookId(null)}
            onSetStatus={async (nextStatus) => {
              const res = await setBookStatus(target.id, nextStatus);
              notify(
                res.ok
                  ? `Estado do livro "${target.title}" atualizado.`
                  : res.message
              );
            }}
          />
        );
      })()}
    </div>
  );
};
