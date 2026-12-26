import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_MAIN_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestorePermissionError,
  isTransientFirestoreError,
} from '../firebase';
import {
  DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ,
  DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ,
  EXTRA_YIELD_MIN_BALANCE_KZ,
  EXTRA_YIELD_PLANS,
  INITIAL_PLATFORM_STATE,
  WITHDRAWAL_ADMIN_FEE_RATE,
} from '../data/seedData';
import {
  AdminChangeRequest,
  AdminRequestType,
  AuditLog,
  BankTransferProof,
  Book,
  BookStatus,
  Certificate,
  Complaint,
  Course,
  CourseModule,
  CourseStatus,
  DepositRecord,
  Enrollment,
  ExtraYieldPlanId,
  ExtraYieldRecord,
  FraudAttempt,
  FraudAttemptStatus,
  InstructorWarning,
  InternalMessage,
  Lesson,
  Order,
  PayoutRecord,
  PlatformSettings,
  PlatformState,
  User,
  UserRole,
  VirtualRoom,
  VirtualRoomAccess,
  VirtualRoomStatus,
  WithdrawalRecord,
} from '../types';
import {
  generateId,
  generateVerificationCode,
  getCourseTotalLessons,
  getCourseTotalMinutes,
  getRoleLabel,
} from '../utils/format';

export interface CreatorFinancialSummary {
  grossSalesKz: number;
  platformCommissionKz: number;
  netEarnedKz: number;
  depositedKz: number;
  walletSpentKz: number;
  lockedYieldKz: number;
  maturedYieldReturnKz: number;
  maturedYieldBonusKz: number;
  penaltiesKz: number;
  paidOutKz: number;
  withdrawnGrossKz: number;
  availableBalanceKz: number;
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

interface PlatformContextValue {
  state: PlatformState;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  currentUser: User | null;
  needsOnboarding: boolean;
  needsPasswordUnlock: boolean;
  suspendedNotice: string | null;
  isMainAdminBootstrapped: boolean;
  signInWithGoogle: () => Promise<ActionResult>;
  registerWithPhone: (payload: {
    name: string;
    username: string;
    phone: string;
    password: string;
    confirmPassword: string;
    role: 'student' | 'instructor' | 'seller';
    termsAccepted: boolean;
  }) => Promise<ActionResult>;
  loginWithPhone: (payload: {
    phone: string;
    password: string;
  }) => Promise<ActionResult>;
  completeRegistration: (payload: {
    name: string;
    phone: string;
    email?: string;
    role: 'student' | 'instructor' | 'seller' | 'main_admin';
    termsAccepted: boolean;
    bio?: string;
    secondPassword?: string;
  }) => Promise<ActionResult>;
  logout: () => Promise<void>;
  updateProfile: (updates: { name: string; phone: string; bio: string }) => Promise<ActionResult>;
  updateSecondPassword: (secondPassword: string, currentPin?: string) => Promise<ActionResult>;
  verifySecondPassword: (pin: string) => Promise<boolean>;
  verifyUserPasswordWithStrike: (
    pin: string,
    contextLabel: string
  ) => Promise<{ ok: boolean; attemptsRemaining: number; suspended: boolean; message: string }>;
  unlockSessionWithPassword: (
    pin: string
  ) => Promise<{ ok: boolean; attemptsRemaining: number; suspended: boolean; message: string }>;

  // Courses & Lessons
  createCourse: (payload: {
    title: string;
    category: string;
    description: string;
    priceKz: number;
    imageUrl: string;
    initialModuleTitle: string;
    initialLesson: Omit<Lesson, 'id'>;
    initialLessons?: Omit<Lesson, 'id'>[];
  }) => Promise<ActionResult & { courseId?: string }>;
  updateCourse: (
    courseId: string,
    updates: Partial<Pick<Course, 'title' | 'category' | 'description' | 'priceKz' | 'imageUrl'>>
  ) => Promise<ActionResult>;
  setCourseStatus: (courseId: string, status: CourseStatus) => Promise<ActionResult>;
  deleteCourse: (courseId: string, justification?: string) => Promise<ActionResult>;
  addModuleToCourse: (courseId: string, title: string) => Promise<ActionResult>;
  addLessonToModule: (
    courseId: string,
    moduleId: string,
    lesson: Omit<Lesson, 'id'>
  ) => Promise<ActionResult>;
  addLessonsBatchToModule: (
    courseId: string,
    moduleId: string,
    lessons: Omit<Lesson, 'id'>[]
  ) => Promise<ActionResult>;
  updateLessonInModule: (
    courseId: string,
    moduleId: string,
    lessonId: string,
    updates: Omit<Lesson, 'id'>
  ) => Promise<ActionResult>;
  deleteLessonFromModule: (
    courseId: string,
    moduleId: string,
    lessonId: string
  ) => Promise<ActionResult>;

  // Books
  createBook: (payload: {
    title: string;
    author: string;
    category: string;
    description: string;
    priceKz: number;
    format: Book['format'];
    stock: number;
    imageUrl: string;
    fileUrl?: string;
    fileName?: string;
    fileSizeBytes?: number;
  }) => Promise<ActionResult>;
  updateBook: (
    bookId: string,
    updates: Partial<
      Pick<
        Book,
        | 'title'
        | 'author'
        | 'category'
        | 'description'
        | 'priceKz'
        | 'format'
        | 'stock'
        | 'imageUrl'
        | 'fileUrl'
        | 'fileName'
        | 'fileSizeBytes'
      >
    >
  ) => Promise<ActionResult>;
  setBookStatus: (bookId: string, status: BookStatus) => Promise<ActionResult>;
  deleteBook: (bookId: string, justification?: string) => Promise<ActionResult>;

  // Virtual Rooms (Paid Live Rooms)
  createVirtualRoom: (payload: {
    title: string;
    category: string;
    description: string;
    priceKz: number;
    scheduleLabel: string;
    courseId?: string;
  }) => Promise<ActionResult & { roomId?: string }>;
  setVirtualRoomStatus: (roomId: string, status: VirtualRoomStatus) => Promise<ActionResult>;
  toggleVirtualRoomLive: (roomId: string, isLive: boolean) => Promise<ActionResult>;
  deleteVirtualRoom: (roomId: string) => Promise<ActionResult>;
  purchaseVirtualRoom: (
    roomId: string,
    paymentMethod: string,
    paymentReference: string,
    proof?: { proofUrl?: string; proofFileName?: string }
  ) => Promise<ActionResult>;
  payVirtualRoomPackageFee: (
    roomId: string,
    paymentMethod: string,
    paymentReference: string,
    proof?: { proofUrl?: string; proofFileName?: string }
  ) => Promise<ActionResult>;
  payVirtualRoomClassFee: (
    roomId: string,
    paymentMethod: string,
    paymentReference: string,
    proof?: { proofUrl?: string; proofFileName?: string }
  ) => Promise<ActionResult>;
  updateVirtualRoomFees: (
    packageFeeKz: number,
    perClassFeeKz: number
  ) => Promise<ActionResult>;
  updateVirtualRoomPrice: (
    roomId: string,
    priceKz: number
  ) => Promise<ActionResult>;
  hasVirtualRoomAccess: (roomId: string, userId?: string) => boolean;

  // Commerce & Learning
  purchaseCourse: (
    courseId: string,
    paymentMethod: string,
    paymentReference: string,
    proof?: { proofUrl?: string; proofFileName?: string }
  ) => Promise<ActionResult>;
  purchaseBook: (
    bookId: string,
    paymentMethod: string,
    paymentReference: string,
    proof?: { proofUrl?: string; proofFileName?: string }
  ) => Promise<ActionResult>;
  approveOrder: (orderId: string) => Promise<ActionResult>;
  rejectOrder: (orderId: string, reason: string) => Promise<ActionResult>;
  hasPendingOrder: (
    itemType: 'course' | 'book' | 'virtual_room' | 'virtual_room_fee' | 'virtual_room_class_fee',
    itemId: string,
    buyerId?: string
  ) => boolean;
  toggleLessonComplete: (courseId: string, lessonId: string) => Promise<ActionResult>;
  getEnrollment: (courseId: string, studentId?: string) => Enrollment | undefined;
  isEnrolled: (courseId: string, studentId?: string) => boolean;
  hasPurchasedBook: (bookId: string, buyerId?: string) => boolean;

  // Financials & Discipline
  getCreatorFinancials: (userId: string) => CreatorFinancialSummary;
  issueWarning: (payload: {
    instructorId: string;
    infractionLevel: 1 | 2;
    reason: string;
    penaltyAmountKz: number;
  }) => Promise<ActionResult>;
  acknowledgeWarning: (warningId: string) => Promise<ActionResult>;
  recordPayout: (payload: {
    recipientId: string;
    amountKz: number;
    method: string;
    reference: string;
  }) => Promise<ActionResult>;
  requestWithdrawal: (payload: {
    amountKz: number;
    method: WithdrawalRecord['method'];
    destination: string;
  }) => Promise<ActionResult & { withdrawal?: WithdrawalRecord }>;
  createDeposit: (payload: {
    amountKz: number;
    method: DepositRecord['method'];
    reference: string;
    proofUrl: string;
    proofFileName: string;
    notes?: string;
  }) => Promise<ActionResult & { deposit?: DepositRecord }>;
  approveDeposit: (depositId: string) => Promise<ActionResult>;
  rejectDeposit: (depositId: string, reason: string) => Promise<ActionResult>;
  createExtraYield: (payload: {
    planId: ExtraYieldPlanId;
    principalKz: number;
    fundingMethod: ExtraYieldRecord['fundingMethod'];
    reference?: string;
    proofUrl?: string;
    proofFileName?: string;
    notes?: string;
  }) => Promise<ActionResult & { extraYield?: ExtraYieldRecord }>;
  approveExtraYield: (yieldId: string) => Promise<ActionResult>;
  rejectExtraYield: (yieldId: string, reason: string) => Promise<ActionResult>;
  adminManageExtraYield: (
    yieldId: string,
    action: 'pause' | 'resume' | 'settle' | 'cancel',
    notes?: string
  ) => Promise<ActionResult>;
  settleExtraYield: (yieldId: string) => Promise<ActionResult>;
  setExtraYieldsEnabled: (enabled: boolean, reason?: string) => Promise<ActionResult>;
  submitTransferProof: (payload: {
    category: BankTransferProof['category'];
    amountKz: number;
    method: BankTransferProof['method'];
    reference: string;
    proofUrl: string;
    proofFileName: string;
    notes?: string;
  }) => Promise<ActionResult & { transferProof?: BankTransferProof }>;
  approveTransferProof: (proofId: string) => Promise<ActionResult>;
  rejectTransferProof: (proofId: string, reason: string) => Promise<ActionResult>;

  // Admin Governance & Users
  setUserAccountStatus: (
    userId: string,
    status: 'active' | 'suspended',
    reason?: string
  ) => Promise<ActionResult>;
  setUserRole: (userId: string, role: UserRole) => Promise<ActionResult>;
  issueAdminCertificate: (payload: {
    recipientId: string;
    studentName: string;
    courseId?: string;
    courseTitle: string;
    instructorName: string;
    totalHours: number;
    verificationCode?: string;
    sendNotificationMessage?: boolean;
  }) => Promise<ActionResult & { certificateId?: string }>;
  deleteCertificate: (certificateId: string) => Promise<ActionResult>;
  resolveAdminChangeRequest: (
    requestId: string,
    decision: 'approved' | 'rejected'
  ) => Promise<ActionResult>;
  resolveFraudAttempt: (
    attemptId: string,
    decision: 'verified_released' | 'confirmed_fraud',
    verificationNotes: string
  ) => Promise<ActionResult>;
  platformStatus: PlatformSettings;
  setPlatformNeutralized: (neutralized: boolean, reason?: string) => Promise<ActionResult>;
  seedInitialCatalog: () => Promise<ActionResult>;

  // Messages & Complaints
  sendMessage: (payload: {
    recipientId: string;
    subject: string;
    body: string;
  }) => Promise<ActionResult>;
  markMessageRead: (messageId: string) => Promise<void>;
  submitComplaint: (payload: {
    targetType: Complaint['targetType'];
    targetTitle: string;
    description: string;
  }) => Promise<ActionResult>;
  updateComplaintStatus: (
    complaintId: string,
    status: Complaint['status'],
    adminNotes?: string
  ) => Promise<ActionResult>;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

const EMPTY_STATE: PlatformState = {
  users: [],
  courses: [],
  books: [],
  virtualRooms: [],
  virtualRoomAccess: [],
  orders: [],
  enrollments: [],
  certificates: [],
  warnings: [],
  payouts: [],
  withdrawals: [],
  deposits: [],
  extraYields: [],
  transferProofs: [],
  messages: [],
  complaints: [],
  adminRequests: [],
  auditLogs: [],
  fraudAttempts: [],
};

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function clampStr(val: string | undefined, max: number): string {
  const s = (val || '').trim();
  return s.length > max ? s.slice(0, max) : s;
}

function normalizePhoneE164(raw: string): string | null {
  let cleaned = raw.replace(/[\s\-().]/g, '');
  if (!cleaned) return null;
  if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.slice(2);
  } else if (cleaned.startsWith('244') && cleaned.length === 12) {
    cleaned = '+' + cleaned;
  } else if (/^0(9\d{8})$/.test(cleaned)) {
    cleaned = '+244' + cleaned.slice(1);
  } else if (!cleaned.startsWith('+') && /^9\d{8}$/.test(cleaned)) {
    cleaned = '+244' + cleaned;
  } else if (!cleaned.startsWith('+')) {
    cleaned = '+' + cleaned;
  }
  return /^\+[1-9]\d{7,14}$/.test(cleaned) ? cleaned : null;
}

function mapPhoneAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'O login por telefone sem código precisa que o provedor "Email/Password" esteja ativado na Consola Firebase (Authentication > Sign-in method > Email/Password > Ativar). Sem isso ativo no Firebase, apenas a Conta Google entra diretamente.';
    case 'auth/unauthorized-domain': {
      const currentHost =
        typeof window !== 'undefined' && window.location.hostname
          ? window.location.hostname
          : 'klassora.vercel.app';
      return `Domínio "${currentHost}" não autorizado no Firebase Authentication. Adicione "${currentHost}" em Firebase Console > Authentication > Settings > Authorized domains.`;
    }
    case 'auth/email-already-in-use':
      return 'Este número de telefone já possui uma conta registada. Use a opção "Entrar" acima para aceder à sua conta.';
    case 'auth/invalid-email':
      return 'Número de telefone inválido. Use 9 dígitos de Angola (ex: 923 000 000) ou formato internacional (+244...).';
    case 'auth/weak-password':
      return 'A palavra-passe deve ter pelo menos 6 caracteres.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Número de telefone ou palavra-passe incorretos. Verifique os dados ou clique em "Criar Conta".';
    case 'auth/network-request-failed':
      return 'Falha de ligação à internet ao contactar o Firebase. Verifique a sua rede e tente novamente.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
    case 'permission-denied':
      return 'Permissão recusada ao gravar o perfil no Firestore. Verifique os dados preenchidos ou tente novamente.';
    default:
      if (err instanceof Error && err.message.includes('permission-denied')) {
        return 'Permissão recusada ao gravar o perfil no Firestore. Verifique se todos os campos são válidos.';
      }
      return err instanceof Error ? err.message : 'Não foi possível concluir o acesso com telefone.';
  }
}

function mergeById<T extends { id: string }>(...lists: T[][]): T[] {
  const map = new Map<string, T>();
  for (const list of lists) {
    for (const item of list) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userDocChecked, setUserDocChecked] = useState(false);
  const [suspendedNotice, setSuspendedNotice] = useState<string | null>(null);
  const [sessionPwdUnlocked, setSessionPwdUnlocked] = useState(false);
  const [registrationInProgress, setRegistrationInProgress] = useState(false);

  // Cloud state slices
  const [publicCourses, setPublicCourses] = useState<Course[]>([]);
  const [myCourses, setMyCourses] = useState<Course[]>([]);
  const [publicBooks, setPublicBooks] = useState<Book[]>([]);
  const [myBooks, setMyBooks] = useState<Book[]>([]);
  const [publicVirtualRooms, setPublicVirtualRooms] = useState<VirtualRoom[]>([]);
  const [myVirtualRooms, setMyVirtualRooms] = useState<VirtualRoom[]>([]);
  const [studentRoomAccess, setStudentRoomAccess] = useState<VirtualRoomAccess[]>([]);
  const [instructorRoomAccess, setInstructorRoomAccess] = useState<VirtualRoomAccess[]>([]);
  const [publicDirectory, setPublicDirectory] = useState<User[]>([]);
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [buyerOrders, setBuyerOrders] = useState<Order[]>([]);
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);
  const [studentEnrollments, setStudentEnrollments] = useState<Enrollment[]>([]);
  const [instructorEnrollments, setInstructorEnrollments] = useState<Enrollment[]>([]);
  const [studentCertificates, setStudentCertificates] = useState<Certificate[]>([]);
  const [instructorCertificates, setInstructorCertificates] = useState<Certificate[]>([]);
  const [warnings, setWarnings] = useState<InstructorWarning[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [extraYields, setExtraYields] = useState<ExtraYieldRecord[]>([]);
  const [transferProofs, setTransferProofs] = useState<BankTransferProof[]>([]);
  const settlingYieldIdsRef = useRef<Set<string>>(new Set());
  const [sentMessages, setSentMessages] = useState<InternalMessage[]>([]);
  const [receivedMessages, setReceivedMessages] = useState<InternalMessage[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [adminRequests, setAdminRequests] = useState<AdminChangeRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [fraudAttempts, setFraudAttempts] = useState<FraudAttempt[]>([]);
  const [platformStatus, setPlatformStatus] = useState<PlatformSettings>({
    id: 'global',
    isNeutralized: false,
    extraYieldsEnabled: true,
    updatedAt: '',
  });
  const [fatalListenerError, setFatalListenerError] = useState<Error | null>(null);

  if (fatalListenerError) {
    throw fatalListenerError;
  }

  const handleSnapshotError = useCallback(
    (
      err: unknown,
      operationType: OperationType,
      path: string | null,
      requiresAuth = true
    ) => {
      if (requiresAuth && !auth.currentUser) return;
      if (isTransientFirestoreError(err)) return;
      if (isFirestorePermissionError(err)) {
        try {
          handleFirestoreError(err, operationType, path);
        } catch (wrappedErr) {
          setFatalListenerError(
            wrappedErr instanceof Error ? wrappedErr : new Error(String(wrappedErr))
          );
        }
      }
    },
    []
  );

  const handleMutationError = useCallback(
    (
      err: unknown,
      operationType: OperationType,
      path: string | null,
      fallbackMessage: string
    ): ActionResult => {
      if (!auth.currentUser) {
        return { ok: false, message: 'Sessão encerrada. Inicie sessão novamente.' };
      }
      if (isTransientFirestoreError(err)) {
        return {
          ok: false,
          message: 'Sem ligação estável ao servidor. Verifique a sua internet e tente novamente.',
        };
      }
      if (isFirestorePermissionError(err)) {
        try {
          handleFirestoreError(err, operationType, path);
        } catch {
          // Structured error logged for diagnostics without crashing event callers
        }
        return {
          ok: false,
          message:
            'Operação não autorizada pelas regras de segurança ou dados inválidos. Verifique os campos e tente novamente.',
        };
      }
      const msg = err instanceof Error && err.message ? err.message : fallbackMessage;
      return { ok: false, message: msg };
    },
    []
  );

  // 1. Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setCurrentUser(null);
        setUserDocChecked(true);
      } else {
        setUserDocChecked(false);
      }
    });
    return () => unsub();
  }, []);

  // 2. Public Published Catalog Listeners (Courses & Books)
  useEffect(() => {
    const qCourses = query(collection(db, 'courses'), where('status', '==', 'published'));
    const unsubCourses = onSnapshot(
      qCourses,
      (snap) => {
        const items: Course[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as Course),
            id: d.id,
            createdAt: toIso(data.createdAt),
            updatedAt: toIso(data.updatedAt),
          };
        });
        setPublicCourses(items);
      },
      (err) => handleSnapshotError(err, OperationType.LIST, 'courses', false)
    );

    const qBooks = query(collection(db, 'books'), where('status', '==', 'published'));
    const unsubBooks = onSnapshot(
      qBooks,
      (snap) => {
        const items: Book[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as Book),
            id: d.id,
            createdAt: toIso(data.createdAt),
          };
        });
        setPublicBooks(items);
      },
      (err) => handleSnapshotError(err, OperationType.LIST, 'books', false)
    );

    const unsubPlatformSettings = onSnapshot(
      doc(db, 'platformSettings', 'global'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPlatformStatus({
            id: snap.id,
            isNeutralized: Boolean(data.isNeutralized),
            neutralizedReason: data.neutralizedReason ? String(data.neutralizedReason) : undefined,
            neutralizedById: data.neutralizedById ? String(data.neutralizedById) : undefined,
            neutralizedByName: data.neutralizedByName ? String(data.neutralizedByName) : undefined,
            neutralizedAt: data.neutralizedAt ? toIso(data.neutralizedAt) : undefined,
            reactivatedByName: data.reactivatedByName ? String(data.reactivatedByName) : undefined,
            reactivatedAt: data.reactivatedAt ? toIso(data.reactivatedAt) : undefined,
            extraYieldsEnabled: data.extraYieldsEnabled !== false,
            extraYieldsPausedReason: data.extraYieldsPausedReason
              ? String(data.extraYieldsPausedReason)
              : undefined,
            virtualRoomPackageFeeKz:
              typeof data.virtualRoomPackageFeeKz === 'number'
                ? data.virtualRoomPackageFeeKz
                : DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ,
            virtualRoomClassFeeKz:
              typeof data.virtualRoomClassFeeKz === 'number'
                ? data.virtualRoomClassFeeKz
                : DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ,
            updatedAt: toIso(data.updatedAt),
          });
        } else {
          setPlatformStatus({
            id: 'global',
            isNeutralized: false,
            extraYieldsEnabled: true,
            virtualRoomPackageFeeKz: DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ,
            virtualRoomClassFeeKz: DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ,
            updatedAt: '',
          });
        }
      },
      (err) => handleSnapshotError(err, OperationType.GET, 'platformSettings/global', false)
    );

    const qVirtualRooms = query(collection(db, 'virtualRooms'), where('status', '==', 'published'));
    const unsubVirtualRooms = onSnapshot(
      qVirtualRooms,
      (snap) => {
        const items: VirtualRoom[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as VirtualRoom),
            id: d.id,
            isLive: Boolean(data.isLive),
            instructorPaid:
              data.instructorPaid === undefined ? true : Boolean(data.instructorPaid),
            instructorPaidAt: data.instructorPaidAt ? toIso(data.instructorPaidAt) : undefined,
            paidClassCredits:
              typeof data.paidClassCredits === 'number' ? data.paidClassCredits : 0,
            classesConducted:
              typeof data.classesConducted === 'number' ? data.classesConducted : 0,
            createdAt: toIso(data.createdAt),
            updatedAt: toIso(data.updatedAt),
          };
        });
        setPublicVirtualRooms(items);
      },
      (err) => handleSnapshotError(err, OperationType.LIST, 'virtualRooms', false)
    );

    return () => {
      unsubCourses();
      unsubBooks();
      unsubVirtualRooms();
      unsubPlatformSettings();
    };
  }, []);

  // 3. Current User Profile Listener
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const userRef = doc(db, 'users', firebaseUser.uid);
    const unsub = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const u: User = {
            id: snap.id,
            name: String(data.name || ''),
            username: data.username ? String(data.username) : undefined,
            email: String(data.email || ''),
            phone: String(data.phone || ''),
            secondPassword: data.secondPassword ? String(data.secondPassword) : undefined,
            role: data.role as UserRole,
            status: data.status as User['status'],
            suspensionReason: data.suspensionReason ? String(data.suspensionReason) : undefined,
            bio: data.bio ? String(data.bio) : undefined,
            termsAccepted: Boolean(data.termsAccepted),
            termsAcceptedAt: toIso(data.termsAcceptedAt),
            createdAt: toIso(data.createdAt),
            updatedAt: toIso(data.updatedAt),
          };
          if (u.status === 'suspended') {
            setSuspendedNotice(
              `A sua conta está suspensa pela administração. Motivo: ${
                u.suspensionReason || 'Violação dos termos da plataforma.'
              }`
            );
            setSessionPwdUnlocked(false);
            setCurrentUser(null);
          } else {
            setSuspendedNotice(null);
            let unlocked = true;
            if (u.role !== 'main_admin' && u.secondPassword) {
              try {
                unlocked = window.sessionStorage.getItem(`klassora_pwd_unlocked_${u.id}`) === '1';
              } catch {
                unlocked = false;
              }
            }
            setSessionPwdUnlocked(unlocked);
            setCurrentUser(u);
          }
        } else {
          setSessionPwdUnlocked(false);
          setCurrentUser(null);
        }
        setUserDocChecked(true);
      },
      (err) => handleSnapshotError(err, OperationType.GET, `users/${firebaseUser.uid}`, true)
    );
    return () => unsub();
  }, [authReady, firebaseUser, handleSnapshotError]);

  // 4. Role-Scoped Authenticated Firestore Listeners
  useEffect(() => {
    if (!authReady || !firebaseUser || !currentUser) {
      setMyCourses([]);
      setMyBooks([]);
      setMyVirtualRooms([]);
      setStudentRoomAccess([]);
      setInstructorRoomAccess([]);
      setPublicDirectory([]);
      setAdminUsers([]);
      setBuyerOrders([]);
      setSellerOrders([]);
      setStudentEnrollments([]);
      setInstructorEnrollments([]);
      setStudentCertificates([]);
      setInstructorCertificates([]);
      setWarnings([]);
      setPayouts([]);
      setWithdrawals([]);
      setDeposits([]);
      setExtraYields([]);
      setTransferProofs([]);
      setSentMessages([]);
      setReceivedMessages([]);
      setComplaints([]);
      setAdminRequests([]);
      setAuditLogs([]);
      setFraudAttempts([]);
      return;
    }

    const uid = currentUser.id;
    const isAdmin = currentUser.role === 'main_admin' || currentUser.role === 'aux_admin';
    // Dual-role support: every student can also act as instructor/seller and vice-versa
    const isCreator = !isAdmin;
    const unsubs: (() => void)[] = [];

    // Public Directory (active profiles without PII, or all if admin)
    const dirQuery = isAdmin
      ? query(collection(db, 'publicProfiles'))
      : query(collection(db, 'publicProfiles'), where('status', '==', 'active'));
    unsubs.push(
      onSnapshot(
        dirQuery,
        (snap) => {
          setPublicDirectory(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                name: String(data.name || ''),
                username: data.username ? String(data.username) : undefined,
                email: '',
                phone: '',
                role: data.role as UserRole,
                status: data.status as User['status'],
                bio: data.bio ? String(data.bio) : undefined,
                termsAccepted: true,
                termsAcceptedAt: toIso(data.createdAt),
                createdAt: toIso(data.createdAt),
              };
            })
          );
        },
        (err) => handleSnapshotError(err, OperationType.LIST, 'publicProfiles')
      )
    );

    // Messages (Inbox & Sent)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'messages'), where('recipientId', '==', uid)),
        (snap) =>
          setReceivedMessages(
            snap.docs.map((d) => ({ ...(d.data() as InternalMessage), id: d.id, createdAt: toIso(d.data().createdAt) }))
          ),
        (err) => handleSnapshotError(err, OperationType.LIST, 'messages')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'messages'), where('senderId', '==', uid)),
        (snap) =>
          setSentMessages(
            snap.docs.map((d) => ({ ...(d.data() as InternalMessage), id: d.id, createdAt: toIso(d.data().createdAt) }))
          ),
        (err) => handleSnapshotError(err, OperationType.LIST, 'messages')
      )
    );

    // Buyer Orders, Student Enrollments, Student Certificates
    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), where('buyerId', '==', uid)),
        (snap) =>
          setBuyerOrders(
            snap.docs.map((d) => ({
              ...(d.data() as Order),
              id: d.id,
              reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
              createdAt: toIso(d.data().createdAt),
            }))
          ),
        (err) => handleSnapshotError(err, OperationType.LIST, 'orders')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'enrollments'), where('studentId', '==', uid)),
        (snap) =>
          setStudentEnrollments(
            snap.docs.map((d) => ({
              ...(d.data() as Enrollment),
              id: d.id,
              enrolledAt: toIso(d.data().enrolledAt),
              lastAccessedAt: toIso(d.data().lastAccessedAt),
            }))
          ),
        (err) => handleSnapshotError(err, OperationType.LIST, 'enrollments')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'certificates'), where('studentId', '==', uid)),
        (snap) =>
          setStudentCertificates(
            snap.docs.map((d) => ({ ...(d.data() as Certificate), id: d.id, issuedAt: toIso(d.data().issuedAt) }))
          ),
        (err) => handleSnapshotError(err, OperationType.LIST, 'certificates')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'virtualRoomAccess'), where('studentId', '==', uid)),
        (snap) =>
          setStudentRoomAccess(
            snap.docs.map((d) => ({
              ...(d.data() as VirtualRoomAccess),
              id: d.id,
              grantedAt: toIso(d.data().grantedAt),
            }))
          ),
        (err) => handleSnapshotError(err, OperationType.LIST, 'virtualRoomAccess')
      )
    );

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) =>
            setAdminUsers(
              snap.docs.map((d) => ({
                ...(d.data() as User),
                id: d.id,
                termsAcceptedAt: toIso(d.data().termsAcceptedAt),
                createdAt: toIso(d.data().createdAt),
                updatedAt: toIso(d.data().updatedAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'users')
        ),
        onSnapshot(
          collection(db, 'courses'),
          (snap) =>
            setMyCourses(
              snap.docs.map((d) => ({
                ...(d.data() as Course),
                id: d.id,
                createdAt: toIso(d.data().createdAt),
                updatedAt: toIso(d.data().updatedAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'courses')
        ),
        onSnapshot(
          collection(db, 'books'),
          (snap) =>
            setMyBooks(
              snap.docs.map((d) => ({ ...(d.data() as Book), id: d.id, createdAt: toIso(d.data().createdAt) }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'books')
        ),
        onSnapshot(
          collection(db, 'orders'),
          (snap) =>
            setSellerOrders(
              snap.docs.map((d) => ({
                ...(d.data() as Order),
                id: d.id,
                reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'orders')
        ),
        onSnapshot(
          collection(db, 'enrollments'),
          (snap) =>
            setInstructorEnrollments(
              snap.docs.map((d) => ({
                ...(d.data() as Enrollment),
                id: d.id,
                enrolledAt: toIso(d.data().enrolledAt),
                lastAccessedAt: toIso(d.data().lastAccessedAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'enrollments')
        ),
        onSnapshot(
          collection(db, 'certificates'),
          (snap) =>
            setInstructorCertificates(
              snap.docs.map((d) => ({ ...(d.data() as Certificate), id: d.id, issuedAt: toIso(d.data().issuedAt) }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'certificates')
        ),
        onSnapshot(
          collection(db, 'warnings'),
          (snap) =>
            setWarnings(
              snap.docs.map((d) => ({
                ...(d.data() as InstructorWarning),
                id: d.id,
                acknowledgedAt: d.data().acknowledgedAt ? toIso(d.data().acknowledgedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'warnings')
        ),
        onSnapshot(
          collection(db, 'payouts'),
          (snap) =>
            setPayouts(
              snap.docs.map((d) => ({ ...(d.data() as PayoutRecord), id: d.id, createdAt: toIso(d.data().createdAt) }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'payouts')
        ),
        onSnapshot(
          collection(db, 'withdrawals'),
          (snap) =>
            setWithdrawals(
              snap.docs.map((d) => ({
                ...(d.data() as WithdrawalRecord),
                id: d.id,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'withdrawals')
        ),
        onSnapshot(
          collection(db, 'deposits'),
          (snap) =>
            setDeposits(
              snap.docs.map((d) => ({
                ...(d.data() as DepositRecord),
                id: d.id,
                reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'deposits')
        ),
        onSnapshot(
          collection(db, 'extraYields'),
          (snap) =>
            setExtraYields(
              snap.docs.map((d) => ({
                ...(d.data() as ExtraYieldRecord),
                id: d.id,
                maturityAt: toIso(d.data().maturityAt),
                approvedAt: d.data().approvedAt ? toIso(d.data().approvedAt) : undefined,
                reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
                creditedAt: d.data().creditedAt ? toIso(d.data().creditedAt) : undefined,
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'extraYields')
        ),
        onSnapshot(
          collection(db, 'complaints'),
          (snap) =>
            setComplaints(
              snap.docs.map((d) => ({
                ...(d.data() as Complaint),
                id: d.id,
                createdAt: toIso(d.data().createdAt),
                updatedAt: toIso(d.data().updatedAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'complaints')
        ),
        onSnapshot(
          collection(db, 'adminRequests'),
          (snap) =>
            setAdminRequests(
              snap.docs.map((d) => ({
                ...(d.data() as AdminChangeRequest),
                id: d.id,
                reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'adminRequests')
        ),
        onSnapshot(
          collection(db, 'virtualRooms'),
          (snap) =>
            setMyVirtualRooms(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  ...(data as VirtualRoom),
                  id: d.id,
                  isLive: Boolean(data.isLive),
                  instructorPaid:
                    data.instructorPaid === undefined ? true : Boolean(data.instructorPaid),
                  instructorPaidAt: data.instructorPaidAt ? toIso(data.instructorPaidAt) : undefined,
                  paidClassCredits:
                    typeof data.paidClassCredits === 'number' ? data.paidClassCredits : 0,
                  classesConducted:
                    typeof data.classesConducted === 'number' ? data.classesConducted : 0,
                  createdAt: toIso(data.createdAt),
                  updatedAt: toIso(data.updatedAt),
                };
              })
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'virtualRooms')
        ),
        onSnapshot(
          collection(db, 'virtualRoomAccess'),
          (snap) =>
            setInstructorRoomAccess(
              snap.docs.map((d) => ({
                ...(d.data() as VirtualRoomAccess),
                id: d.id,
                grantedAt: toIso(d.data().grantedAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'virtualRoomAccess')
        ),
        onSnapshot(
          collection(db, 'auditLogs'),
          (snap) =>
            setAuditLogs(
              snap.docs
                .map((d) => ({ ...(d.data() as AuditLog), id: d.id, createdAt: toIso(d.data().createdAt) }))
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'auditLogs')
        )
      );
      if (currentUser.role === 'main_admin') {
        unsubs.push(
          onSnapshot(
            collection(db, 'fraudAttempts'),
            (snap) =>
              setFraudAttempts(
                snap.docs
                  .map((d) => ({
                    ...(d.data() as FraudAttempt),
                    id: d.id,
                    reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                    createdAt: toIso(d.data().createdAt),
                  }))
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'fraudAttempts')
          ),
          onSnapshot(
            collection(db, 'transferProofs'),
            (snap) =>
              setTransferProofs(
                snap.docs.map((d) => ({
                  ...(d.data() as BankTransferProof),
                  id: d.id,
                  reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                  createdAt: toIso(d.data().createdAt),
                }))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'transferProofs')
          )
        );
      } else {
        setFraudAttempts([]);
        unsubs.push(
          onSnapshot(
            query(collection(db, 'transferProofs'), where('userId', '==', uid)),
            (snap) =>
              setTransferProofs(
                snap.docs.map((d) => ({
                  ...(d.data() as BankTransferProof),
                  id: d.id,
                  reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                  createdAt: toIso(d.data().createdAt),
                }))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'transferProofs')
          )
        );
      }
    } else {
      // Non-admin complaints (own only) & personal withdrawals/orders/payouts
      unsubs.push(
        onSnapshot(
          query(collection(db, 'complaints'), where('reporterId', '==', uid)),
          (snap) =>
            setComplaints(
              snap.docs.map((d) => ({
                ...(d.data() as Complaint),
                id: d.id,
                createdAt: toIso(d.data().createdAt),
                updatedAt: toIso(d.data().updatedAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'complaints')
        ),
        onSnapshot(
          query(collection(db, 'withdrawals'), where('userId', '==', uid)),
          (snap) =>
            setWithdrawals(
              snap.docs.map((d) => ({
                ...(d.data() as WithdrawalRecord),
                id: d.id,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'withdrawals')
        ),
        onSnapshot(
          query(collection(db, 'deposits'), where('userId', '==', uid)),
          (snap) =>
            setDeposits(
              snap.docs.map((d) => ({
                ...(d.data() as DepositRecord),
                id: d.id,
                reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'deposits')
        ),
        onSnapshot(
          query(collection(db, 'extraYields'), where('userId', '==', uid)),
          (snap) =>
            setExtraYields(
              snap.docs.map((d) => ({
                ...(d.data() as ExtraYieldRecord),
                id: d.id,
                maturityAt: toIso(d.data().maturityAt),
                approvedAt: d.data().approvedAt ? toIso(d.data().approvedAt) : undefined,
                reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
                creditedAt: d.data().creditedAt ? toIso(d.data().creditedAt) : undefined,
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'extraYields')
        ),
        onSnapshot(
          query(collection(db, 'transferProofs'), where('userId', '==', uid)),
          (snap) =>
            setTransferProofs(
              snap.docs.map((d) => ({
                ...(d.data() as BankTransferProof),
                id: d.id,
                reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'transferProofs')
        ),
        onSnapshot(
          query(collection(db, 'orders'), where('sellerId', '==', uid)),
          (snap) =>
            setSellerOrders(
              snap.docs.map((d) => ({
                ...(d.data() as Order),
                id: d.id,
                reviewedAt: d.data().reviewedAt ? toIso(d.data().reviewedAt) : undefined,
                createdAt: toIso(d.data().createdAt),
              }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'orders')
        ),
        onSnapshot(
          query(collection(db, 'payouts'), where('recipientId', '==', uid)),
          (snap) =>
            setPayouts(
              snap.docs.map((d) => ({ ...(d.data() as PayoutRecord), id: d.id, createdAt: toIso(d.data().createdAt) }))
            ),
          (err) => handleSnapshotError(err, OperationType.LIST, 'payouts')
        )
      );

      if (isCreator) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'courses'), where('instructorId', '==', uid)),
            (snap) =>
              setMyCourses(
                snap.docs.map((d) => ({
                  ...(d.data() as Course),
                  id: d.id,
                  createdAt: toIso(d.data().createdAt),
                  updatedAt: toIso(d.data().updatedAt),
                }))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'courses')
          ),
          onSnapshot(
            query(collection(db, 'books'), where('sellerId', '==', uid)),
            (snap) =>
              setMyBooks(
                snap.docs.map((d) => ({ ...(d.data() as Book), id: d.id, createdAt: toIso(d.data().createdAt) }))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'books')
          ),
          onSnapshot(
            query(collection(db, 'enrollments'), where('instructorId', '==', uid)),
            (snap) =>
              setInstructorEnrollments(
                snap.docs.map((d) => ({
                  ...(d.data() as Enrollment),
                  id: d.id,
                  enrolledAt: toIso(d.data().enrolledAt),
                  lastAccessedAt: toIso(d.data().lastAccessedAt),
                }))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'enrollments')
          ),
          onSnapshot(
            query(collection(db, 'certificates'), where('instructorId', '==', uid)),
            (snap) =>
              setInstructorCertificates(
                snap.docs.map((d) => ({ ...(d.data() as Certificate), id: d.id, issuedAt: toIso(d.data().issuedAt) }))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'certificates')
          ),
          onSnapshot(
            query(collection(db, 'warnings'), where('instructorId', '==', uid)),
            (snap) =>
              setWarnings(
                snap.docs.map((d) => ({
                  ...(d.data() as InstructorWarning),
                  id: d.id,
                  acknowledgedAt: d.data().acknowledgedAt ? toIso(d.data().acknowledgedAt) : undefined,
                  createdAt: toIso(d.data().createdAt),
                }))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'warnings')
          ),
          onSnapshot(
            query(collection(db, 'virtualRooms'), where('instructorId', '==', uid)),
            (snap) =>
              setMyVirtualRooms(
                snap.docs.map((d) => {
                  const data = d.data();
                  return {
                    ...(data as VirtualRoom),
                    id: d.id,
                    isLive: Boolean(data.isLive),
                    instructorPaid:
                      data.instructorPaid === undefined ? true : Boolean(data.instructorPaid),
                    instructorPaidAt: data.instructorPaidAt ? toIso(data.instructorPaidAt) : undefined,
                    paidClassCredits:
                      typeof data.paidClassCredits === 'number' ? data.paidClassCredits : 0,
                    classesConducted:
                      typeof data.classesConducted === 'number' ? data.classesConducted : 0,
                    createdAt: toIso(data.createdAt),
                    updatedAt: toIso(data.updatedAt),
                  };
                })
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'virtualRooms')
          ),
          onSnapshot(
            query(collection(db, 'virtualRoomAccess'), where('instructorId', '==', uid)),
            (snap) =>
              setInstructorRoomAccess(
                snap.docs.map((d) => ({
                  ...(d.data() as VirtualRoomAccess),
                  id: d.id,
                  grantedAt: toIso(d.data().grantedAt),
                }))
              ),
            (err) => handleSnapshotError(err, OperationType.LIST, 'virtualRoomAccess')
          )
        );
      }
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, firebaseUser, currentUser, handleSnapshotError]);

  // 4b. Auto-settle matured Extra Yields into Digital Wallet when combined term expires
  useEffect(() => {
    if (!authReady || !firebaseUser || !currentUser || currentUser.status !== 'active') return;

    const checkAndSettleMatured = async () => {
      const nowMs = Date.now();
      const dueItems = extraYields.filter(
        (y) =>
          y.userId === currentUser.id &&
          y.status === 'active' &&
          new Date(y.maturityAt).getTime() <= nowMs &&
          !settlingYieldIdsRef.current.has(y.id)
      );

      for (const item of dueItems) {
        settlingYieldIdsRef.current.add(item.id);
        try {
          await updateDoc(doc(db, 'extraYields', item.id), {
            status: 'matured',
            creditedAt: serverTimestamp(),
          });
          const logId = generateId('LOG');
          await setDoc(doc(db, 'auditLogs', logId), {
            id: logId,
            actorId: currentUser.id,
            actorName: clampStr(currentUser.name || 'Utilizador KLASSORA', 120),
            actorRole: currentUser.role,
            action: 'Rendimento Extra Creditado Automaticamente',
            details: clampStr(
              `Prazo concluído (${item.planName}). ${item.totalReturnKz.toLocaleString('pt-AO')} Kz (${item.principalKz.toLocaleString('pt-AO')} Kz + acréscimo de ${item.bonusKz.toLocaleString('pt-AO')} Kz) creditado automaticamente na carteira digital.`,
              1000
            ),
            createdAt: serverTimestamp(),
          });
        } catch {
          settlingYieldIdsRef.current.delete(item.id);
        }
      }
    };

    void checkAndSettleMatured();
    const timer = window.setInterval(() => {
      void checkAndSettleMatured();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [authReady, firebaseUser, currentUser, extraYields]);

  // Combined reactive state
  const state: PlatformState = {
    users:
      adminUsers.length > 0
        ? adminUsers
        : mergeById(currentUser ? [currentUser] : [], publicDirectory),
    courses: mergeById(publicCourses, myCourses).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    books: mergeById(publicBooks, myBooks).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    virtualRooms: mergeById(publicVirtualRooms, myVirtualRooms).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    virtualRoomAccess: mergeById(studentRoomAccess, instructorRoomAccess),
    orders: mergeById(buyerOrders, sellerOrders).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    enrollments: mergeById(studentEnrollments, instructorEnrollments),
    certificates: mergeById(studentCertificates, instructorCertificates),
    warnings: warnings.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    payouts: payouts.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    withdrawals: withdrawals.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    deposits: deposits.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    extraYields: extraYields.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    transferProofs: transferProofs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    messages: mergeById(receivedMessages, sentMessages).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    complaints: complaints.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    adminRequests: adminRequests.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    auditLogs: auditLogs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    fraudAttempts: fraudAttempts.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };

  const isMainAdminBootstrapped =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_MAIN_ADMIN_EMAIL.toLowerCase();
  const needsOnboarding =
    authReady &&
    Boolean(firebaseUser) &&
    userDocChecked &&
    !currentUser &&
    !suspendedNotice &&
    !registrationInProgress;
  const needsPasswordUnlock =
    authReady &&
    Boolean(currentUser) &&
    currentUser?.role !== 'main_admin' &&
    Boolean(currentUser?.secondPassword) &&
    !sessionPwdUnlocked &&
    !suspendedNotice;

  const writeAuditLog = useCallback(async (actor: User, action: string, details: string) => {
    const id = generateId('LOG');
    try {
      await setDoc(doc(db, 'auditLogs', id), {
        id,
        actorId: actor.id,
        actorName: clampStr(actor.name || 'Utilizador KLASSORA', 120),
        actorRole: actor.role,
        action: clampStr(action, 120) || 'Ação na Plataforma',
        details: clampStr(details, 1000) || 'Registo de operação.',
        createdAt: serverTimestamp(),
      });
    } catch {
      // Registo secundário de auditoria nunca deve interromper uma operação principal já concluída
    }
  }, []);

  const seedInitialCatalog = useCallback(async (): Promise<ActionResult> => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode publicar o catálogo inicial.' };
    }
    try {
      const existingCourses = await getDocs(collection(db, 'courses'));
      const existingBooks = await getDocs(collection(db, 'books'));
      if (!existingCourses.empty || !existingBooks.empty) {
        return { ok: true, message: 'O catálogo na nuvem já possui registos ativos.' };
      }

      const batch = writeBatch(db);
      for (const c of INITIAL_PLATFORM_STATE.courses) {
        const ref = doc(db, 'courses', c.id);
        batch.set(ref, {
          ...c,
          instructorId: currentUser.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const b of INITIAL_PLATFORM_STATE.books) {
        const ref = doc(db, 'books', b.id);
        batch.set(ref, {
          ...b,
          sellerId: currentUser.id,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await writeAuditLog(
        currentUser,
        'Catálogo Inicial Publicado',
        'Cursos e livros iniciais publicados na base de dados na nuvem KLASSORA.'
      );
      return { ok: true, message: 'Catálogo inicial publicado na nuvem com sucesso!' };
    } catch (err) {
      return handleMutationError(err, OperationType.WRITE, 'courses', 'Erro ao publicar catálogo inicial.');
    }
  }, [currentUser, writeAuditLog, handleMutationError]);

  const signInWithGoogle = async (): Promise<ActionResult> => {
    try {
      setSuspendedNotice(null);
      await signInWithPopup(auth, googleProvider);
      return { ok: true, message: 'Autenticação Google concluída.' };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/unauthorized-domain') {
        const currentHost =
          typeof window !== 'undefined' && window.location.hostname
            ? window.location.hostname
            : 'klassora.vercel.app';
        return {
          ok: false,
          message: `Domínio "${currentHost}" ainda não autorizado no Firebase Authentication. Adicione "${currentHost}" em Firebase Console > Authentication > Settings > Authorized domains.`,
        };
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return {
          ok: false,
          message: 'A janela de autenticação Google foi fechada antes de concluir. Clique novamente para entrar.',
        };
      }
      if (code === 'auth/popup-blocked') {
        return {
          ok: false,
          message: 'O navegador bloqueou a janela de login Google. Permita pop-ups para este site e tente novamente.',
        };
      }
      if (code === 'auth/network-request-failed') {
        return {
          ok: false,
          message: 'Falha de ligação à internet ao contactar a autenticação Firebase. Verifique a sua rede e tente novamente.',
        };
      }
      if (code === 'auth/web-storage-unsupported') {
        return {
          ok: false,
          message: 'O seu navegador está a bloquear cookies ou armazenamento local necessários para manter a sessão. Ative os cookies e tente novamente.',
        };
      }
      if (code === 'auth/operation-not-allowed') {
        return {
          ok: false,
          message: 'O provedor Google não está ativado na Consola Firebase (Authentication > Sign-in method).',
        };
      }
      const msg = err instanceof Error ? err.message : 'Erro ao iniciar sessão com Google.';
      return { ok: false, message: msg };
    }
  };

  const registerWithPhone: PlatformContextValue['registerWithPhone'] = async (payload) => {
    if (!payload.termsAccepted) {
      return {
        ok: false,
        message: 'Leia a política da plataforma e clique em "Concordo com os termos" para criar a conta.',
      };
    }

    const cleanName = clampStr(payload.name, 120);
    if (cleanName.length < 2) {
      return { ok: false, message: 'Indique o seu nome completo (mínimo 2 caracteres).' };
    }

    const cleanUsername = clampStr(payload.username, 60);
    if (cleanUsername.length < 2) {
      return { ok: false, message: 'Indique um nome de usuário (mínimo 2 caracteres).' };
    }

    const e164 = normalizePhoneE164(payload.phone);
    if (!e164) {
      return {
        ok: false,
        message:
          'Número de telefone inválido. Escreva 9 dígitos de Angola (ex: 923 000 000) ou o formato internacional (+244...).',
      };
    }

    if (!payload.password || payload.password.length < 6) {
      return { ok: false, message: 'A palavra-passe deve ter pelo menos 6 caracteres.' };
    }

    if (payload.password !== payload.confirmPassword) {
      return { ok: false, message: 'As palavras-passe não coincidem. Confirme corretamente.' };
    }

    const digits = e164.replace(/\D/g, '');
    const authEmail = `tel.${digits}@phone.klassora.ao`;
    const cleanPhone = clampStr(e164, 40);
    const assignedRole: UserRole =
      payload.role === 'instructor' || payload.role === 'seller' ? payload.role : 'student';

    setSuspendedNotice(null);
    setRegistrationInProgress(true);
    let createdAuthUser: FirebaseUser | null = null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, authEmail, payload.password);
      createdAuthUser = cred.user;
      const uid = cred.user.uid;

      const batch = writeBatch(db);
      const userData: Record<string, unknown> = {
        id: uid,
        name: cleanName,
        username: cleanUsername,
        email: '',
        phone: cleanPhone,
        role: assignedRole,
        status: 'active',
        termsAccepted: true,
        termsAcceptedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const pubData: Record<string, unknown> = {
        id: uid,
        name: cleanName,
        username: cleanUsername,
        role: assignedRole,
        status: 'active',
        createdAt: serverTimestamp(),
      };

      batch.set(doc(db, 'users', uid), userData);
      batch.set(doc(db, 'publicProfiles', uid), pubData);
      await batch.commit();

      const nowIso = new Date().toISOString();
      const tempUser: User = {
        id: uid,
        name: cleanName,
        username: cleanUsername,
        email: '',
        phone: cleanPhone,
        role: assignedRole,
        status: 'active',
        termsAccepted: true,
        termsAcceptedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      // Atualiza imediatamente o perfil em memória para abrir o painel/perfil sem esperar pelo snapshot
      setFirebaseUser(cred.user);
      setSessionPwdUnlocked(true);
      setUserDocChecked(true);
      setCurrentUser(tempUser);

      try {
        await writeAuditLog(
          tempUser,
          'Novo Cadastro com Telefone',
          `Conta criada diretamente com número de telefone ${cleanPhone} (usuário: @${cleanUsername}) como ${getRoleLabel(assignedRole)}.`
        );
      } catch {
        // Registo de auditoria não deve bloquear a entrada do utilizador recém-criado
      }

      return { ok: true, message: 'Conta criada com sucesso! Bem-vindo à KLASSORA.' };
    } catch (err) {
      if (createdAuthUser) {
        try {
          await deleteUser(createdAuthUser);
        } catch {
          try {
            await signOut(auth);
          } catch {
            // ignore cleanup errors
          }
        }
      }
      return { ok: false, message: mapPhoneAuthError(err) };
    } finally {
      setRegistrationInProgress(false);
    }
  };

  const loginWithPhone: PlatformContextValue['loginWithPhone'] = async (payload) => {
    setSuspendedNotice(null);
    const e164 = normalizePhoneE164(payload.phone);
    if (!e164) {
      return {
        ok: false,
        message:
          'Número de telefone inválido. Escreva 9 dígitos de Angola (ex: 923 000 000) ou o formato internacional (+244...).',
      };
    }

    if (!payload.password) {
      return { ok: false, message: 'Introduza a sua palavra-passe.' };
    }

    const authEmail = `tel.${e164.replace(/\D/g, '')}@phone.klassora.ao`;
    try {
      await signInWithEmailAndPassword(auth, authEmail, payload.password);
      return { ok: true, message: 'Sessão iniciada com sucesso.' };
    } catch (err) {
      return { ok: false, message: mapPhoneAuthError(err) };
    }
  };

  const completeRegistration: PlatformContextValue['completeRegistration'] = async (payload) => {
    if (!firebaseUser) return { ok: false, message: 'Inicie sessão com Google primeiro.' };
    if (!payload.termsAccepted) {
      return {
        ok: false,
        message: 'Não é possível concluir o registo sem concordar com as regras e termos da KLASSORA.',
      };
    }

    const uid = firebaseUser.uid;
    const assignedRole: UserRole = isMainAdminBootstrapped
      ? 'main_admin'
      : payload.role === 'main_admin'
      ? 'student'
      : payload.role;

    const cleanName = clampStr(payload.name || firebaseUser.displayName || 'Utilizador KLASSORA', 120);
    const cleanPhone = clampStr(firebaseUser.phoneNumber || payload.phone || '+244 900 000 000', 40);
    const cleanBio = clampStr(payload.bio, 600);
    const cleanEmail = clampStr(firebaseUser.email || payload.email || '', 160);
    const cleanSecondPwd = clampStr(payload.secondPassword, 64);

    if (cleanSecondPwd && cleanSecondPwd.length < 4) {
      return { ok: false, message: 'A palavra-passe de proteção deve ter pelo menos 4 caracteres.' };
    }

    try {
      const batch = writeBatch(db);
      const userData: Record<string, unknown> = {
        id: uid,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: assignedRole,
        status: 'active',
        termsAccepted: true,
        termsAcceptedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanBio) userData.bio = cleanBio;
      if (cleanSecondPwd) {
        userData.secondPassword = await hashSecondPassword(cleanSecondPwd, uid);
        try {
          window.sessionStorage.setItem(`klassora_pwd_unlocked_${uid}`, '1');
        } catch {
          // ignore storage errors
        }
        setSessionPwdUnlocked(true);
      }

      const pubData: Record<string, unknown> = {
        id: uid,
        name: cleanName,
        role: assignedRole,
        status: 'active',
        createdAt: serverTimestamp(),
      };
      if (cleanBio) pubData.bio = cleanBio;

      batch.set(doc(db, 'users', uid), userData);
      batch.set(doc(db, 'publicProfiles', uid), pubData);
      await batch.commit();

      const nowIso = new Date().toISOString();
      const tempUser: User = {
        id: uid,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: assignedRole,
        status: 'active',
        bio: cleanBio,
        termsAccepted: true,
        termsAcceptedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setSuspendedNotice(null);
      if (!cleanSecondPwd) {
        setSessionPwdUnlocked(true);
      }
      setUserDocChecked(true);
      setCurrentUser(tempUser);

      try {
        await writeAuditLog(
          tempUser,
          'Novo Registo na Nuvem',
          `Conta criada como ${getRoleLabel(assignedRole)} (${cleanEmail || cleanPhone}) com aceitação dos termos.`
        );
      } catch {
        // Registo de auditoria não deve bloquear a entrada do utilizador
      }

      // Auto-seed starter catalog when the Principal Admin initializes the empty database
      if (assignedRole === 'main_admin') {
        const existingCourses = await getDocs(collection(db, 'courses'));
        if (existingCourses.empty) {
          const seedBatch = writeBatch(db);
          for (const c of INITIAL_PLATFORM_STATE.courses) {
            seedBatch.set(doc(db, 'courses', c.id), {
              ...c,
              instructorId: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          for (const b of INITIAL_PLATFORM_STATE.books) {
            seedBatch.set(doc(db, 'books', b.id), {
              ...b,
              sellerId: uid,
              createdAt: serverTimestamp(),
            });
          }
          await seedBatch.commit();
        }
      }

      return { ok: true, message: 'Registo concluído com sucesso na nuvem KLASSORA!' };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `users/${uid}`, 'Erro ao concluir registo na nuvem.');
    }
  };

  const logout = async () => {
    if (currentUser) {
      try {
        window.sessionStorage.removeItem(`klassora_pwd_unlocked_${currentUser.id}`);
      } catch {
        // ignore storage errors
      }
    }
    setSessionPwdUnlocked(false);
    setSuspendedNotice(null);
    setCurrentUser(null);
    try {
      await signOut(auth);
    } catch {
      // ignore signOut errors during cleanup
    }
  };

  const updateProfile: PlatformContextValue['updateProfile'] = async (updates) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão primeiro.' };
    const cleanName = clampStr(updates.name, 120) || currentUser.name;
    if (cleanName.length < 2) {
      return { ok: false, message: 'O nome deve ter pelo menos 2 caracteres.' };
    }
    const cleanPhone = clampStr(updates.phone, 40) || currentUser.phone;
    if (!currentUser.email && cleanPhone.length < 6) {
      return { ok: false, message: 'Indique um número de telefone válido (mínimo 6 caracteres).' };
    }
    const cleanBio = clampStr(updates.bio, 600);
    try {
      await updateDoc(doc(db, 'users', currentUser.id), {
        name: cleanName,
        phone: cleanPhone,
        bio: cleanBio,
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(doc(db, 'publicProfiles', currentUser.id), {
          name: cleanName,
          bio: cleanBio,
        });
      } catch {
        // Perfil público pode não existir em contas antigas
      }
      await writeAuditLog(currentUser, 'Perfil Atualizado', 'Dados pessoais atualizados.');
      return { ok: true, message: 'Dados pessoais guardados com sucesso.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `users/${currentUser.id}`, 'Erro ao atualizar dados pessoais.');
    }
  };

  const hashSecondPassword = async (pin: string, uid: string): Promise<string> => {
    const cleanPin = pin.trim();
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(`${cleanPin}:KLASSORA:${uid}`);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return clampStr(cleanPin, 64);
  };

  const verifySecondPassword: PlatformContextValue['verifySecondPassword'] = async (pin) => {
    if (!currentUser) return false;
    const stored = currentUser.secondPassword;
    if (!stored) return true;
    const cleanPin = pin.trim();
    if (!cleanPin) return false;
    if (/^[0-9a-f]{64}$/.test(stored)) {
      const computed = await hashSecondPassword(cleanPin, currentUser.id);
      return computed === stored;
    }
    return cleanPin === stored;
  };

  const updateSecondPassword: PlatformContextValue['updateSecondPassword'] = async (
    secondPassword,
    currentPin
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão primeiro.' };
    const clean = clampStr(secondPassword.trim(), 64);
    if (clean.length < 4) {
      return { ok: false, message: 'A segunda palavra-passe deve ter pelo menos 4 caracteres.' };
    }
    if (currentUser.secondPassword && currentPin !== undefined) {
      const validCurrent = await verifySecondPassword(currentPin);
      if (!validCurrent) {
        return { ok: false, message: 'A segunda palavra-passe atual está incorreta.' };
      }
    }
    try {
      const hashed = await hashSecondPassword(clean, currentUser.id);
      await updateDoc(doc(db, 'users', currentUser.id), {
        secondPassword: hashed,
        updatedAt: serverTimestamp(),
      });
      try {
        window.sessionStorage.setItem(`klassora_pwd_unlocked_${currentUser.id}`, '1');
        window.localStorage.removeItem(`klassora_pwd_strikes_${currentUser.id}`);
      } catch {
        // ignore storage errors
      }
      setSessionPwdUnlocked(true);
      await writeAuditLog(
        currentUser,
        'Segurança da Conta Atualizada',
        'Segunda palavra-passe de confirmação configurada na conta.'
      );
      return { ok: true, message: 'Palavra-passe de segurança guardada com sucesso.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `users/${currentUser.id}`, 'Erro ao guardar palavra-passe de proteção.');
    }
  };

  const verifyUserPasswordWithStrike: PlatformContextValue['verifyUserPasswordWithStrike'] = async (
    pin,
    contextLabel
  ) => {
    if (!currentUser) {
      return {
        ok: false,
        attemptsRemaining: 0,
        suspended: false,
        message: 'Inicie sessão primeiro.',
      };
    }

    const strikeKey = `klassora_pwd_strikes_${currentUser.id}`;
    const valid = await verifySecondPassword(pin);
    if (valid) {
      try {
        window.localStorage.removeItem(strikeKey);
      } catch {
        // ignore storage errors
      }
      return {
        ok: true,
        attemptsRemaining: 2,
        suspended: false,
        message: 'Palavra-passe confirmada com sucesso.',
      };
    }

    let currentStrikes = 0;
    try {
      currentStrikes = Number(window.localStorage.getItem(strikeKey) || '0') || 0;
    } catch {
      currentStrikes = 0;
    }
    const nextStrikes = currentStrikes + 1;

    if (currentUser.role === 'main_admin') {
      return {
        ok: false,
        attemptsRemaining: 1,
        suspended: false,
        message: '2.ª palavra-passe incorreta. Tente novamente.',
      };
    }

    if (nextStrikes < 2) {
      try {
        window.localStorage.setItem(strikeKey, String(nextStrikes));
      } catch {
        // ignore storage errors
      }
      return {
        ok: false,
        attemptsRemaining: 1,
        suspended: false,
        message:
          'Palavra-passe incorreta (1.ª tentativa). Atenção: se errar mais 1 vez, a conta será suspensa automaticamente por tentativa de golpe.',
      };
    }

    // 2nd consecutive failure -> automatic suspension + FraudAttempt record
    try {
      window.localStorage.removeItem(strikeKey);
      window.sessionStorage.removeItem(`klassora_pwd_unlocked_${currentUser.id}`);
    } catch {
      // ignore storage errors
    }

    const reasonText =
      'Suspensão automática por tentativa de golpe: 2 erros consecutivos na palavra-passe.';
    const attemptId = generateId('FRD');
    const logId = generateId('LOG');

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', currentUser.id), {
        status: 'suspended',
        suspensionReason: reasonText,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'publicProfiles', currentUser.id), {
        status: 'suspended',
      });
      batch.set(doc(db, 'fraudAttempts', attemptId), {
        id: attemptId,
        userId: currentUser.id,
        userName: clampStr(currentUser.name || 'Utilizador KLASSORA', 120),
        userEmail: clampStr(currentUser.email, 160),
        userPhone: clampStr(currentUser.phone || '+244', 40),
        userRole: currentUser.role,
        attemptCount: 2,
        context: clampStr(contextLabel || 'Erro consecutivo na palavra-passe (2/2)', 300),
        status: 'pending_review' as FraudAttemptStatus,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'auditLogs', logId), {
        id: logId,
        actorId: currentUser.id,
        actorName: clampStr(currentUser.name || 'Utilizador KLASSORA', 120),
        actorRole: currentUser.role,
        action: 'Tentativa de Golpe Detetada',
        details: clampStr(
          `Conta suspensa automaticamente após 2 erros consecutivos na palavra-passe (${contextLabel}).`,
          1000
        ),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setSessionPwdUnlocked(false);
      setSuspendedNotice(
        `A sua conta está suspensa pela administração. Motivo: ${reasonText}`
      );
      setCurrentUser(null);
      return {
        ok: false,
        attemptsRemaining: 0,
        suspended: true,
        message:
          'Conta suspensa automaticamente após 2 erros na palavra-passe. O Administrador Principal irá comprovar a titularidade antes de liberar a conta.',
      };
    } catch (err) {
      const res = handleMutationError(
        err,
        OperationType.WRITE,
        `fraudAttempts/${attemptId}`,
        'Erro ao registar verificação de segurança.'
      );
      return { ok: false, attemptsRemaining: 0, suspended: false, message: res.message };
    }
  };

  const unlockSessionWithPassword: PlatformContextValue['unlockSessionWithPassword'] = async (
    pin
  ) => {
    if (!currentUser) {
      return { ok: false, attemptsRemaining: 0, suspended: false, message: 'Inicie sessão primeiro.' };
    }
    const res = await verifyUserPasswordWithStrike(pin, 'Verificação de palavra-passe ao entrar na conta');
    if (res.ok) {
      try {
        window.sessionStorage.setItem(`klassora_pwd_unlocked_${currentUser.id}`, '1');
      } catch {
        // ignore storage errors
      }
      setSessionPwdUnlocked(true);
    }
    return res;
  };

  const buildCleanLesson = (lessonId: string, lesson: Omit<Lesson, 'id'>): Lesson => {
    const clean: Lesson = {
      id: lessonId,
      title: clampStr(lesson.title, 140) || 'Aula',
      durationMinutes: Math.max(1, Number(lesson.durationMinutes) || 15),
      videoUrl: clampStr(lesson.videoUrl, 1500) || 'builtin://pending',
      materialSummary: clampStr(lesson.materialSummary, 600) || 'Material de apoio da aula.',
    };
    const vName = clampStr(lesson.videoFileName, 200);
    if (vName) clean.videoFileName = vName;
    if (lesson.videoSourceType) clean.videoSourceType = lesson.videoSourceType;
    const mUrl = clampStr(lesson.materialUrl, 1500);
    if (mUrl) clean.materialUrl = mUrl;
    const mName = clampStr(lesson.materialFileName, 200);
    if (mName) clean.materialFileName = mName;
    const mLabel = clampStr(lesson.materialDownloadLabel, 140);
    if (mLabel) clean.materialDownloadLabel = mLabel;
    if (typeof lesson.videoPartNumber === 'number' && lesson.videoPartNumber >= 1) {
      clean.videoPartNumber = Math.round(lesson.videoPartNumber);
    }
    if (typeof lesson.videoTotalParts === 'number' && lesson.videoTotalParts >= 1) {
      clean.videoTotalParts = Math.round(lesson.videoTotalParts);
    }
    if (typeof lesson.videoStartSeconds === 'number' && lesson.videoStartSeconds >= 0) {
      clean.videoStartSeconds = Math.round(lesson.videoStartSeconds);
    }
    if (typeof lesson.videoEndSeconds === 'number' && lesson.videoEndSeconds > 0) {
      clean.videoEndSeconds = Math.round(lesson.videoEndSeconds);
    }
    return clean;
  };

  const createCourse: PlatformContextValue['createCourse'] = async (payload) => {
    if (!currentUser || currentUser.status !== 'active') {
      return { ok: false, message: 'Inicie sessão com uma conta ativa para criar cursos.' };
    }
    const cleanTitle = clampStr(payload.title, 160);
    const cleanCategory = clampStr(payload.category, 80);
    const cleanDesc = clampStr(payload.description, 2000);
    if (cleanTitle.length < 3) {
      return { ok: false, message: 'O título do curso deve ter pelo menos 3 caracteres.' };
    }
    if (cleanCategory.length < 2) {
      return { ok: false, message: 'A categoria do curso deve ter pelo menos 2 caracteres.' };
    }
    if (cleanDesc.length < 5) {
      return { ok: false, message: 'A descrição do curso deve ter pelo menos 5 caracteres.' };
    }
    const id = generateId('CRS');
    const initialStatus: CourseStatus =
      currentUser.role === 'main_admin' ? 'published' : 'pending_approval';
    const initialLessonList =
      payload.initialLessons && payload.initialLessons.length > 0
        ? payload.initialLessons
        : [payload.initialLesson];
    const modules: CourseModule[] = [
      {
        id: generateId('MOD'),
        title: clampStr(payload.initialModuleTitle, 140) || 'Módulo 1: Introdução',
        lessons: initialLessonList.map((les) => buildCleanLesson(generateId('LES'), les)),
      },
    ];
    try {
      await setDoc(doc(db, 'courses', id), {
        id,
        title: cleanTitle,
        category: cleanCategory,
        description: cleanDesc,
        priceKz: Math.max(0, Math.round(payload.priceKz)),
        imageUrl: clampStr(payload.imageUrl, 450000),
        instructorId: currentUser.id,
        instructorName: clampStr(currentUser.name, 120) || 'Formador',
        status: initialStatus,
        modules,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Curso Criado',
        `Curso "${cleanTitle}" criado (${
          initialStatus === 'published' ? 'Publicado' : 'Aguarda aprovação administrativa'
        }).`
      );
      return {
        ok: true,
        courseId: id,
        message:
          initialStatus === 'published'
            ? 'Curso publicado na nuvem!'
            : 'Curso submetido para aprovação da administração. Pode continuar a adicionar aulas e vídeos abaixo.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `courses/${id}`, 'Erro ao criar curso.');
    }
  };

  const updateCourse: PlatformContextValue['updateCourse'] = async (courseId, updates) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, message: 'Curso não encontrado.' };
    try {
      const cleanUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) {
        const cleanTitle = clampStr(updates.title, 160);
        if (cleanTitle.length < 3) {
          return { ok: false, message: 'O título do curso deve ter pelo menos 3 caracteres.' };
        }
        cleanUpdates.title = cleanTitle;
      }
      if (updates.category !== undefined) {
        const cleanCategory = clampStr(updates.category, 80);
        if (cleanCategory.length < 2) {
          return { ok: false, message: 'A categoria do curso deve ter pelo menos 2 caracteres.' };
        }
        cleanUpdates.category = cleanCategory;
      }
      if (updates.description !== undefined) {
        const cleanDesc = clampStr(updates.description, 2000);
        if (cleanDesc.length < 5) {
          return { ok: false, message: 'A descrição do curso deve ter pelo menos 5 caracteres.' };
        }
        cleanUpdates.description = cleanDesc;
      }
      if (updates.priceKz !== undefined)
        cleanUpdates.priceKz = Math.max(0, Math.round(updates.priceKz));
      if (updates.imageUrl !== undefined) cleanUpdates.imageUrl = clampStr(updates.imageUrl, 450000);

      await updateDoc(doc(db, 'courses', courseId), cleanUpdates);
      await writeAuditLog(currentUser, 'Curso Editado', `Curso "${target.title}" atualizado.`);
      return { ok: true, message: 'Curso atualizado com sucesso.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `courses/${courseId}`, 'Erro ao atualizar curso.');
    }
  };

  const setCourseStatus: PlatformContextValue['setCourseStatus'] = async (courseId, status) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, message: 'Curso não encontrado.' };
    const isAdmin = currentUser.role === 'main_admin' || currentUser.role === 'aux_admin';
    let nextStatus = status;
    if (!isAdmin && (status === 'published' || status === 'rejected')) {
      nextStatus = 'pending_approval';
    }
    try {
      await updateDoc(doc(db, 'courses', courseId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Estado do Curso Alterado',
        `Curso "${target.title}" alterado para "${nextStatus}".`
      );
      return { ok: true, message: 'Estado do curso atualizado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `courses/${courseId}`, 'Erro ao atualizar estado do curso.');
    }
  };

  const deleteCourse: PlatformContextValue['deleteCourse'] = async (courseId, justification) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, message: 'Curso não encontrado.' };

    if (currentUser.role === 'aux_admin') {
      const reqId = generateId('REQ');
      try {
        await setDoc(doc(db, 'adminRequests', reqId), {
          id: reqId,
          requestedById: currentUser.id,
          requestedByName: clampStr(currentUser.name, 120) || 'Admin Auxiliar',
          type: 'delete_course' as AdminRequestType,
          targetId: target.id,
          targetLabel: clampStr(`Remover curso: ${target.title}`, 200),
          payload: { courseId: target.id },
          justification: clampStr(
            justification || 'Solicitação de remoção pelo Administrador Auxiliar.',
            1000
          ),
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        await writeAuditLog(
          currentUser,
          'Pedido de Alteração Submetido',
          `Solicitou remoção do curso "${target.title}" ao Administrador Principal.`
        );
        return { ok: true, message: 'Pedido enviado para aprovação do Administrador Principal.' };
      } catch (err) {
        return handleMutationError(
          err,
          OperationType.CREATE,
          `adminRequests/${reqId}`,
          'Erro ao submeter pedido de remoção.'
        );
      }
    }

    try {
      await deleteDoc(doc(db, 'courses', courseId));
      await writeAuditLog(currentUser, 'Curso Removido', `Curso "${target.title}" removido.`);
      return { ok: true, message: 'Curso removido com sucesso.' };
    } catch (err) {
      return handleMutationError(err, OperationType.DELETE, `courses/${courseId}`, 'Erro ao remover curso.');
    }
  };

  const addModuleToCourse: PlatformContextValue['addModuleToCourse'] = async (courseId, title) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, message: 'Curso não encontrado.' };
    const newMod: CourseModule = {
      id: generateId('MOD'),
      title: clampStr(title, 140) || 'Novo Módulo',
      lessons: [],
    };
    try {
      await updateDoc(doc(db, 'courses', courseId), {
        modules: [...target.modules, newMod],
        updatedAt: serverTimestamp(),
      });
      return { ok: true, message: 'Módulo adicionado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `courses/${courseId}`, 'Erro ao adicionar módulo.');
    }
  };

  const addLessonToModule: PlatformContextValue['addLessonToModule'] = async (
    courseId,
    moduleId,
    lesson
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, message: 'Curso não encontrado.' };
    const newLesson = buildCleanLesson(generateId('LES'), lesson);
    const nextModules = target.modules.map((m) =>
      m.id === moduleId ? { ...m, lessons: [...m.lessons, newLesson] } : m
    );
    try {
      await updateDoc(doc(db, 'courses', courseId), {
        modules: nextModules,
        updatedAt: serverTimestamp(),
      });
      return { ok: true, message: 'Aula guardada no módulo com sucesso!' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `courses/${courseId}`, 'Erro ao guardar aula.');
    }
  };

  const addLessonsBatchToModule: PlatformContextValue['addLessonsBatchToModule'] = async (
    courseId,
    moduleId,
    lessons
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, message: 'Curso não encontrado.' };
    if (!lessons.length) return { ok: false, message: 'Nenhuma aula para publicar.' };
    const newLessons = lessons.map((les) => buildCleanLesson(generateId('LES'), les));
    const nextModules = target.modules.map((m) =>
      m.id === moduleId ? { ...m, lessons: [...m.lessons, ...newLessons] } : m
    );
    try {
      await updateDoc(doc(db, 'courses', courseId), {
        modules: nextModules,
        updatedAt: serverTimestamp(),
      });
      return {
        ok: true,
        message:
          newLessons.length > 1
            ? `Aula publicada em ${newLessons.length} partes com sucesso!`
            : 'Aula guardada no módulo com sucesso!',
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.UPDATE,
        `courses/${courseId}`,
        'Erro ao publicar partes da aula.'
      );
    }
  };

  const updateLessonInModule: PlatformContextValue['updateLessonInModule'] = async (
    courseId,
    moduleId,
    lessonId,
    updates
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, message: 'Curso não encontrado.' };
    const updatedLesson = buildCleanLesson(lessonId, updates);
    const nextModules = target.modules.map((m) =>
      m.id === moduleId
        ? {
            ...m,
            lessons: m.lessons.map((l) => (l.id === lessonId ? updatedLesson : l)),
          }
        : m
    );
    try {
      await updateDoc(doc(db, 'courses', courseId), {
        modules: nextModules,
        updatedAt: serverTimestamp(),
      });
      return { ok: true, message: 'Vídeo, material e informações da aula atualizados!' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `courses/${courseId}`, 'Erro ao atualizar aula.');
    }
  };

  const deleteLessonFromModule: PlatformContextValue['deleteLessonFromModule'] = async (
    courseId,
    moduleId,
    lessonId
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, message: 'Curso não encontrado.' };
    const nextModules = target.modules.map((m) =>
      m.id === moduleId ? { ...m, lessons: m.lessons.filter((l) => l.id !== lessonId) } : m
    );
    try {
      await updateDoc(doc(db, 'courses', courseId), {
        modules: nextModules,
        updatedAt: serverTimestamp(),
      });
      return { ok: true, message: 'Lição removida.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `courses/${courseId}`, 'Erro ao remover aula.');
    }
  };

  const createBook: PlatformContextValue['createBook'] = async (payload) => {
    if (!currentUser || currentUser.status !== 'active') {
      return {
        ok: false,
        message: 'Inicie sessão com uma conta ativa para publicar livros.',
      };
    }
    const cleanTitle = clampStr(payload.title, 160);
    const cleanAuthor = clampStr(payload.author, 120);
    const cleanCategory = clampStr(payload.category, 80);
    const cleanDesc = clampStr(payload.description, 2000);
    if (cleanTitle.length < 2) {
      return { ok: false, message: 'O título do livro deve ter pelo menos 2 caracteres.' };
    }
    if (cleanAuthor.length < 2) {
      return { ok: false, message: 'O nome do autor deve ter pelo menos 2 caracteres.' };
    }
    if (cleanCategory.length < 2) {
      return { ok: false, message: 'A categoria do livro deve ter pelo menos 2 caracteres.' };
    }
    if (cleanDesc.length < 2) {
      return { ok: false, message: 'A descrição do livro deve ter pelo menos 2 caracteres.' };
    }
    const id = generateId('BK');
    const initialStatus: BookStatus =
      currentUser.role === 'main_admin' ? 'published' : 'pending_approval';
    try {
      const bookDoc: Record<string, unknown> = {
        id,
        title: cleanTitle,
        author: cleanAuthor,
        category: cleanCategory,
        description: cleanDesc,
        priceKz: Math.max(0, Math.round(payload.priceKz)),
        format: payload.format,
        stock: Math.max(0, Math.round(payload.stock)),
        imageUrl: clampStr(payload.imageUrl, 450000),
        sellerId: currentUser.id,
        sellerName: clampStr(currentUser.name, 120) || 'Formador',
        status: initialStatus,
        createdAt: serverTimestamp(),
      };
      const cleanFileUrl = clampStr(payload.fileUrl, 1500);
      const cleanFileName = clampStr(payload.fileName, 200);
      if (cleanFileUrl) bookDoc.fileUrl = cleanFileUrl;
      if (cleanFileName) bookDoc.fileName = cleanFileName;
      if (typeof payload.fileSizeBytes === 'number' && payload.fileSizeBytes >= 0) {
        bookDoc.fileSizeBytes = Math.min(70000000, Math.round(payload.fileSizeBytes));
      }
      await setDoc(doc(db, 'books', id), bookDoc);
      await writeAuditLog(
        currentUser,
        initialStatus === 'published' ? 'Livro Publicado' : 'Livro Submetido para Aprovação',
        `Livro "${cleanTitle}" registado com estado "${initialStatus}".`
      );
      return {
        ok: true,
        message:
          initialStatus === 'published'
            ? 'Livro publicado no catálogo!'
            : 'Livro registado! Será disponibilizado no catálogo após aprovação do Administrador Principal.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `books/${id}`, 'Erro ao publicar livro.');
    }
  };

  const updateBook: PlatformContextValue['updateBook'] = async (bookId, updates) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.books.find((b) => b.id === bookId);
    if (!target) return { ok: false, message: 'Livro não encontrado.' };
    try {
      const cleanUpdates: Record<string, unknown> = {};
      if (updates.title !== undefined) {
        const cleanTitle = clampStr(updates.title, 160);
        if (cleanTitle.length < 2) {
          return { ok: false, message: 'O título do livro deve ter pelo menos 2 caracteres.' };
        }
        cleanUpdates.title = cleanTitle;
      }
      if (updates.author !== undefined) {
        const cleanAuthor = clampStr(updates.author, 120);
        if (cleanAuthor.length < 2) {
          return { ok: false, message: 'O nome do autor deve ter pelo menos 2 caracteres.' };
        }
        cleanUpdates.author = cleanAuthor;
      }
      if (updates.category !== undefined) {
        const cleanCategory = clampStr(updates.category, 80);
        if (cleanCategory.length < 2) {
          return { ok: false, message: 'A categoria do livro deve ter pelo menos 2 caracteres.' };
        }
        cleanUpdates.category = cleanCategory;
      }
      if (updates.description !== undefined) {
        const cleanDesc = clampStr(updates.description, 2000);
        if (cleanDesc.length < 2) {
          return { ok: false, message: 'A descrição do livro deve ter pelo menos 2 caracteres.' };
        }
        cleanUpdates.description = cleanDesc;
      }
      if (updates.priceKz !== undefined) {
        cleanUpdates.priceKz = Math.max(0, Math.round(updates.priceKz));
      }
      if (updates.format !== undefined) {
        cleanUpdates.format = updates.format;
      }
      if (updates.stock !== undefined) {
        cleanUpdates.stock = Math.max(0, Math.round(updates.stock));
      }
      if (updates.imageUrl !== undefined) {
        cleanUpdates.imageUrl = clampStr(updates.imageUrl, 450000);
      }
      if (updates.fileUrl !== undefined) {
        cleanUpdates.fileUrl = clampStr(updates.fileUrl, 1500);
      }
      if (updates.fileName !== undefined) {
        cleanUpdates.fileName = clampStr(updates.fileName, 200);
      }
      if (updates.fileSizeBytes !== undefined) {
        cleanUpdates.fileSizeBytes = Math.max(
          0,
          Math.min(70000000, Math.round(updates.fileSizeBytes))
        );
      }
      if (currentUser.role !== 'main_admin') {
        cleanUpdates.status = target.status === 'archived' ? 'archived' : 'pending_approval';
      }

      if (Object.keys(cleanUpdates).length === 0) {
        return { ok: true, message: 'Sem alterações para guardar.' };
      }

      await updateDoc(doc(db, 'books', bookId), cleanUpdates);
      await writeAuditLog(currentUser, 'Livro Atualizado', `Livro "${target.title}" editado.`);
      return { ok: true, message: 'Livro atualizado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `books/${bookId}`, 'Erro ao atualizar livro.');
    }
  };

  const setBookStatus: PlatformContextValue['setBookStatus'] = async (bookId, status) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    if ((status === 'published' || status === 'rejected') && currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message: 'Apenas o Administrador Principal pode aprovar ou rejeitar livros.',
      };
    }
    const target = state.books.find((b) => b.id === bookId);
    if (!target) return { ok: false, message: 'Livro não encontrado.' };
    try {
      await updateDoc(doc(db, 'books', bookId), { status });
      await writeAuditLog(
        currentUser,
        'Estado do Livro',
        `Livro "${target.title}" alterado para ${status}.`
      );
      return { ok: true, message: 'Estado do livro atualizado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `books/${bookId}`, 'Erro ao atualizar estado do livro.');
    }
  };

  const deleteBook: PlatformContextValue['deleteBook'] = async (bookId, justification) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const target = state.books.find((b) => b.id === bookId);
    if (!target) return { ok: false, message: 'Livro não encontrado.' };

    if (currentUser.role === 'aux_admin') {
      const reqId = generateId('REQ');
      try {
        await setDoc(doc(db, 'adminRequests', reqId), {
          id: reqId,
          requestedById: currentUser.id,
          requestedByName: clampStr(currentUser.name, 120) || 'Admin Auxiliar',
          type: 'delete_book' as AdminRequestType,
          targetId: target.id,
          targetLabel: clampStr(`Remover livro: ${target.title}`, 200),
          payload: { bookId: target.id },
          justification: clampStr(
            justification || 'Solicitação de remoção pelo Administrador Auxiliar.',
            1000
          ),
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        await writeAuditLog(
          currentUser,
          'Pedido de Alteração Submetido',
          `Solicitou remoção do livro "${target.title}".`
        );
        return { ok: true, message: 'Pedido enviado para aprovação do Administrador Principal.' };
      } catch (err) {
        return handleMutationError(
          err,
          OperationType.CREATE,
          `adminRequests/${reqId}`,
          'Erro ao submeter pedido de remoção.'
        );
      }
    }

    try {
      await deleteDoc(doc(db, 'books', bookId));
      await writeAuditLog(currentUser, 'Livro Removido', `Livro "${target.title}" removido.`);
      return { ok: true, message: 'Livro removido com sucesso.' };
    } catch (err) {
      return handleMutationError(err, OperationType.DELETE, `books/${bookId}`, 'Erro ao remover livro.');
    }
  };

  const purchaseCourse: PlatformContextValue['purchaseCourse'] = async (
    courseId,
    paymentMethod,
    paymentReference,
    proof
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão para comprar este curso.' };
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'A sua conta encontra-se suspensa e não pode efetuar compras.' };
    }
    if (platformStatus.isNeutralized && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'A plataforma está temporariamente neutralizada pelo Administrador Principal.' };
    }

    const course = state.courses.find((c) => c.id === courseId);
    if (!course) return { ok: false, message: 'Curso não encontrado.' };
    if (course.status !== 'published') {
      return {
        ok: false,
        message: 'Este curso ainda aguarda aprovação do Administrador Principal para venda.',
      };
    }

    if (state.enrollments.some((e) => e.studentId === currentUser.id && e.courseId === courseId)) {
      return { ok: false, message: 'Já está inscrito neste curso.' };
    }
    if (
      state.orders.some(
        (o) =>
          o.buyerId === currentUser.id &&
          o.itemType === 'course' &&
          o.itemId === courseId &&
          o.status === 'pending_verification'
      )
    ) {
      return {
        ok: false,
        message:
          'Já existe um pedido de compra deste curso a aguardar aprovação do Administrador Principal.',
      };
    }

    const isWallet = paymentMethod === 'Saldo da Carteira KLASSORA';
    const gross = course.priceKz;
    if (isWallet) {
      const walletBalance = getCreatorFinancials(currentUser.id).availableBalanceKz;
      if (walletBalance < gross) {
        return {
          ok: false,
          message: `Saldo insuficiente na carteira (${walletBalance.toLocaleString('pt-AO')} Kz). Faça um depósito na sua área "Depósito" para completar ${gross.toLocaleString('pt-AO')} Kz.`,
        };
      }
    } else if (!proof?.proofUrl || proof.proofUrl.trim().length < 5) {
      return {
        ok: false,
        message:
          'É obrigatório anexar o comprovativo de transferência bancária para o Administrador Principal validar a compra.',
      };
    }

    const commission = Math.round(gross * 0.2);
    const net = gross - commission;
    const orderId = generateId('ORD');
    const refPrefix = isWallet ? 'CART' : 'REF';

    const orderDoc: Record<string, unknown> = {
      id: orderId,
      buyerId: currentUser.id,
      buyerName: clampStr(currentUser.name, 120),
      sellerId: course.instructorId,
      sellerName: clampStr(course.instructorName, 120),
      itemType: 'course',
      itemId: course.id,
      itemTitle: clampStr(course.title, 200),
      grossAmountKz: gross,
      platformCommissionKz: commission,
      sellerNetKz: net,
      paymentMethod: clampStr(paymentMethod || 'Transferência Bancária', 120),
      paymentReference: clampStr(
        paymentReference || `${refPrefix}-${Math.floor(10000 + Math.random() * 89999)}`,
        80
      ),
      status: 'pending_verification',
      createdAt: serverTimestamp(),
    };
    if (proof?.proofUrl) orderDoc.proofUrl = clampStr(proof.proofUrl, 500);
    if (proof?.proofFileName) orderDoc.proofFileName = clampStr(proof.proofFileName, 200);

    try {
      await setDoc(doc(db, 'orders', orderId), orderDoc);
      await writeAuditLog(
        currentUser,
        'Compra de Curso Submetida para Aprovação',
        `${currentUser.name} submeteu compra de "${course.title}" (${gross} Kz · Método: ${paymentMethod || 'Transferência'}). Aguarda análise e aprovação do Administrador Principal.`
      );
      return {
        ok: true,
        message:
          'Pagamento e comprovativo enviados! As vídeo aulas serão desbloqueadas assim que o Administrador Principal aprovar o pedido.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `orders/${orderId}`, 'Erro ao registar pedido de compra.');
    }
  };

  const purchaseBook: PlatformContextValue['purchaseBook'] = async (
    bookId,
    paymentMethod,
    paymentReference,
    proof
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão para comprar este livro.' };
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'A sua conta encontra-se suspensa e não pode efetuar compras.' };
    }
    if (platformStatus.isNeutralized && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'A plataforma está temporariamente neutralizada pelo Administrador Principal.' };
    }

    const book = state.books.find((b) => b.id === bookId);
    if (!book) return { ok: false, message: 'Livro não encontrado.' };
    if (book.status !== 'published') {
      return {
        ok: false,
        message: 'Este livro ainda aguarda aprovação do Administrador Principal para venda.',
      };
    }

    if (
      state.orders.some(
        (o) =>
          o.buyerId === currentUser.id &&
          o.itemType === 'book' &&
          o.itemId === bookId &&
          o.status === 'pending_verification'
      )
    ) {
      return {
        ok: false,
        message:
          'Já existe um pedido de compra deste livro a aguardar aprovação do Administrador Principal.',
      };
    }

    const isWallet = paymentMethod === 'Saldo da Carteira KLASSORA';
    const gross = book.priceKz;
    if (isWallet) {
      const walletBalance = getCreatorFinancials(currentUser.id).availableBalanceKz;
      if (walletBalance < gross) {
        return {
          ok: false,
          message: `Saldo insuficiente na carteira (${walletBalance.toLocaleString('pt-AO')} Kz). Faça um depósito na sua área "Depósito" para completar ${gross.toLocaleString('pt-AO')} Kz.`,
        };
      }
    } else if (!proof?.proofUrl || proof.proofUrl.trim().length < 5) {
      return {
        ok: false,
        message:
          'É obrigatório anexar o comprovativo de transferência bancária para o Administrador Principal validar a compra.',
      };
    }

    const commission = Math.round(gross * 0.2);
    const net = gross - commission;
    const orderId = generateId('ORD');
    const refPrefix = isWallet ? 'CART' : 'REF';

    const orderDoc: Record<string, unknown> = {
      id: orderId,
      buyerId: currentUser.id,
      buyerName: clampStr(currentUser.name, 120),
      sellerId: book.sellerId,
      sellerName: clampStr(book.sellerName, 120),
      itemType: 'book',
      itemId: book.id,
      itemTitle: clampStr(book.title, 200),
      grossAmountKz: gross,
      platformCommissionKz: commission,
      sellerNetKz: net,
      paymentMethod: clampStr(paymentMethod || 'Transferência Bancária', 120),
      paymentReference: clampStr(
        paymentReference || `${refPrefix}-${Math.floor(10000 + Math.random() * 89999)}`,
        80
      ),
      status: 'pending_verification',
      createdAt: serverTimestamp(),
    };
    if (proof?.proofUrl) orderDoc.proofUrl = clampStr(proof.proofUrl, 500);
    if (proof?.proofFileName) orderDoc.proofFileName = clampStr(proof.proofFileName, 200);

    try {
      await setDoc(doc(db, 'orders', orderId), orderDoc);
      await writeAuditLog(
        currentUser,
        'Compra de Livro Submetida para Aprovação',
        `${currentUser.name} submeteu compra do livro "${book.title}" (${gross} Kz · Método: ${paymentMethod || 'Transferência'}). Aguarda análise e aprovação do Administrador Principal.`
      );
      return {
        ok: true,
        message:
          'Pagamento e comprovativo enviados! O livro será disponibilizado após aprovação do Administrador Principal.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `orders/${orderId}`, 'Erro ao registar compra do livro.');
    }
  };

  const approveOrder: PlatformContextValue['approveOrder'] = async (orderId) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode aprovar pagamentos e libertar produtos.' };
    }
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, message: 'Pedido não encontrado.' };
    if (order.status !== 'pending_verification') {
      return { ok: false, message: 'Este pedido já foi analisado.' };
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', orderId), {
        status: 'confirmed',
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
      });

      if (order.itemType === 'course') {
        const alreadyEnrolled = state.enrollments.some(
          (e) => e.studentId === order.buyerId && e.courseId === order.itemId
        );
        if (!alreadyEnrolled) {
          const enrId = generateId('ENR');
          batch.set(doc(db, 'enrollments', enrId), {
            id: enrId,
            studentId: order.buyerId,
            instructorId: order.sellerId,
            courseId: order.itemId,
            completedLessonIds: [],
            enrolledAt: serverTimestamp(),
            lastAccessedAt: serverTimestamp(),
          });
        }
      } else if (order.itemType === 'virtual_room') {
        const accessId = `${order.itemId}_${order.buyerId}`;
        batch.set(doc(db, 'virtualRoomAccess', accessId), {
          id: accessId,
          roomId: order.itemId,
          studentId: order.buyerId,
          studentName: clampStr(order.buyerName, 120),
          instructorId: order.sellerId,
          grantedAt: serverTimestamp(),
        });
      } else if (order.itemType === 'virtual_room_fee') {
        batch.update(doc(db, 'virtualRooms', order.itemId), {
          instructorPaid: true,
          instructorPaidAt: serverTimestamp(),
          status: 'published',
          updatedAt: serverTimestamp(),
        });
      } else if (order.itemType === 'virtual_room_class_fee') {
        const roomSnap = await getDoc(doc(db, 'virtualRooms', order.itemId));
        if (!roomSnap.exists()) {
          return { ok: false, message: 'A sala virtual vinculada a este crédito não existe.' };
        }
        const currentCredits =
          typeof roomSnap.data().paidClassCredits === 'number'
            ? roomSnap.data().paidClassCredits
            : 0;
        batch.update(doc(db, 'virtualRooms', order.itemId), {
          paidClassCredits: currentCredits + 1,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      await writeAuditLog(
        currentUser,
        'Compra Aprovada e Produto Libertado',
        `Pedido ${order.id} (${order.itemTitle} — ${order.buyerName}) aprovado pelo Administrador Principal.`
      );
      try {
        const msgId = generateId('MSG');
        await setDoc(doc(db, 'messages', msgId), {
          id: msgId,
          senderId: currentUser.id,
          senderName: clampStr(currentUser.name, 120),
          senderRole: currentUser.role,
          recipientId: order.buyerId,
          recipientName: clampStr(order.buyerName, 120),
          recipientRole: 'student',
          subject: clampStr(`Compra Aprovada · ${order.itemTitle}`, 160),
          body: clampStr(
            `Olá ${order.buyerName}, o Administrador Principal validou o pagamento e liberou o acesso a "${order.itemTitle}". Já pode aceder ao conteúdo completo na plataforma!`,
            2000
          ),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Não bloqueia aprovação caso perfil público do destinatário não exista
      }
      return {
        ok: true,
        message: `Pagamento aprovado! "${order.itemTitle}" foi desbloqueado para ${order.buyerName}.`,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `orders/${orderId}`, 'Erro ao aprovar compra.');
    }
  };

  const rejectOrder: PlatformContextValue['rejectOrder'] = async (orderId, reason) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode rejeitar pagamentos.' };
    }
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, message: 'Pedido não encontrado.' };
    if (order.status !== 'pending_verification') {
      return { ok: false, message: 'Este pedido já foi analisado.' };
    }
    const cleanReason = clampStr(
      reason || 'Comprovativo bancário ilegível ou pagamento não localizado.',
      400
    );
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'rejected',
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
        rejectionReason: cleanReason,
      });

      await writeAuditLog(
        currentUser,
        'Compra Rejeitada',
        `Pedido ${order.id} (${order.itemTitle} — ${order.buyerName}) rejeitado. Motivo: ${cleanReason}`
      );
      try {
        const msgId = generateId('MSG');
        await setDoc(doc(db, 'messages', msgId), {
          id: msgId,
          senderId: currentUser.id,
          senderName: clampStr(currentUser.name, 120),
          senderRole: currentUser.role,
          recipientId: order.buyerId,
          recipientName: clampStr(order.buyerName, 120),
          recipientRole: 'student',
          subject: clampStr(`Pagamento Rejeitado · ${order.itemTitle}`, 160),
          body: clampStr(
            `Olá ${order.buyerName}, o pagamento do produto "${order.itemTitle}" não foi aprovado. Motivo: ${cleanReason}`,
            2000
          ),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Não bloqueia rejeição caso perfil público não exista
      }
      return { ok: true, message: 'Pagamento rejeitado e comprador notificado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `orders/${orderId}`, 'Erro ao rejeitar compra.');
    }
  };

  const hasPendingOrder: PlatformContextValue['hasPendingOrder'] = (
    itemType,
    itemId,
    buyerId
  ) => {
    const uid = buyerId || currentUser?.id;
    if (!uid) return false;
    return state.orders.some(
      (o) =>
        o.buyerId === uid &&
        o.itemType === itemType &&
        o.itemId === itemId &&
        o.status === 'pending_verification'
    );
  };

  const toggleLessonComplete: PlatformContextValue['toggleLessonComplete'] = async (
    courseId,
    lessonId
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const course = state.courses.find((c) => c.id === courseId);
    const enrollment = state.enrollments.find(
      (e) => e.studentId === currentUser.id && e.courseId === courseId
    );
    if (!course || !enrollment) return { ok: false, message: 'Inscrição não encontrada.' };

    const exists = enrollment.completedLessonIds.includes(lessonId);
    const updatedCompleted = exists
      ? enrollment.completedLessonIds.filter((id) => id !== lessonId)
      : [...enrollment.completedLessonIds, lessonId];

    const totalLessons = getCourseTotalLessons(course.modules);
    const alreadyHasCert = state.certificates.some(
      (c) => c.studentId === currentUser.id && c.courseId === courseId
    );
    const shouldIssueCert =
      totalLessons > 0 && updatedCompleted.length >= totalLessons && !alreadyHasCert;

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'enrollments', enrollment.id), {
        completedLessonIds: updatedCompleted,
        lastAccessedAt: serverTimestamp(),
      });

      let certCode = '';
      if (shouldIssueCert) {
        const certId = generateId('CERT');
        certCode = generateVerificationCode();
        const totalHours = Math.max(1, Math.round(getCourseTotalMinutes(course.modules) / 60));
        batch.set(doc(db, 'certificates', certId), {
          id: certId,
          verificationCode: certCode,
          studentId: currentUser.id,
          studentName: clampStr(currentUser.name, 120),
          instructorId: course.instructorId,
          courseId: course.id,
          courseTitle: clampStr(course.title, 200),
          instructorName: clampStr(course.instructorName, 120),
          totalHours,
          issuedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (shouldIssueCert) {
        await writeAuditLog(
          currentUser,
          'Certificado Digital Emitido',
          `Certificado ${certCode} emitido para ${currentUser.name} no curso "${course.title}".`
        );
        return {
          ok: true,
          message: 'Parabéns! Concluiu 100% do curso e o seu Certificado Digital foi emitido.',
        };
      }

      return {
        ok: true,
        message: exists ? 'Lição marcada como pendente.' : 'Lição concluída!',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `enrollments/${enrollment.id}`, 'Erro ao atualizar progresso da aula.');
    }
  };

  const getEnrollment = (courseId: string, studentId?: string) => {
    const uid = studentId || currentUser?.id;
    if (!uid) return undefined;
    return state.enrollments.find((e) => e.studentId === uid && e.courseId === courseId);
  };

  const isEnrolled = (courseId: string, studentId?: string) =>
    Boolean(getEnrollment(courseId, studentId));

  const hasPurchasedBook = (bookId: string, buyerId?: string) => {
    const uid = buyerId || currentUser?.id;
    if (!uid) return false;
    return state.orders.some(
      (o) =>
        o.buyerId === uid &&
        o.itemType === 'book' &&
        o.itemId === bookId &&
        o.status === 'confirmed'
    );
  };

  const hasVirtualRoomAccess = (roomId: string, userId?: string): boolean => {
    const uid = userId || currentUser?.id;
    if (!uid) return false;
    if (currentUser && uid === currentUser.id && (currentUser.role === 'main_admin' || currentUser.role === 'aux_admin')) {
      return true;
    }
    const room = state.virtualRooms.find((r) => r.id === roomId);
    if (room && room.instructorId === uid) return true;
    return state.virtualRoomAccess.some((a) => a.roomId === roomId && a.studentId === uid);
  };

  const createVirtualRoom: PlatformContextValue['createVirtualRoom'] = async (payload) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão para criar uma sala virtual.' };
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'A sua conta encontra-se suspensa.' };
    }
    if (platformStatus.isNeutralized && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'A plataforma está temporariamente neutralizada.' };
    }
    const title = clampStr(payload.title, 160);
    const category = clampStr(payload.category, 80);
    const description = clampStr(payload.description, 2000);
    const scheduleLabel = clampStr(payload.scheduleLabel, 120);
    const priceKz = Math.max(0, Math.round(Number(payload.priceKz) || 0));

    if (title.length < 3 || description.length < 5 || scheduleLabel.length < 2) {
      return { ok: false, message: 'Preencha título, descrição e horário da sala virtual.' };
    }

    const roomId = generateId('VRM');
    const isMainAdmin = currentUser.role === 'main_admin';
    const initialStatus: VirtualRoomStatus = isMainAdmin ? 'published' : 'pending_approval';
    const packageFeeKz =
      platformStatus.virtualRoomPackageFeeKz ?? DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ;
    const perClassFeeKz =
      platformStatus.virtualRoomClassFeeKz ?? DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ;
    const linkedCourse = payload.courseId
      ? state.courses.find((c) => c.id === payload.courseId)
      : undefined;

    const roomDoc: Record<string, unknown> = {
      id: roomId,
      title,
      category: category || 'Geral',
      description,
      priceKz,
      scheduleLabel,
      instructorId: currentUser.id,
      instructorName: clampStr(currentUser.name, 120),
      instructorPaid: isMainAdmin,
      packageFeeKz,
      perClassFeeKz,
      paidClassCredits: 0,
      classesConducted: 0,
      isLive: false,
      status: initialStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (linkedCourse) {
      roomDoc.courseId = linkedCourse.id;
      roomDoc.courseTitle = clampStr(linkedCourse.title, 200);
    }

    try {
      await setDoc(doc(db, 'virtualRooms', roomId), roomDoc);
      await writeAuditLog(
        currentUser,
        'Sala Virtual Criada',
        `Sala virtual "${title}" criada por ${currentUser.name} (Aluno: ${priceKz} Kz · Pacote Formador: ${packageFeeKz} Kz · Aula: ${perClassFeeKz} Kz).`
      );
      return {
        ok: true,
        roomId,
        message: isMainAdmin
          ? 'Sala Virtual criada e publicada com sucesso!'
          : `Sala Virtual criada! Pague agora o pacote de ativação (${packageFeeKz.toLocaleString('pt-AO')} Kz) para que o Administrador Principal ative a sala.`,
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.CREATE,
        `virtualRooms/${roomId}`,
        'Erro ao criar sala virtual.'
      );
    }
  };

  const setVirtualRoomStatus: PlatformContextValue['setVirtualRoomStatus'] = async (
    roomId,
    status
  ) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode aprovar ou alterar o estado de salas virtuais.' };
    }
    try {
      await updateDoc(doc(db, 'virtualRooms', roomId), {
        status,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Estado da Sala Virtual Atualizado',
        `Sala virtual ${roomId} alterada para "${status}".`
      );
      return {
        ok: true,
        message:
          status === 'published'
            ? 'Sala Virtual aprovada e publicada para venda!'
            : 'Estado da Sala Virtual atualizado.',
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.UPDATE,
        `virtualRooms/${roomId}`,
        'Erro ao atualizar estado da sala virtual.'
      );
    }
  };

  const toggleVirtualRoomLive: PlatformContextValue['toggleVirtualRoomLive'] = async (
    roomId,
    isLive
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const room = state.virtualRooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, message: 'Sala virtual não encontrada.' };
    const isMainAdmin = currentUser.role === 'main_admin';
    if (room.instructorId !== currentUser.id && !isMainAdmin) {
      return {
        ok: false,
        message: 'Apenas o formador da sala ou o Administrador Principal pode abrir ou encerrar a sessão.',
      };
    }

    if (isLive && !isMainAdmin) {
      if (room.status !== 'published' || room.instructorPaid === false) {
        return {
          ok: false,
          message:
            'Pague primeiro o pacote da Sala Virtual e aguarde a aprovação do Administrador Principal antes de iniciar aulas ao vivo.',
        };
      }
      const credits = typeof room.paidClassCredits === 'number' ? room.paidClassCredits : 0;
      if (credits < 1) {
        const classFee =
          typeof room.perClassFeeKz === 'number'
            ? room.perClassFeeKz
            : platformStatus.virtualRoomClassFeeKz ?? DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ;
        return {
          ok: false,
          message: `Sem créditos de aula ao vivo disponíveis. Cada aula dada na sala virtual requer pagamento de ${classFee.toLocaleString('pt-AO')} Kz e aprovação do Administrador Principal.`,
        };
      }
      try {
        const conducted =
          typeof room.classesConducted === 'number' ? room.classesConducted : 0;
        await updateDoc(doc(db, 'virtualRooms', roomId), {
          isLive: true,
          paidClassCredits: credits - 1,
          classesConducted: conducted + 1,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(
          currentUser,
          'Aula Ao Vivo Iniciada',
          `Formador ${currentUser.name} iniciou aula na sala "${room.title}" (1 crédito consumido · restam ${credits - 1}).`
        );
        return {
          ok: true,
          message: `Aula ao vivo iniciada! (1 crédito consumido · restam ${credits - 1} crédito(s) de aula).`,
        };
      } catch (err) {
        return handleMutationError(
          err,
          OperationType.UPDATE,
          `virtualRooms/${roomId}`,
          'Erro ao iniciar aula ao vivo.'
        );
      }
    }

    try {
      await updateDoc(doc(db, 'virtualRooms', roomId), {
        isLive,
        updatedAt: serverTimestamp(),
      });
      return {
        ok: true,
        message: isLive
          ? 'Sala Virtual está agora AO VIVO para os alunos!'
          : 'Sessão ao vivo encerrada.',
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.UPDATE,
        `virtualRooms/${roomId}`,
        'Erro ao alterar estado ao vivo da sala.'
      );
    }
  };

  const deleteVirtualRoom: PlatformContextValue['deleteVirtualRoom'] = async (roomId) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const room = state.virtualRooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, message: 'Sala virtual não encontrada.' };
    if (room.instructorId !== currentUser.id && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Sem permissão para remover esta sala virtual.' };
    }
    try {
      await deleteDoc(doc(db, 'virtualRooms', roomId));
      await writeAuditLog(
        currentUser,
        'Sala Virtual Removida',
        `Sala virtual "${room.title}" removida por ${currentUser.name}.`
      );
      return { ok: true, message: 'Sala virtual removida com sucesso.' };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.DELETE,
        `virtualRooms/${roomId}`,
        'Erro ao remover sala virtual.'
      );
    }
  };

  const purchaseVirtualRoom: PlatformContextValue['purchaseVirtualRoom'] = async (
    roomId,
    paymentMethod,
    paymentReference,
    proof
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão para adquirir este pacote de sala virtual.' };
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'A sua conta encontra-se suspensa e não pode efetuar compras.' };
    }
    if (platformStatus.isNeutralized && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'A plataforma está temporariamente neutralizada pelo Administrador Principal.' };
    }

    const room = state.virtualRooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, message: 'Sala virtual não encontrada.' };
    if (room.status !== 'published' || room.instructorPaid === false) {
      return {
        ok: false,
        message:
          'Esta sala virtual ainda aguarda ativação pelo formador e aprovação do Administrador Principal.',
      };
    }
    if (hasVirtualRoomAccess(roomId, currentUser.id)) {
      return { ok: false, message: 'Já tem acesso aprovado a esta sala virtual.' };
    }
    if (
      state.orders.some(
        (o) =>
          o.buyerId === currentUser.id &&
          o.itemType === 'virtual_room' &&
          o.itemId === roomId &&
          o.status === 'pending_verification'
      )
    ) {
      return {
        ok: false,
        message:
          'Já existe um pedido de acesso a esta sala virtual a aguardar aprovação do Administrador Principal.',
      };
    }

    const isWallet = paymentMethod === 'Saldo da Carteira KLASSORA';
    const gross = room.priceKz;
    if (isWallet) {
      const walletBalance = getCreatorFinancials(currentUser.id).availableBalanceKz;
      if (walletBalance < gross) {
        return {
          ok: false,
          message: `Saldo insuficiente na carteira (${walletBalance.toLocaleString('pt-AO')} Kz). Faça um depósito na sua área "Depósito" para completar ${gross.toLocaleString('pt-AO')} Kz.`,
        };
      }
    } else if (!proof?.proofUrl || proof.proofUrl.trim().length < 5) {
      return {
        ok: false,
        message:
          'É obrigatório anexar o comprovativo de transferência bancária para o Administrador Principal validar o pagamento.',
      };
    }

    const commission = Math.round(gross * 0.2);
    const net = gross - commission;
    const orderId = generateId('ORD');
    const refPrefix = isWallet ? 'CART' : 'REF';

    const orderDoc: Record<string, unknown> = {
      id: orderId,
      buyerId: currentUser.id,
      buyerName: clampStr(currentUser.name, 120),
      sellerId: room.instructorId,
      sellerName: clampStr(room.instructorName, 120),
      itemType: 'virtual_room',
      itemId: room.id,
      itemTitle: clampStr(room.title, 200),
      grossAmountKz: gross,
      platformCommissionKz: commission,
      sellerNetKz: net,
      paymentMethod: clampStr(paymentMethod || 'Transferência Bancária', 120),
      paymentReference: clampStr(
        paymentReference || `${refPrefix}-${Math.floor(10000 + Math.random() * 89999)}`,
        80
      ),
      status: 'pending_verification',
      createdAt: serverTimestamp(),
    };
    if (proof?.proofUrl) orderDoc.proofUrl = clampStr(proof.proofUrl, 500);
    if (proof?.proofFileName) orderDoc.proofFileName = clampStr(proof.proofFileName, 200);

    try {
      await setDoc(doc(db, 'orders', orderId), orderDoc);
      await writeAuditLog(
        currentUser,
        'Compra de Sala Virtual Submetida',
        `${currentUser.name} submeteu pedido para a sala virtual "${room.title}" (${gross} Kz · ${paymentMethod || 'Transferência'}). Aguarda aprovação do Administrador Principal.`
      );
      return {
        ok: true,
        message:
          'Pagamento e comprovativo enviados! O acesso à Sala Virtual (áudio, vídeo e chat) será libertado assim que o Administrador Principal aprovar.',
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.CREATE,
        `orders/${orderId}`,
        'Erro ao registar compra da sala virtual.'
      );
    }
  };

  const payVirtualRoomPackageFee: PlatformContextValue['payVirtualRoomPackageFee'] = async (
    roomId,
    paymentMethod,
    paymentReference,
    proof
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão para pagar o pacote da sala.' };
    const room = state.virtualRooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, message: 'Sala virtual não encontrada.' };
    if (room.instructorId !== currentUser.id && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o formador criador pode pagar o pacote desta sala.' };
    }
    if (room.instructorPaid === true) {
      return { ok: false, message: 'O pacote desta sala virtual já está pago e ativo.' };
    }
    if (
      state.orders.some(
        (o) =>
          o.buyerId === currentUser.id &&
          o.itemType === 'virtual_room_fee' &&
          o.itemId === roomId &&
          o.status === 'pending_verification'
      )
    ) {
      return {
        ok: false,
        message:
          'Já existe um pagamento do pacote desta sala a aguardar aprovação do Administrador Principal.',
      };
    }
    const fee =
      typeof room.packageFeeKz === 'number'
        ? room.packageFeeKz
        : platformStatus.virtualRoomPackageFeeKz ?? DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ;
    const isWallet = paymentMethod === 'Saldo da Carteira KLASSORA';
    if (isWallet) {
      const walletBalance = getCreatorFinancials(currentUser.id).availableBalanceKz;
      if (walletBalance < fee) {
        return {
          ok: false,
          message: `Saldo insuficiente (${walletBalance.toLocaleString('pt-AO')} Kz). Deposite saldo ou envie comprovativo bancário de ${fee.toLocaleString('pt-AO')} Kz.`,
        };
      }
    } else if (!proof?.proofUrl || proof.proofUrl.trim().length < 5) {
      return {
        ok: false,
        message:
          'É obrigatório anexar o comprovativo de transferência bancária para aprovação do Administrador Principal.',
      };
    }
    const orderId = generateId('ORD');
    const refPrefix = isWallet ? 'CART' : 'PKG';
    const orderDoc: Record<string, unknown> = {
      id: orderId,
      buyerId: currentUser.id,
      buyerName: clampStr(currentUser.name, 120),
      sellerId: 'KLASSORA',
      sellerName: 'KLASSORA Plataforma',
      itemType: 'virtual_room_fee',
      itemId: room.id,
      itemTitle: clampStr(`Pacote Sala Virtual: ${room.title}`, 200),
      grossAmountKz: fee,
      platformCommissionKz: fee,
      sellerNetKz: 0,
      paymentMethod: clampStr(paymentMethod || 'Transferência Bancária', 120),
      paymentReference: clampStr(
        paymentReference || `${refPrefix}-${Math.floor(10000 + Math.random() * 89999)}`,
        80
      ),
      status: 'pending_verification',
      createdAt: serverTimestamp(),
    };
    if (proof?.proofUrl) orderDoc.proofUrl = clampStr(proof.proofUrl, 500);
    if (proof?.proofFileName) orderDoc.proofFileName = clampStr(proof.proofFileName, 200);
    try {
      await setDoc(doc(db, 'orders', orderId), orderDoc);
      await writeAuditLog(
        currentUser,
        'Pagamento Pacote Sala Virtual',
        `Formador ${currentUser.name} submeteu pagamento do pacote da sala "${room.title}" (${fee} Kz).`
      );
      return {
        ok: true,
        message:
          'Pagamento do pacote submetido! Assim que o Administrador Principal aprovar, a sala será ativada e publicada para inscrição dos alunos.',
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.CREATE,
        `orders/${orderId}`,
        'Erro ao submeter pagamento do pacote da sala.'
      );
    }
  };

  const payVirtualRoomClassFee: PlatformContextValue['payVirtualRoomClassFee'] = async (
    roomId,
    paymentMethod,
    paymentReference,
    proof
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão para pagar uma aula ao vivo.' };
    const room = state.virtualRooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, message: 'Sala virtual não encontrada.' };
    if (room.instructorId !== currentUser.id && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o formador desta sala pode pagar créditos de aula.' };
    }
    if (room.instructorPaid === false) {
      return {
        ok: false,
        message: 'Pague e ative primeiro o pacote da sala virtual antes de comprar aulas ao vivo.',
      };
    }
    const fee =
      typeof room.perClassFeeKz === 'number'
        ? room.perClassFeeKz
        : platformStatus.virtualRoomClassFeeKz ?? DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ;
    const isWallet = paymentMethod === 'Saldo da Carteira KLASSORA';
    if (isWallet) {
      const walletBalance = getCreatorFinancials(currentUser.id).availableBalanceKz;
      if (walletBalance < fee) {
        return {
          ok: false,
          message: `Saldo insuficiente (${walletBalance.toLocaleString('pt-AO')} Kz). Deposite saldo ou envie comprovativo de ${fee.toLocaleString('pt-AO')} Kz.`,
        };
      }
    } else if (!proof?.proofUrl || proof.proofUrl.trim().length < 5) {
      return {
        ok: false,
        message:
          'É obrigatório anexar o comprovativo de transferência bancária para o Administrador Principal validar.',
      };
    }
    const orderId = generateId('ORD');
    const refPrefix = isWallet ? 'CART' : 'AULA';
    const orderDoc: Record<string, unknown> = {
      id: orderId,
      buyerId: currentUser.id,
      buyerName: clampStr(currentUser.name, 120),
      sellerId: 'KLASSORA',
      sellerName: 'KLASSORA Plataforma',
      itemType: 'virtual_room_class_fee',
      itemId: room.id,
      itemTitle: clampStr(`Crédito 1 Aula Ao Vivo: ${room.title}`, 200),
      grossAmountKz: fee,
      platformCommissionKz: fee,
      sellerNetKz: 0,
      paymentMethod: clampStr(paymentMethod || 'Transferência Bancária', 120),
      paymentReference: clampStr(
        paymentReference || `${refPrefix}-${Math.floor(10000 + Math.random() * 89999)}`,
        80
      ),
      status: 'pending_verification',
      createdAt: serverTimestamp(),
    };
    if (proof?.proofUrl) orderDoc.proofUrl = clampStr(proof.proofUrl, 500);
    if (proof?.proofFileName) orderDoc.proofFileName = clampStr(proof.proofFileName, 200);
    try {
      await setDoc(doc(db, 'orders', orderId), orderDoc);
      await writeAuditLog(
        currentUser,
        'Pagamento de Aula Ao Vivo Submetido',
        `Formador ${currentUser.name} submeteu taxa de 1 aula ao vivo na sala "${room.title}" (${fee} Kz).`
      );
      return {
        ok: true,
        message:
          'Taxa de aula ao vivo submetida! Após aprovação do Administrador Principal, +1 crédito de aula ficará disponível para abrir a sessão.',
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.CREATE,
        `orders/${orderId}`,
        'Erro ao submeter taxa de aula ao vivo.'
      );
    }
  };

  const updateVirtualRoomFees: PlatformContextValue['updateVirtualRoomFees'] = async (
    packageFeeKz,
    perClassFeeKz
  ) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message: 'Apenas o Administrador Principal pode definir as taxas das Salas Virtuais.',
      };
    }
    const cleanPkg = Math.round(Number(packageFeeKz) || 0);
    const cleanClass = Math.round(Number(perClassFeeKz) || 0);
    if (cleanPkg < 500 || cleanClass < 500) {
      return { ok: false, message: 'Os valores mínimos são 500 Kz para pacote e aula ao vivo.' };
    }
    try {
      await setDoc(
        doc(db, 'platformSettings', 'global'),
        {
          id: 'global',
          isNeutralized: platformStatus.isNeutralized,
          virtualRoomPackageFeeKz: cleanPkg,
          virtualRoomClassFeeKz: cleanClass,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await writeAuditLog(
        currentUser,
        'Taxas de Sala Virtual Atualizadas',
        `Pacote Formador: ${cleanPkg} Kz · Taxa por Aula Ao Vivo: ${cleanClass} Kz.`
      );
      return {
        ok: true,
        message: `Taxas atualizadas! Pacote Formador: ${cleanPkg.toLocaleString('pt-AO')} Kz · Aula Ao Vivo: ${cleanClass.toLocaleString('pt-AO')} Kz.`,
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.WRITE,
        'platformSettings/global',
        'Erro ao atualizar taxas de sala virtual.'
      );
    }
  };

  const updateVirtualRoomPrice: PlatformContextValue['updateVirtualRoomPrice'] = async (
    roomId,
    priceKz
  ) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const room = state.virtualRooms.find((r) => r.id === roomId);
    if (!room) return { ok: false, message: 'Sala virtual não encontrada.' };
    const isOwner = room.instructorId === currentUser.id;
    const isAdmin = currentUser.role === 'main_admin';
    if (!isOwner && !isAdmin) {
      return {
        ok: false,
        message: 'Apenas o formador da sala ou o administrador pode alterar o preço.',
      };
    }
    const cleanPrice = Math.max(0, Math.round(Number(priceKz) || 0));
    try {
      await updateDoc(doc(db, 'virtualRooms', roomId), {
        priceKz: cleanPrice,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Preço da Sala Virtual Atualizado',
        `Sala "${room.title}" atualizada para ${cleanPrice.toLocaleString('pt-AO')} Kz por aluno.`
      );
      return {
        ok: true,
        message: `Preço por aluno atualizado para ${cleanPrice.toLocaleString('pt-AO')} Kz!`,
      };
    } catch (err) {
      return handleMutationError(
        err,
        OperationType.UPDATE,
        `virtualRooms/${roomId}`,
        'Erro ao atualizar o preço da sala virtual.'
      );
    }
  };

  const getCreatorFinancials = (userId: string): CreatorFinancialSummary => {
    const userOrders = state.orders.filter(
      (o) => o.sellerId === userId && o.status === 'confirmed'
    );
    const grossSalesKz = userOrders.reduce((acc, o) => acc + o.grossAmountKz, 0);
    const platformCommissionKz = userOrders.reduce((acc, o) => acc + o.platformCommissionKz, 0);
    const netEarnedKz = userOrders.reduce((acc, o) => acc + o.sellerNetKz, 0);
    const depositedKz = state.deposits
      .filter((d) => d.userId === userId && d.status === 'confirmed')
      .reduce((acc, d) => acc + d.amountKz, 0);
    const walletSpentKz = state.orders
      .filter(
        (o) =>
          o.buyerId === userId &&
          (o.status === 'confirmed' || o.status === 'pending_verification') &&
          o.paymentMethod === 'Saldo da Carteira KLASSORA'
      )
      .reduce((acc, o) => acc + o.grossAmountKz, 0);
    const walletLockedYieldPrincipalKz = state.extraYields
      .filter(
        (y) =>
          y.userId === userId &&
          y.fundingMethod === 'Saldo da Carteira KLASSORA' &&
          y.status !== 'rejected' &&
          y.status !== 'cancelled'
      )
      .reduce((acc, y) => acc + y.principalKz, 0);
    const lockedYieldKz = state.extraYields
      .filter((y) => y.userId === userId && (y.status === 'active' || y.status === 'paused'))
      .reduce((acc, y) => acc + y.principalKz, 0);
    const maturedYields = state.extraYields.filter(
      (y) => y.userId === userId && y.status === 'matured'
    );
    const maturedYieldReturnKz = maturedYields.reduce((acc, y) => acc + y.totalReturnKz, 0);
    const maturedYieldBonusKz = maturedYields.reduce((acc, y) => acc + y.bonusKz, 0);
    const penaltiesKz = state.warnings
      .filter((w) => w.instructorId === userId && w.infractionLevel === 2)
      .reduce((acc, w) => acc + w.penaltyAmountKz, 0);
    const paidOutKz = state.payouts
      .filter((p) => p.recipientId === userId)
      .reduce((acc, p) => acc + p.amountKz, 0);
    const withdrawnGrossKz = state.withdrawals
      .filter((w) => w.userId === userId)
      .reduce((acc, w) => acc + w.grossAmountKz, 0);
    const availableBalanceKz = Math.max(
      0,
      netEarnedKz +
        depositedKz +
        maturedYieldReturnKz -
        penaltiesKz -
        paidOutKz -
        withdrawnGrossKz -
        walletSpentKz -
        walletLockedYieldPrincipalKz
    );
    return {
      grossSalesKz,
      platformCommissionKz,
      netEarnedKz,
      depositedKz,
      walletSpentKz,
      lockedYieldKz,
      maturedYieldReturnKz,
      maturedYieldBonusKz,
      penaltiesKz,
      paidOutKz,
      withdrawnGrossKz,
      availableBalanceKz,
    };
  };

  const issueWarning: PlatformContextValue['issueWarning'] = async (payload) => {
    if (!currentUser || !['main_admin', 'aux_admin'].includes(currentUser.role)) {
      return { ok: false, message: 'Apenas administradores podem aplicar medidas disciplinares.' };
    }
    const instructor = state.users.find((u) => u.id === payload.instructorId);
    if (!instructor) return { ok: false, message: 'Formador não encontrado.' };

    const penalty =
      payload.infractionLevel === 2 ? Math.max(0, Math.round(payload.penaltyAmountKz)) : 0;

    if (currentUser.role === 'aux_admin' && payload.infractionLevel === 2) {
      const reqId = generateId('REQ');
      try {
        await setDoc(doc(db, 'adminRequests', reqId), {
          id: reqId,
          requestedById: currentUser.id,
          requestedByName: clampStr(currentUser.name, 120),
          type: 'issue_penalty' as AdminRequestType,
          targetId: instructor.id,
          targetLabel: clampStr(
            `2.ª Infração (Penalização ${penalty.toLocaleString('pt-AO')} Kz) — ${instructor.name}`,
            200
          ),
          payload: {
            instructorId: instructor.id,
            infractionLevel: 2,
            reason: clampStr(payload.reason, 800),
            penaltyAmountKz: penalty,
          },
          justification: clampStr(payload.reason, 1000),
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        await writeAuditLog(
          currentUser,
          'Pedido de Penalização Submetido',
          `Solicitou 2.ª infração com penalização de ${penalty} Kz para ${instructor.name}.`
        );
        return {
          ok: true,
          message: 'Penalização submetida para aprovação do Administrador Principal.',
        };
      } catch (err) {
        return handleMutationError(err, OperationType.CREATE, `adminRequests/${reqId}`, 'Erro ao submeter pedido de penalização.');
      }
    }

    const warnId = generateId('WRN');
    try {
      await setDoc(doc(db, 'warnings', warnId), {
        id: warnId,
        instructorId: instructor.id,
        instructorName: clampStr(instructor.name, 120),
        infractionLevel: payload.infractionLevel,
        reason: clampStr(payload.reason, 800),
        penaltyAmountKz: penalty,
        acknowledgedByInstructor: false,
        issuedById: currentUser.id,
        issuedByName: clampStr(currentUser.name, 120),
        createdAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        payload.infractionLevel === 1
          ? 'Advertência Formal Emitida'
          : 'Penalização Financeira Aplicada',
        `${payload.infractionLevel}.ª Infração para ${instructor.name}${
          penalty > 0 ? ` (Penalização: ${penalty} Kz)` : ''
        }.`
      );
      return {
        ok: true,
        message:
          payload.infractionLevel === 1
            ? 'Advertência formal registada. O formador deverá confirmar digitalmente.'
            : 'Penalização financeira aplicada sobre o valor a receber do formador.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `warnings/${warnId}`, 'Erro ao registar advertência.');
    }
  };

  const acknowledgeWarning: PlatformContextValue['acknowledgeWarning'] = async (warningId) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão.' };
    const warning = state.warnings.find((w) => w.id === warningId);
    if (!warning || warning.instructorId !== currentUser.id) {
      return { ok: false, message: 'Advertência não encontrada.' };
    }
    try {
      await updateDoc(doc(db, 'warnings', warningId), {
        acknowledgedByInstructor: true,
        acknowledgedAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Confirmação Digital de Advertência',
        `${currentUser.name} confirmou digitalmente a receção da advertência ${warningId}.`
      );
      return { ok: true, message: 'Confirmação digital registada no seu histórico.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `warnings/${warningId}`, 'Erro ao confirmar advertência.');
    }
  };

  const recordPayout: PlatformContextValue['recordPayout'] = async (payload) => {
    if (!currentUser || !['main_admin', 'aux_admin'].includes(currentUser.role)) {
      return { ok: false, message: 'Apenas a administração pode confirmar pagamentos.' };
    }
    const recipient = state.users.find((u) => u.id === payload.recipientId);
    if (!recipient) return { ok: false, message: 'Destinatário não encontrado.' };

    const amount = Math.max(1, Math.round(payload.amountKz));
    const summary = getCreatorFinancials(recipient.id);
    if (amount > summary.availableBalanceKz) {
      return {
        ok: false,
        message: `O valor excede o saldo disponível a receber (${summary.availableBalanceKz.toLocaleString('pt-AO')} Kz).`,
      };
    }

    if (currentUser.role === 'aux_admin') {
      const reqId = generateId('REQ');
      try {
        await setDoc(doc(db, 'adminRequests', reqId), {
          id: reqId,
          requestedById: currentUser.id,
          requestedByName: clampStr(currentUser.name, 120),
          type: 'confirm_payout' as AdminRequestType,
          targetId: recipient.id,
          targetLabel: clampStr(
            `${recipient.name} — Liquidação de ${amount.toLocaleString('pt-AO')} Kz`,
            200
          ),
          payload: {
            amountKz: amount,
            method: clampStr(payload.method, 120),
            reference: clampStr(payload.reference, 80),
          },
          justification: clampStr(
            `Solicitação de liquidação administrativa (${payload.method}).`,
            1000
          ),
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        await writeAuditLog(
          currentUser,
          'Pedido de Liquidação Submetido',
          `Solicitou aprovação para pagar ${amount} Kz a ${recipient.name}.`
        );
        return {
          ok: true,
          message: 'Pedido de pagamento submetido para aprovação do Administrador Principal.',
        };
      } catch (err) {
        return handleMutationError(err, OperationType.CREATE, `adminRequests/${reqId}`, 'Erro ao submeter pedido de pagamento.');
      }
    }

    const payId = generateId('PAY');
    const refStr = clampStr(payload.reference || `LIQ-${Date.now().toString().slice(-5)}`, 80);
    try {
      await setDoc(doc(db, 'payouts', payId), {
        id: payId,
        recipientId: recipient.id,
        recipientName: clampStr(recipient.name, 120),
        amountKz: amount,
        method: clampStr(payload.method || 'Transferência Bancária IBAN', 120),
        reference: refStr,
        confirmedById: currentUser.id,
        confirmedByName: clampStr(currentUser.name, 120),
        createdAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Pagamento a Formador Confirmado',
        `Confirmada liquidação de ${amount} Kz para ${recipient.name} (Ref: ${refStr}).`
      );
      return { ok: true, message: 'Pagamento registado e confirmado com sucesso.' };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `payouts/${payId}`, 'Erro ao confirmar pagamento.');
    }
  };

  const requestWithdrawal: PlatformContextValue['requestWithdrawal'] = async (payload) => {
    if (!currentUser) {
      return { ok: false, message: 'Inicie sessão para solicitar um levantamento.' };
    }
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'A sua conta encontra-se suspensa e não pode efetuar levantamentos.' };
    }
    if (platformStatus.isNeutralized && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'A plataforma está temporariamente neutralizada pelo Administrador Principal.' };
    }

    const balanceBeforeKz = Math.round(getCreatorFinancials(currentUser.id).availableBalanceKz);
    if (balanceBeforeKz < 100) {
      return {
        ok: false,
        message: 'Não possui saldo disponível suficiente (mínimo de 100 Kz) para efetuar levantamento.',
      };
    }

    const grossAmountKz = Math.round(Number(payload.amountKz) || 0);
    if (grossAmountKz < 100) {
      return { ok: false, message: 'O valor mínimo para levantamento é de 100 Kz.' };
    }
    if (grossAmountKz > balanceBeforeKz) {
      return {
        ok: false,
        message: `O valor solicitado (${grossAmountKz.toLocaleString('pt-AO')} Kz) ultrapassa o seu saldo disponível (${balanceBeforeKz.toLocaleString('pt-AO')} Kz).`,
      };
    }

    const destination = clampStr(payload.destination, 160);
    if (destination.length < 4) {
      return {
        ok: false,
        message: 'Indique um destino válido (número Multicaixa Express ou IBAN bancário).',
      };
    }

    const adminFeeKz = Math.round(grossAmountKz * WITHDRAWAL_ADMIN_FEE_RATE);
    const netAmountKz = grossAmountKz - adminFeeKz;
    const remainingBalanceKz = balanceBeforeKz - grossAmountKz;
    const safeMethod: WithdrawalRecord['method'] =
      payload.method === 'Transferência Bancária IBAN'
        ? 'Transferência Bancária IBAN'
        : 'Multicaixa Express';
    const safeUserName = clampStr(currentUser.name || 'Utilizador KLASSORA', 120);
    const withdrawalId = generateId('WDR');
    const reference = `LEV-${Date.now().toString().slice(-6)}`;
    const nowIso = new Date().toISOString();

    try {
      await setDoc(doc(db, 'withdrawals', withdrawalId), {
        id: withdrawalId,
        userId: currentUser.id,
        userName: safeUserName.length >= 2 ? safeUserName : 'Utilizador KLASSORA',
        userRole: currentUser.role,
        grossAmountKz,
        adminFeeKz,
        netAmountKz,
        balanceBeforeKz,
        remainingBalanceKz,
        method: safeMethod,
        destination,
        reference,
        status: 'confirmed',
        createdAt: serverTimestamp(),
      });

      await writeAuditLog(
        currentUser,
        'Levantamento com Taxa Adm. 20%',
        `${currentUser.name} levantou ${grossAmountKz.toLocaleString('pt-AO')} Kz (Taxa Adm. 20%: ${adminFeeKz.toLocaleString('pt-AO')} Kz | Líquido: ${netAmountKz.toLocaleString('pt-AO')} Kz | Saldo restante: ${remainingBalanceKz.toLocaleString('pt-AO')} Kz) · Ref: ${reference}.`
      );

      const record: WithdrawalRecord = {
        id: withdrawalId,
        userId: currentUser.id,
        userName: safeUserName.length >= 2 ? safeUserName : 'Utilizador KLASSORA',
        userRole: currentUser.role,
        grossAmountKz,
        adminFeeKz,
        netAmountKz,
        balanceBeforeKz,
        remainingBalanceKz,
        method: safeMethod,
        destination,
        reference,
        status: 'confirmed',
        createdAt: nowIso,
      };

      return {
        ok: true,
        message: `Levantamento ${reference} confirmado! Recebe ${netAmountKz.toLocaleString('pt-AO')} Kz (taxa de 20%: ${adminFeeKz.toLocaleString('pt-AO')} Kz). Saldo restante: ${remainingBalanceKz.toLocaleString('pt-AO')} Kz.`,
        withdrawal: record,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `withdrawals/${withdrawalId}`, 'Erro ao processar levantamento.');
    }
  };

  const createDeposit: PlatformContextValue['createDeposit'] = async (payload) => {
    if (!currentUser) {
      return { ok: false, message: 'Inicie sessão para efetuar um depósito.' };
    }
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'A sua conta encontra-se suspensa e não pode efetuar depósitos.' };
    }
    if (platformStatus.isNeutralized && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'A plataforma está temporariamente neutralizada pelo Administrador Principal.' };
    }

    const amountKz = Math.round(Number(payload.amountKz) || 0);
    if (amountKz < 100 || amountKz > 100_000_000) {
      return {
        ok: false,
        message: 'Introduza um valor de depósito entre 100 Kz e 100.000.000 Kz.',
      };
    }

    const reference = clampStr(payload.reference, 80);
    if (reference.length < 4) {
      return {
        ok: false,
        message: 'Indique o número de referência bancária do depósito (mínimo 4 caracteres).',
      };
    }

    const proofUrl = clampStr(payload.proofUrl, 500);
    const proofFileName = clampStr(payload.proofFileName, 200);
    if (proofUrl.length < 5 || !proofFileName) {
      return {
        ok: false,
        message:
          'É obrigatório anexar o comprovativo da transferência bancária / depósito para aprovação do Administrador Principal.',
      };
    }

    const safeMethod: DepositRecord['method'] =
      payload.method === 'Transferência Bancária IBAN'
        ? 'Transferência Bancária IBAN'
        : payload.method === 'Depósito Presencial / Comprovativo'
        ? 'Depósito Presencial / Comprovativo'
        : 'Multicaixa Express';
    const safeUserName = clampStr(currentUser.name || 'Utilizador KLASSORA', 120);
    const cleanNotes = clampStr(payload.notes, 300);
    const balanceBeforeKz = Math.max(
      0,
      Math.round(getCreatorFinancials(currentUser.id).availableBalanceKz)
    );
    const balanceAfterKz = balanceBeforeKz + amountKz;
    const depositId = generateId('DEP');
    const nowIso = new Date().toISOString();

    const docPayload: Record<string, unknown> = {
      id: depositId,
      userId: currentUser.id,
      userName: safeUserName.length >= 2 ? safeUserName : 'Utilizador KLASSORA',
      userRole: currentUser.role,
      amountKz,
      balanceBeforeKz,
      balanceAfterKz,
      method: safeMethod,
      reference,
      proofUrl,
      proofFileName,
      status: 'pending_approval',
      createdAt: serverTimestamp(),
    };
    if (cleanNotes) docPayload.notes = cleanNotes;

    try {
      await setDoc(doc(db, 'deposits', depositId), docPayload);

      await writeAuditLog(
        currentUser,
        'Depósito Submetido para Análise',
        `${currentUser.name} submeteu depósito de ${amountKz.toLocaleString('pt-AO')} Kz via ${safeMethod} (Ref: ${reference}) com comprovativo "${proofFileName}" para análise do Administrador Principal.`
      );

      const record: DepositRecord = {
        id: depositId,
        userId: currentUser.id,
        userName: safeUserName.length >= 2 ? safeUserName : 'Utilizador KLASSORA',
        userRole: currentUser.role,
        amountKz,
        balanceBeforeKz,
        balanceAfterKz,
        method: safeMethod,
        reference,
        proofUrl,
        proofFileName,
        notes: cleanNotes || undefined,
        status: 'pending_approval',
        createdAt: nowIso,
      };

      return {
        ok: true,
        message: `Depósito de ${amountKz.toLocaleString('pt-AO')} Kz e comprovativo enviados ao Administrador Principal! O saldo será creditado assim que o comprovativo for aprovado.`,
        deposit: record,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `deposits/${depositId}`, 'Erro ao enviar depósito.');
    }
  };

  const approveDeposit: PlatformContextValue['approveDeposit'] = async (depositId) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode aprovar depósitos.' };
    }
    const deposit = state.deposits.find((d) => d.id === depositId);
    if (!deposit) return { ok: false, message: 'Depósito não encontrado.' };
    if (deposit.status !== 'pending_approval') {
      return { ok: false, message: 'Este depósito já foi analisado.' };
    }

    const balanceBeforeKz = Math.max(
      0,
      Math.round(getCreatorFinancials(deposit.userId).availableBalanceKz)
    );
    const balanceAfterKz = balanceBeforeKz + deposit.amountKz;

    try {
      await updateDoc(doc(db, 'deposits', depositId), {
        status: 'confirmed',
        balanceBeforeKz,
        balanceAfterKz,
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
      });

      await writeAuditLog(
        currentUser,
        'Depósito Aprovado',
        `Depósito ${deposit.id} de ${deposit.userName} (${deposit.amountKz.toLocaleString('pt-AO')} Kz) aprovado e creditado na carteira.`
      );
      try {
        const msgId = generateId('MSG');
        await setDoc(doc(db, 'messages', msgId), {
          id: msgId,
          senderId: currentUser.id,
          senderName: clampStr(currentUser.name, 120),
          senderRole: currentUser.role,
          recipientId: deposit.userId,
          recipientName: clampStr(deposit.userName, 120),
          recipientRole: deposit.userRole,
          subject: clampStr(`Depósito Aprovado · ${deposit.amountKz.toLocaleString('pt-AO')} Kz`, 160),
          body: clampStr(
            `Olá ${deposit.userName}, o Administrador Principal aprovou o seu comprovativo e creditou ${deposit.amountKz.toLocaleString('pt-AO')} Kz na sua carteira digital KLASSORA.`,
            2000
          ),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Não bloqueia aprovação caso perfil público não exista
      }
      return {
        ok: true,
        message: `Depósito de ${deposit.amountKz.toLocaleString('pt-AO')} Kz aprovado e creditado na carteira de ${deposit.userName}!`,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `deposits/${depositId}`, 'Erro ao aprovar depósito.');
    }
  };

  const rejectDeposit: PlatformContextValue['rejectDeposit'] = async (depositId, reason) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode rejeitar depósitos.' };
    }
    const deposit = state.deposits.find((d) => d.id === depositId);
    if (!deposit) return { ok: false, message: 'Depósito não encontrado.' };
    if (deposit.status !== 'pending_approval') {
      return { ok: false, message: 'Este depósito já foi analisado.' };
    }

    const cleanReason = clampStr(
      reason || 'Comprovativo bancário inválido ou transferência não confirmada.',
      400
    );

    try {
      await updateDoc(doc(db, 'deposits', depositId), {
        status: 'rejected',
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
        rejectionReason: cleanReason,
      });

      await writeAuditLog(
        currentUser,
        'Depósito Rejeitado',
        `Depósito ${deposit.id} de ${deposit.userName} rejeitado. Motivo: ${cleanReason}`
      );
      try {
        const msgId = generateId('MSG');
        await setDoc(doc(db, 'messages', msgId), {
          id: msgId,
          senderId: currentUser.id,
          senderName: clampStr(currentUser.name, 120),
          senderRole: currentUser.role,
          recipientId: deposit.userId,
          recipientName: clampStr(deposit.userName, 120),
          recipientRole: deposit.userRole,
          subject: clampStr(`Depósito Rejeitado · ${deposit.reference}`, 160),
          body: clampStr(
            `Olá ${deposit.userName}, o seu comprovativo de depósito (${deposit.amountKz.toLocaleString('pt-AO')} Kz) foi rejeitado. Motivo: ${cleanReason}`,
            2000
          ),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Não bloqueia rejeição caso perfil público não exista
      }
      return { ok: true, message: 'Depósito rejeitado e utilizador notificado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `deposits/${depositId}`, 'Erro ao rejeitar depósito.');
    }
  };

  const createExtraYield: PlatformContextValue['createExtraYield'] = async (payload) => {
    if (!currentUser) {
      return { ok: false, message: 'Inicie sessão para aplicar em Rendimentos Extras.' };
    }
    if (currentUser.status !== 'active') {
      return { ok: false, message: 'A sua conta encontra-se suspensa e não pode ativar Rendimentos Extras.' };
    }
    if (platformStatus.isNeutralized && currentUser.role !== 'main_admin') {
      return { ok: false, message: 'A plataforma está temporariamente neutralizada pelo Administrador Principal.' };
    }
    if (platformStatus.extraYieldsEnabled === false && currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message:
          platformStatus.extraYieldsPausedReason ||
          'Os pedidos de Rendimento Extra estão temporariamente pausados pelo Administrador Principal.',
      };
    }

    const plan = EXTRA_YIELD_PLANS.find((p) => p.id === payload.planId);
    if (!plan) {
      return { ok: false, message: 'Selecione um plano de rendimento válido.' };
    }

    const walletBalance = Math.max(
      0,
      Math.round(getCreatorFinancials(currentUser.id).availableBalanceKz)
    );
    if (walletBalance < EXTRA_YIELD_MIN_BALANCE_KZ) {
      return {
        ok: false,
        message: `Só tem oportunidade de ativar Rendimentos Extras quem tiver saldo disponível mínimo de ${EXTRA_YIELD_MIN_BALANCE_KZ.toLocaleString('pt-AO')} Kz na carteira (saldo atual: ${walletBalance.toLocaleString('pt-AO')} Kz).`,
      };
    }

    const principalKz = Math.round(Number(payload.principalKz) || 0);
    if (principalKz < EXTRA_YIELD_MIN_BALANCE_KZ || principalKz > 100_000_000) {
      return {
        ok: false,
        message: `O valor mínimo para ativar Rendimentos Extras é ${EXTRA_YIELD_MIN_BALANCE_KZ.toLocaleString('pt-AO')} Kz (até 100.000.000 Kz).`,
      };
    }

    const safeMethod: ExtraYieldRecord['fundingMethod'] =
      payload.fundingMethod === 'Saldo da Carteira KLASSORA'
        ? 'Saldo da Carteira KLASSORA'
        : payload.fundingMethod === 'Transferência Bancária IBAN'
        ? 'Transferência Bancária IBAN'
        : 'Multicaixa Express';

    if (safeMethod === 'Saldo da Carteira KLASSORA') {
      if (walletBalance < principalKz) {
        return {
          ok: false,
          message: `Saldo insuficiente na carteira (${walletBalance.toLocaleString('pt-AO')} Kz). Escolha um valor até ${walletBalance.toLocaleString('pt-AO')} Kz ou pague via transferência com comprovativo.`,
        };
      }
    } else if (!payload.proofUrl || payload.proofUrl.trim().length < 5 || !payload.proofFileName) {
      return {
        ok: false,
        message:
          'É obrigatório anexar o comprovativo de transferência bancária para enviar o pedido de Rendimento Extra ao Administrador Principal.',
      };
    }

    const rawRef = clampStr(
      payload.reference || `RND-${Math.floor(100000 + Math.random() * 899999)}`,
      80
    );
    if (rawRef.length < 4) {
      return {
        ok: false,
        message: 'Indique uma referência de pagamento válida (mínimo 4 caracteres).',
      };
    }

    const bonusKz = Math.round(principalKz * plan.bonusRate);
    const totalReturnKz = principalKz + bonusKz;
    const yieldId = generateId('YLD');
    const safeUserName = clampStr(currentUser.name || 'Utilizador KLASSORA', 120);
    const cleanNotes = clampStr(payload.notes, 300);
    const nowMs = Date.now();
    const maturityDate = new Date(nowMs + plan.termDays * 86_400_000);
    const nowIso = new Date(nowMs).toISOString();

    const docPayload: Record<string, unknown> = {
      id: yieldId,
      userId: currentUser.id,
      userName: safeUserName.length >= 2 ? safeUserName : 'Utilizador KLASSORA',
      userRole: currentUser.role,
      planId: plan.id,
      planName: plan.name,
      termDays: plan.termDays,
      principalKz,
      bonusKz,
      totalReturnKz,
      fundingMethod: safeMethod,
      reference: rawRef,
      status: 'pending_approval',
      maturityAt: Timestamp.fromDate(maturityDate),
      createdAt: serverTimestamp(),
    };
    if (payload.proofUrl) docPayload.proofUrl = clampStr(payload.proofUrl, 500);
    if (payload.proofFileName) docPayload.proofFileName = clampStr(payload.proofFileName, 200);
    if (cleanNotes) docPayload.notes = cleanNotes;

    try {
      await setDoc(doc(db, 'extraYields', yieldId), docPayload);

      try {
        await writeAuditLog(
          currentUser,
          'Pedido de Rendimento Extra Submetido',
          `${currentUser.name} submeteu pedido de ${principalKz.toLocaleString('pt-AO')} Kz no ${plan.name} (${plan.termDays} dias) via ${safeMethod}. Retorno previsto após aprovação: ${totalReturnKz.toLocaleString('pt-AO')} Kz (+${bonusKz.toLocaleString('pt-AO')} Kz).`
        );
      } catch {
        // Registo de auditoria não deve bloquear a criação gravada
      }

      const record: ExtraYieldRecord = {
        id: yieldId,
        userId: currentUser.id,
        userName: safeUserName.length >= 2 ? safeUserName : 'Utilizador KLASSORA',
        userRole: currentUser.role,
        planId: plan.id,
        planName: plan.name,
        termDays: plan.termDays,
        principalKz,
        bonusKz,
        totalReturnKz,
        fundingMethod: safeMethod,
        reference: rawRef,
        proofUrl: payload.proofUrl,
        proofFileName: payload.proofFileName,
        notes: cleanNotes || undefined,
        status: 'pending_approval',
        maturityAt: maturityDate.toISOString(),
        createdAt: nowIso,
      };

      return {
        ok: true,
        message: `Pedido de Rendimento Extra (${principalKz.toLocaleString('pt-AO')} Kz · ${plan.name}) enviado ao Administrador Principal! O prazo de ${plan.termDays} dias começa após aprovação.`,
        extraYield: record,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `extraYields/${yieldId}`, 'Erro ao submeter pedido de Rendimento Extra.');
    }
  };

  const approveExtraYield: PlatformContextValue['approveExtraYield'] = async (yieldId) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode aprovar Rendimentos Extras.' };
    }
    const target = state.extraYields.find((y) => y.id === yieldId);
    if (!target) return { ok: false, message: 'Pedido de Rendimento Extra não encontrado.' };
    if (target.status !== 'pending_approval') {
      return { ok: false, message: 'Este pedido já não está pendente de aprovação.' };
    }

    const newMaturityDate = new Date(Date.now() + target.termDays * 86_400_000);
    try {
      await updateDoc(doc(db, 'extraYields', yieldId), {
        status: 'active',
        approvedAt: serverTimestamp(),
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
        maturityAt: Timestamp.fromDate(newMaturityDate),
      });

      await writeAuditLog(
        currentUser,
        'Rendimento Extra Aprovado e Ativado',
        `Rendimento ${target.id} de ${target.userName} (${target.principalKz.toLocaleString('pt-AO')} Kz -> ${target.totalReturnKz.toLocaleString('pt-AO')} Kz) aprovado.`
      );
      try {
        const msgId = generateId('MSG');
        await setDoc(doc(db, 'messages', msgId), {
          id: msgId,
          senderId: currentUser.id,
          senderName: clampStr(currentUser.name, 120),
          senderRole: currentUser.role,
          recipientId: target.userId,
          recipientName: clampStr(target.userName, 120),
          recipientRole: target.userRole,
          subject: clampStr(`Rendimento Extra Aprovado · ${target.planName}`, 160),
          body: clampStr(
            `Olá ${target.userName}, o seu pedido de Rendimento Extra (${target.principalKz.toLocaleString('pt-AO')} Kz · ${target.planName}) foi aprovado pelo Administrador Principal! Em ${target.termDays} dias receberá ${target.totalReturnKz.toLocaleString('pt-AO')} Kz (+${target.bonusKz.toLocaleString('pt-AO')} Kz).`,
            2000
          ),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Não bloqueia aprovação caso perfil público não exista
      }
      return {
        ok: true,
        message: `Rendimento Extra aprovado e ativado para ${target.userName}!`,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `extraYields/${yieldId}`, 'Erro ao aprovar Rendimento Extra.');
    }
  };

  const rejectExtraYield: PlatformContextValue['rejectExtraYield'] = async (yieldId, reason) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode rejeitar Rendimentos Extras.' };
    }
    const target = state.extraYields.find((y) => y.id === yieldId);
    if (!target) return { ok: false, message: 'Registo de Rendimento Extra não encontrado.' };
    if (target.status !== 'pending_approval') {
      return { ok: false, message: 'Apenas pedidos pendentes podem ser rejeitados.' };
    }

    const cleanReason = clampStr(
      reason || 'Pedido não autorizado pela administração principal.',
      400
    );

    try {
      await updateDoc(doc(db, 'extraYields', yieldId), {
        status: 'rejected',
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
        rejectionReason: cleanReason,
      });

      await writeAuditLog(
        currentUser,
        'Rendimento Extra Rejeitado',
        `Pedido ${target.id} de ${target.userName} rejeitado. Motivo: ${cleanReason}`
      );
      try {
        const msgId = generateId('MSG');
        await setDoc(doc(db, 'messages', msgId), {
          id: msgId,
          senderId: currentUser.id,
          senderName: clampStr(currentUser.name, 120),
          senderRole: currentUser.role,
          recipientId: target.userId,
          recipientName: clampStr(target.userName, 120),
          recipientRole: target.userRole,
          subject: clampStr(`Rendimento Extra Rejeitado · ${target.planName}`, 160),
          body: clampStr(
            `Olá ${target.userName}, o seu pedido de Rendimento Extra (${target.principalKz.toLocaleString('pt-AO')} Kz) foi rejeitado. Motivo: ${cleanReason}`,
            2000
          ),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Não bloqueia rejeição caso perfil público não exista
      }
      return { ok: true, message: 'Pedido rejeitado e utilizador notificado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `extraYields/${yieldId}`, 'Erro ao rejeitar Rendimento Extra.');
    }
  };

  const adminManageExtraYield: PlatformContextValue['adminManageExtraYield'] = async (
    yieldId,
    action,
    notes
  ) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal tem controlo total de Rendimentos Extras.' };
    }
    const target = state.extraYields.find((y) => y.id === yieldId);
    if (!target) return { ok: false, message: 'Registo de Rendimento Extra não encontrado.' };

    const cleanNotes = clampStr(notes, 400);
    const updateData: Record<string, unknown> = {
      reviewedByName: clampStr(currentUser.name, 120),
      reviewedAt: serverTimestamp(),
    };
    if (cleanNotes) updateData.adminNotes = cleanNotes;

    let actionLabel = '';
    if (action === 'pause') {
      updateData.status = 'paused';
      actionLabel = 'Rendimento Extra Pausado pelo Admin Principal';
    } else if (action === 'resume') {
      updateData.status = 'active';
      actionLabel = 'Rendimento Extra Reativado pelo Admin Principal';
    } else if (action === 'settle') {
      updateData.status = 'matured';
      updateData.creditedAt = serverTimestamp();
      actionLabel = 'Rendimento Extra Creditado Manualmente pelo Admin Principal';
    } else {
      updateData.status = 'cancelled';
      actionLabel = 'Rendimento Extra Cancelado pelo Admin Principal';
    }

    try {
      await updateDoc(doc(db, 'extraYields', yieldId), updateData);
      await writeAuditLog(
        currentUser,
        actionLabel,
        `${target.id} (${target.userName} · ${target.principalKz.toLocaleString('pt-AO')} Kz -> ${target.totalReturnKz.toLocaleString('pt-AO')} Kz). ${cleanNotes}`
      );
      const msgs: Record<typeof action, string> = {
        pause: 'Rendimento Extra pausado.',
        resume: 'Rendimento Extra reativado!',
        settle: `${target.totalReturnKz.toLocaleString('pt-AO')} Kz creditado na carteira de ${target.userName}!`,
        cancel: 'Rendimento Extra cancelado e capital libertado.',
      };
      return { ok: true, message: msgs[action] };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `extraYields/${yieldId}`, 'Erro ao atualizar Rendimento Extra.');
    }
  };

  const settleExtraYield: PlatformContextValue['settleExtraYield'] = async (yieldId) => {
    if (!currentUser) {
      return { ok: false, message: 'Inicie sessão para creditar este rendimento.' };
    }
    const target = state.extraYields.find((y) => y.id === yieldId);
    if (!target) {
      return { ok: false, message: 'Registo de Rendimento Extra não encontrado.' };
    }
    if (target.status === 'matured') {
      return { ok: true, message: 'Este rendimento já foi creditado na carteira digital.' };
    }
    if (target.status !== 'active' && currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message: 'Apenas rendimentos ativos e aprovados pelo Administrador Principal podem ser creditados.',
      };
    }

    const isMain = currentUser.role === 'main_admin';
    const isDue = new Date(target.maturityAt).getTime() <= Date.now();
    if (!isMain && (target.userId !== currentUser.id || !isDue)) {
      return {
        ok: false,
        message:
          'O prazo combinado ainda está em curso. O valor com acréscimo será creditado automaticamente na data de vencimento.',
      };
    }

    try {
      await updateDoc(doc(db, 'extraYields', yieldId), {
        status: 'matured',
        creditedAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Rendimento Extra Creditado na Carteira',
        `Rendimento ${target.id} (${target.userName}) creditado na carteira digital: ${target.totalReturnKz.toLocaleString('pt-AO')} Kz (${target.principalKz.toLocaleString('pt-AO')} Kz cativo + ${target.bonusKz.toLocaleString('pt-AO')} Kz de acréscimo).`
      );
      return {
        ok: true,
        message: `${target.totalReturnKz.toLocaleString('pt-AO')} Kz (+${target.bonusKz.toLocaleString('pt-AO')} Kz de acréscimo) creditado automaticamente na carteira digital!`,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `extraYields/${yieldId}`, 'Erro ao creditar Rendimento Extra.');
    }
  };

  const setExtraYieldsEnabled: PlatformContextValue['setExtraYieldsEnabled'] = async (
    enabled,
    reason
  ) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message: 'Apenas o Administrador Principal pode controlar os Rendimentos Extras da plataforma.',
      };
    }
    const cleanReason = clampStr(
      reason || (enabled ? '' : 'Novas ativações temporariamente suspensas pelo Administrador Principal.'),
      400
    );
    try {
      await setDoc(
        doc(db, 'platformSettings', 'global'),
        {
          id: 'global',
          isNeutralized: platformStatus.isNeutralized,
          extraYieldsEnabled: enabled,
          extraYieldsPausedReason: enabled ? '' : cleanReason,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await writeAuditLog(
        currentUser,
        enabled ? 'Rendimentos Extras Ativados' : 'Rendimentos Extras Pausados',
        enabled
          ? 'Administrador Principal ativou os pedidos de Rendimentos Extras na plataforma.'
          : `Administrador Principal pausou novos pedidos de Rendimentos Extras. Motivo: ${cleanReason}`
      );
      return {
        ok: true,
        message: enabled
          ? 'Rendimentos Extras ativos para todos os utilizadores elegíveis (saldo ≥ 2.000 Kz).'
          : 'Novos pedidos de Rendimentos Extras pausados globalmente.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.WRITE, 'platformSettings/global', 'Erro ao atualizar configuração global.');
    }
  };

  const submitTransferProof: PlatformContextValue['submitTransferProof'] = async (payload) => {
    if (!currentUser || currentUser.status !== 'active') {
      return { ok: false, message: 'Inicie sessão com uma conta ativa.' };
    }
    const amountKz = Math.round(Number(payload.amountKz) || 0);
    if (amountKz < 100 || amountKz > 100_000_000) {
      return { ok: false, message: 'Introduza um valor entre 100 Kz e 100.000.000 Kz.' };
    }
    const reference = clampStr(payload.reference, 80);
    if (reference.length < 4) {
      return { ok: false, message: 'Indique a referência bancária da transferência (mínimo 4 caracteres).' };
    }
    const proofUrl = clampStr(payload.proofUrl, 500);
    const proofFileName = clampStr(payload.proofFileName, 200);
    if (proofUrl.length < 5 || !proofFileName) {
      return { ok: false, message: 'Anexe o comprovativo bancário da transferência.' };
    }

    const proofId = generateId('PRF');
    const cleanNotes = clampStr(payload.notes, 300);
    const safeUserName = clampStr(currentUser.name || 'Utilizador KLASSORA', 120);
    const docPayload: Record<string, unknown> = {
      id: proofId,
      userId: currentUser.id,
      userName: safeUserName.length >= 2 ? safeUserName : 'Utilizador KLASSORA',
      userRole: currentUser.role,
      category: payload.category,
      amountKz,
      method: payload.method,
      reference,
      proofUrl,
      proofFileName,
      status: 'pending_approval',
      createdAt: serverTimestamp(),
    };
    if (cleanNotes) docPayload.notes = cleanNotes;

    try {
      await setDoc(doc(db, 'transferProofs', proofId), docPayload);
      await writeAuditLog(
        currentUser,
        'Comprovativo Bancário Submetido',
        `${currentUser.name} (${getRoleLabel(currentUser.role)}) submeteu comprovativo de ${amountKz.toLocaleString('pt-AO')} Kz (${payload.category} · Ref: ${reference}) para o Administrador Principal.`
      );
      const record: BankTransferProof = {
        id: proofId,
        userId: currentUser.id,
        userName: safeUserName.length >= 2 ? safeUserName : 'Utilizador KLASSORA',
        userRole: currentUser.role,
        category: payload.category,
        amountKz,
        method: payload.method,
        reference,
        proofUrl,
        proofFileName,
        notes: cleanNotes || undefined,
        status: 'pending_approval',
        createdAt: new Date().toISOString(),
      };
      return {
        ok: true,
        message: 'Comprovativo enviado diretamente para o painel do Administrador Principal!',
        transferProof: record,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `transferProofs/${proofId}`, 'Erro ao enviar comprovativo bancário.');
    }
  };

  const approveTransferProof: PlatformContextValue['approveTransferProof'] = async (proofId) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode aprovar comprovativos.' };
    }
    const proof = state.transferProofs.find((p) => p.id === proofId);
    if (!proof) return { ok: false, message: 'Comprovativo não encontrado.' };
    if (proof.status !== 'pending_approval') {
      return { ok: false, message: 'Este comprovativo já foi analisado.' };
    }
    try {
      await updateDoc(doc(db, 'transferProofs', proofId), {
        status: 'approved',
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Comprovativo Bancário Aprovado',
        `Comprovativo ${proof.id} de ${proof.userName} (${proof.amountKz.toLocaleString('pt-AO')} Kz) aprovado.`
      );
      try {
        const msgId = generateId('MSG');
        await setDoc(doc(db, 'messages', msgId), {
          id: msgId,
          senderId: currentUser.id,
          senderName: clampStr(currentUser.name, 120),
          senderRole: currentUser.role,
          recipientId: proof.userId,
          recipientName: clampStr(proof.userName, 120),
          recipientRole: proof.userRole,
          subject: clampStr(`Comprovativo Aprovado · ${proof.reference}`, 160),
          body: clampStr(
            `Olá ${proof.userName}, o Administrador Principal analisou e aprovou o seu comprovativo bancário (${proof.amountKz.toLocaleString('pt-AO')} Kz · Ref: ${proof.reference}).`,
            2000
          ),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Não bloqueia aprovação caso perfil público não exista
      }
      return { ok: true, message: 'Comprovativo bancário aprovado!' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `transferProofs/${proofId}`, 'Erro ao aprovar comprovativo.');
    }
  };

  const rejectTransferProof: PlatformContextValue['rejectTransferProof'] = async (
    proofId,
    reason
  ) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode rejeitar comprovativos.' };
    }
    const proof = state.transferProofs.find((p) => p.id === proofId);
    if (!proof) return { ok: false, message: 'Comprovativo não encontrado.' };
    if (proof.status !== 'pending_approval') {
      return { ok: false, message: 'Este comprovativo já foi analisado.' };
    }
    const cleanReason = clampStr(
      reason || 'Comprovativo inválido ou não localizado no extrato bancário.',
      400
    );
    try {
      await updateDoc(doc(db, 'transferProofs', proofId), {
        status: 'rejected',
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
        rejectionReason: cleanReason,
      });
      await writeAuditLog(
        currentUser,
        'Comprovativo Bancário Rejeitado',
        `Comprovativo ${proof.id} de ${proof.userName} rejeitado. Motivo: ${cleanReason}`
      );
      try {
        const msgId = generateId('MSG');
        await setDoc(doc(db, 'messages', msgId), {
          id: msgId,
          senderId: currentUser.id,
          senderName: clampStr(currentUser.name, 120),
          senderRole: currentUser.role,
          recipientId: proof.userId,
          recipientName: clampStr(proof.userName, 120),
          recipientRole: proof.userRole,
          subject: clampStr(`Comprovativo Rejeitado · ${proof.reference}`, 160),
          body: clampStr(
            `Olá ${proof.userName}, o comprovativo bancário (${proof.amountKz.toLocaleString('pt-AO')} Kz · Ref: ${proof.reference}) foi rejeitado. Motivo: ${cleanReason}`,
            2000
          ),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Não bloqueia rejeição caso perfil público não exista
      }
      return { ok: true, message: 'Comprovativo rejeitado e utilizador notificado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `transferProofs/${proofId}`, 'Erro ao rejeitar comprovativo.');
    }
  };

  const setUserAccountStatus: PlatformContextValue['setUserAccountStatus'] = async (
    userId,
    status,
    reason
  ) => {
    if (!currentUser || !['main_admin', 'aux_admin'].includes(currentUser.role)) {
      return { ok: false, message: 'Apenas administradores podem gerir contas.' };
    }
    const target = state.users.find((u) => u.id === userId);
    if (!target) return { ok: false, message: 'Utilizador não encontrado.' };
    if (target.role === 'main_admin') {
      return { ok: false, message: 'A conta do Administrador Principal não pode ser suspensa.' };
    }

    if (currentUser.role === 'aux_admin') {
      const reqId = generateId('REQ');
      const reqType: AdminRequestType =
        status === 'suspended' ? 'suspend_user' : 'reactivate_user';
      try {
        await setDoc(doc(db, 'adminRequests', reqId), {
          id: reqId,
          requestedById: currentUser.id,
          requestedByName: clampStr(currentUser.name, 120),
          type: reqType,
          targetId: target.id,
          targetLabel: clampStr(
            `${status === 'suspended' ? 'Suspender' : 'Reativar'} conta: ${target.name}`,
            200
          ),
          payload: { userId: target.id, status, reason: clampStr(reason, 400) },
          justification: clampStr(
            reason || 'Solicitação submetida pelo Administrador Auxiliar.',
            1000
          ),
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        await writeAuditLog(
          currentUser,
          'Pedido de Alteração de Conta',
          `Solicitou ${status === 'suspended' ? 'suspensão' : 'reativação'} da conta ${target.name}.`
        );
        return { ok: true, message: 'Pedido enviado para aprovação do Administrador Principal.' };
      } catch (err) {
        return handleMutationError(err, OperationType.CREATE, `adminRequests/${reqId}`, 'Erro ao submeter pedido de alteração.');
      }
    }

    try {
      const userUpdate: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (status === 'suspended') {
        userUpdate.suspensionReason = clampStr(reason || 'Suspensão administrativa.', 400);
      } else {
        userUpdate.suspensionReason = '';
      }
      await updateDoc(doc(db, 'users', userId), userUpdate);
      try {
        await updateDoc(doc(db, 'publicProfiles', userId), { status });
      } catch {
        // Perfil público pode não existir em contas antigas
      }
      await writeAuditLog(
        currentUser,
        status === 'suspended' ? 'Conta Suspensa' : 'Conta Reativada',
        `Conta de ${target.name} (${target.email || target.phone}) alterada para ${status}.`
      );
      return {
        ok: true,
        message: status === 'suspended' ? 'Conta suspensa.' : 'Conta reativada com sucesso.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `users/${userId}`, 'Erro ao atualizar estado da conta.');
    }
  };

  const setUserRole: PlatformContextValue['setUserRole'] = async (userId, role) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode alterar perfis.' };
    }
    const target = state.users.find((u) => u.id === userId);
    if (!target) return { ok: false, message: 'Utilizador não encontrado.' };
    if (target.id === currentUser.id) {
      return { ok: false, message: 'Não pode alterar o seu próprio perfil de Administrador Principal.' };
    }
    try {
      await updateDoc(doc(db, 'users', userId), {
        role,
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(doc(db, 'publicProfiles', userId), {
          role,
        });
      } catch {
        // Perfil público pode não existir em contas antigas
      }
      await writeAuditLog(
        currentUser,
        'Perfil de Acesso Alterado',
        `${target.name} atualizado para ${getRoleLabel(role)}.`
      );
      return { ok: true, message: `Perfil atualizado para ${getRoleLabel(role)}.` };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `users/${userId}`, 'Erro ao atualizar perfil do utilizador.');
    }
  };

  const issueAdminCertificate: PlatformContextValue['issueAdminCertificate'] = async (payload) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message: 'Apenas o Administrador Principal pode criar e enviar certificados.',
      };
    }
    const recipient = state.users.find((u) => u.id === payload.recipientId);
    if (!recipient) {
      return { ok: false, message: 'Selecione um utilizador destinatário válido.' };
    }

    const studentName = clampStr(payload.studentName.trim() || recipient.name, 120);
    const courseTitle = clampStr(payload.courseTitle.trim(), 200);
    const instructorName = clampStr(
      payload.instructorName.trim() || 'KLASSORA · Administração Principal',
      120
    );
    const totalHours = Math.max(1, Math.min(10000, Math.round(Number(payload.totalHours) || 1)));
    const rawCode = (payload.verificationCode || '').trim();
    const verificationCode = clampStr(
      rawCode.length >= 4 ? rawCode : generateVerificationCode(),
      64
    );

    if (studentName.length < 2) {
      return { ok: false, message: 'Indique o nome completo para constar no certificado.' };
    }
    if (courseTitle.length < 2) {
      return { ok: false, message: 'Indique o nome do curso ou formação do certificado.' };
    }

    const matchedCourse = payload.courseId
      ? state.courses.find((c) => c.id === payload.courseId)
      : undefined;
    const courseId = matchedCourse ? matchedCourse.id : 'CERT-ADMIN-MANUAL';
    const instructorId = matchedCourse ? matchedCourse.instructorId : currentUser.id;
    const certId = generateId('CERT');

    try {
      await setDoc(doc(db, 'certificates', certId), {
        id: certId,
        verificationCode,
        studentId: recipient.id,
        studentName,
        instructorId,
        courseId,
        courseTitle,
        instructorName,
        totalHours,
        issuedAt: serverTimestamp(),
      });

      await writeAuditLog(
        currentUser,
        'Certificado Criado pelo Admin Principal',
        `Certificado ${verificationCode} ("${courseTitle}") criado e enviado para ${studentName}.`
      );

      if (payload.sendNotificationMessage !== false && recipient.id !== currentUser.id) {
        try {
          const msgId = generateId('MSG');
          await setDoc(doc(db, 'messages', msgId), {
            id: msgId,
            senderId: currentUser.id,
            senderName: clampStr(currentUser.name, 120),
            senderRole: currentUser.role,
            recipientId: recipient.id,
            recipientName: clampStr(recipient.name, 120),
            recipientRole: recipient.role,
            subject: clampStr(`Certificado Digital Emitido: ${courseTitle}`, 160),
            body: clampStr(
              `Olá ${studentName}, o Administrador Principal emitiu e enviou o seu Certificado Digital de "${courseTitle}" (${totalHours} hora(s)). Código de verificação: ${verificationCode}. Já pode abri-lo e imprimi-lo na aba Certificados do seu painel.`,
              2000
            ),
            read: false,
            createdAt: serverTimestamp(),
          });
        } catch {
          // Não bloqueia o envio do certificado caso o perfil público não esteja presente
        }
      }

      return {
        ok: true,
        certificateId: certId,
        message: `Certificado ${verificationCode} criado e enviado para ${studentName}.`,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `certificates/${certId}`, 'Erro ao emitir certificado.');
    }
  };

  const deleteCertificate: PlatformContextValue['deleteCertificate'] = async (certificateId) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return { ok: false, message: 'Apenas o Administrador Principal pode remover certificados.' };
    }
    const cert = state.certificates.find((c) => c.id === certificateId);
    if (!cert) return { ok: false, message: 'Certificado não encontrado.' };
    try {
      await deleteDoc(doc(db, 'certificates', certificateId));
      await writeAuditLog(
        currentUser,
        'Certificado Removido',
        `Certificado ${cert.verificationCode} (${cert.studentName}) removido pelo Administrador Principal.`
      );
      return { ok: true, message: 'Certificado removido com sucesso.' };
    } catch (err) {
      return handleMutationError(err, OperationType.DELETE, `certificates/${certificateId}`, 'Erro ao remover certificado.');
    }
  };

  const resolveAdminChangeRequest: PlatformContextValue['resolveAdminChangeRequest'] = async (
    requestId,
    decision
  ) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message: 'Apenas o Administrador Principal pode aprovar ou rejeitar pedidos.',
      };
    }
    const req = state.adminRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'pending') {
      return { ok: false, message: 'Pedido inválido ou já processado.' };
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'adminRequests', requestId), {
        status: decision,
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
      });

      if (decision === 'approved') {
        if (req.type === 'suspend_user' || req.type === 'reactivate_user') {
          const nextStatus = req.type === 'suspend_user' ? 'suspended' : 'active';
          batch.update(doc(db, 'users', req.targetId), {
            status: nextStatus,
            suspensionReason: nextStatus === 'suspended' ? clampStr(req.justification, 400) : '',
            updatedAt: serverTimestamp(),
          });
        } else if (req.type === 'delete_course') {
          batch.delete(doc(db, 'courses', req.targetId));
        } else if (req.type === 'delete_book') {
          batch.delete(doc(db, 'books', req.targetId));
        } else if (req.type === 'confirm_payout') {
          const recipient = state.users.find((u) => u.id === req.targetId);
          if (recipient) {
            const payId = generateId('PAY');
            batch.set(doc(db, 'payouts', payId), {
              id: payId,
              recipientId: recipient.id,
              recipientName: clampStr(recipient.name, 120),
              amountKz: Number(req.payload.amountKz || 0),
              method: clampStr(String(req.payload.method || 'Transferência Bancária IBAN'), 120),
              reference: clampStr(
                String(req.payload.reference || `LIQ-${Date.now().toString().slice(-5)}`),
                80
              ),
              confirmedById: currentUser.id,
              confirmedByName: clampStr(currentUser.name, 120),
              createdAt: serverTimestamp(),
            });
          }
        } else if (req.type === 'issue_penalty') {
          const instructor = state.users.find((u) => u.id === req.targetId);
          if (instructor) {
            const warnId = generateId('WRN');
            batch.set(doc(db, 'warnings', warnId), {
              id: warnId,
              instructorId: instructor.id,
              instructorName: clampStr(instructor.name, 120),
              infractionLevel: 2,
              reason: clampStr(String(req.payload.reason || req.justification), 800),
              penaltyAmountKz: Number(req.payload.penaltyAmountKz || 0),
              acknowledgedByInstructor: false,
              issuedById: currentUser.id,
              issuedByName: clampStr(currentUser.name, 120),
              createdAt: serverTimestamp(),
            });
          }
        }
      }

      await batch.commit();
      if (decision === 'approved' && (req.type === 'suspend_user' || req.type === 'reactivate_user')) {
        const nextStatus = req.type === 'suspend_user' ? 'suspended' : 'active';
        try {
          await updateDoc(doc(db, 'publicProfiles', req.targetId), { status: nextStatus });
        } catch {
          // Perfil público pode não existir em contas antigas
        }
      }
      await writeAuditLog(
        currentUser,
        decision === 'approved'
          ? 'Pedido Administrativo Aprovado'
          : 'Pedido Administrativo Rejeitado',
        `${currentUser.name} ${decision === 'approved' ? 'aprovou e executou' : 'rejeitou'}: "${
          req.targetLabel
        }" (pedido por ${req.requestedByName}).`
      );
      return {
        ok: true,
        message:
          decision === 'approved'
            ? 'Alteração aprovada e executada com sucesso.'
            : 'Pedido rejeitado e registado no histórico.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `adminRequests/${requestId}`, 'Erro ao resolver pedido administrativo.');
    }
  };

  const resolveFraudAttempt: PlatformContextValue['resolveFraudAttempt'] = async (
    attemptId,
    decision,
    verificationNotes
  ) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message: 'Apenas o Administrador Principal pode comprovar a titularidade e liberar contas.',
      };
    }
    const attempt = fraudAttempts.find((f) => f.id === attemptId);
    if (!attempt) return { ok: false, message: 'Registo de tentativa de golpe não encontrado.' };
    if (attempt.status !== 'pending_review') {
      return { ok: false, message: 'Este alerta já foi analisado anteriormente.' };
    }
    const cleanNotes = clampStr(verificationNotes, 1000);
    if (decision === 'verified_released' && cleanNotes.length < 5) {
      return {
        ok: false,
        message:
          'Descreva brevemente como comprovou que se trata do titular legítimo da conta antes de liberar.',
      };
    }

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'fraudAttempts', attemptId), {
        status: decision,
        verificationNotes: clampStr(
          cleanNotes ||
            (decision === 'confirmed_fraud'
              ? 'Tentativa de golpe confirmada pela administração. Conta mantida suspensa.'
              : ''),
          1000
        ),
        reviewedByName: clampStr(currentUser.name, 120),
        reviewedAt: serverTimestamp(),
      });

      if (decision === 'verified_released') {
        batch.update(doc(db, 'users', attempt.userId), {
          status: 'active',
          suspensionReason: '',
          updatedAt: serverTimestamp(),
        });
      }

      const logId = generateId('LOG');
      batch.set(doc(db, 'auditLogs', logId), {
        id: logId,
        actorId: currentUser.id,
        actorName: clampStr(currentUser.name, 120),
        actorRole: currentUser.role,
        action:
          decision === 'verified_released'
            ? 'Titular Comprovado e Conta Liberada'
            : 'Tentativa de Golpe Confirmada',
        details: clampStr(
          `${attempt.userName} (${attempt.userPhone || attempt.userEmail}): ${cleanNotes || 'Suspensão mantida.'}`,
          1000
        ),
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      if (decision === 'verified_released') {
        try {
          await updateDoc(doc(db, 'publicProfiles', attempt.userId), {
            status: 'active',
          });
          const msgId = generateId('MSG');
          await setDoc(doc(db, 'messages', msgId), {
            id: msgId,
            senderId: currentUser.id,
            senderName: clampStr(currentUser.name, 120),
            senderRole: currentUser.role,
            recipientId: attempt.userId,
            recipientName: clampStr(attempt.userName, 120),
            recipientRole: attempt.userRole,
            subject: clampStr('Conta Liberada · Titularidade Comprovada', 160),
            body: clampStr(
              `Olá ${attempt.userName}, após comprovação de titularidade (${cleanNotes}), o Administrador Principal liberou a funcionalidade normal da sua conta na KLASSORA.`,
              2000
            ),
            read: false,
            createdAt: serverTimestamp(),
          });
        } catch {
          // Não bloqueia liberação da conta caso perfil público não exista
        }
      }

      return {
        ok: true,
        message:
          decision === 'verified_released'
            ? `Titularidade de ${attempt.userName} comprovada. Conta liberada para uso normal!`
            : `Tentativa de golpe confirmada para ${attempt.userName}. A conta permanece suspensa.`,
      };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `fraudAttempts/${attemptId}`, 'Erro ao resolver alerta de fraude.');
    }
  };

  const setPlatformNeutralized: PlatformContextValue['setPlatformNeutralized'] = async (
    neutralized,
    reason
  ) => {
    if (!currentUser || currentUser.role !== 'main_admin') {
      return {
        ok: false,
        message: 'Apenas o Administrador Principal pode neutralizar ou ligar a plataforma.',
      };
    }
    const cleanReason = clampStr(
      reason || 'Neutralização preventiva ativada manualmente por irregularidade detetada.',
      500
    );

    try {
      const batch = writeBatch(db);
      if (neutralized) {
        batch.set(
          doc(db, 'platformSettings', 'global'),
          {
            id: 'global',
            isNeutralized: true,
            neutralizedReason: cleanReason,
            neutralizedById: currentUser.id,
            neutralizedByName: clampStr(currentUser.name, 120),
            neutralizedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        batch.set(
          doc(db, 'platformSettings', 'global'),
          {
            id: 'global',
            isNeutralized: false,
            neutralizedReason: '',
            reactivatedByName: clampStr(currentUser.name, 120),
            reactivatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      const logId = generateId('LOG');
      batch.set(doc(db, 'auditLogs', logId), {
        id: logId,
        actorId: currentUser.id,
        actorName: clampStr(currentUser.name, 120),
        actorRole: currentUser.role,
        action: neutralized ? 'Plataforma Neutralizada Manualmente' : 'Plataforma Ligada de Volta',
        details: clampStr(
          neutralized
            ? `Plataforma inteira neutralizada por ${currentUser.name}. Motivo: ${cleanReason}`
            : `Plataforma reativada e ligada de volta ao funcionamento normal por ${currentUser.name}.`,
          1000
        ),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      return {
        ok: true,
        message: neutralized
          ? 'Plataforma neutralizada manualmente. Todos os acessos de utilizadores e compras foram suspensos.'
          : 'Plataforma ligada de volta! O acesso normal foi restabelecido para todos os utilizadores.',
      };
    } catch (err) {
      return handleMutationError(err, OperationType.WRITE, 'platformSettings/global', 'Erro ao atualizar estado global da plataforma.');
    }
  };

  const sendMessage: PlatformContextValue['sendMessage'] = async (payload) => {
    if (!currentUser) return { ok: false, message: 'Inicie sessão para enviar mensagens.' };
    const recipient = state.users.find((u) => u.id === payload.recipientId);
    if (!recipient) return { ok: false, message: 'Destinatário não encontrado.' };
    if (!payload.body.trim()) return { ok: false, message: 'Escreva uma mensagem.' };

    const msgId = generateId('MSG');
    try {
      await setDoc(doc(db, 'messages', msgId), {
        id: msgId,
        senderId: currentUser.id,
        senderName: clampStr(currentUser.name, 120),
        senderRole: currentUser.role,
        recipientId: recipient.id,
        recipientName: clampStr(recipient.name, 120),
        recipientRole: recipient.role,
        subject: clampStr(payload.subject || 'Mensagem na plataforma KLASSORA', 160),
        body: clampStr(payload.body, 2000),
        read: false,
        createdAt: serverTimestamp(),
      });
      return { ok: true, message: `Mensagem enviada para ${recipient.name}.` };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `messages/${msgId}`, 'Erro ao enviar mensagem.');
    }
  };

  const markMessageRead = async (messageId: string) => {
    if (!currentUser) return;
    const msg = state.messages.find((m) => m.id === messageId);
    if (!msg || msg.read || msg.recipientId !== currentUser.id) return;
    try {
      await updateDoc(doc(db, 'messages', messageId), { read: true });
    } catch (err) {
      handleMutationError(err, OperationType.UPDATE, `messages/${messageId}`, 'Erro ao marcar mensagem como lida.');
    }
  };

  const submitComplaint: PlatformContextValue['submitComplaint'] = async (payload) => {
    if (!currentUser) {
      return { ok: false, message: 'Inicie sessão para enviar uma denúncia ou reclamação.' };
    }
    if (!payload.description.trim()) {
      return { ok: false, message: 'Descreva o motivo da reclamação.' };
    }
    const cmpId = generateId('CMP');
    const title = clampStr(payload.targetTitle || 'Plataforma KLASSORA', 160);
    try {
      await setDoc(doc(db, 'complaints', cmpId), {
        id: cmpId,
        reporterId: currentUser.id,
        reporterName: clampStr(currentUser.name, 120),
        targetType: payload.targetType,
        targetTitle: title,
        description: clampStr(payload.description, 2000),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        currentUser,
        'Denúncia / Reclamação Registada',
        `Nova ocorrência submetida sobre "${title}".`
      );
      return { ok: true, message: 'Reclamação registada. A administração irá analisar em breve.' };
    } catch (err) {
      return handleMutationError(err, OperationType.CREATE, `complaints/${cmpId}`, 'Erro ao enviar reclamação.');
    }
  };

  const updateComplaintStatus: PlatformContextValue['updateComplaintStatus'] = async (
    complaintId,
    status,
    adminNotes
  ) => {
    if (!currentUser || !['main_admin', 'aux_admin'].includes(currentUser.role)) {
      return { ok: false, message: 'Sem permissão.' };
    }
    const target = state.complaints.find((c) => c.id === complaintId);
    if (!target) return { ok: false, message: 'Ocorrência não encontrada.' };
    try {
      const updates: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (adminNotes !== undefined) updates.adminNotes = clampStr(adminNotes, 1000);
      if (status === 'resolved') updates.resolvedByName = clampStr(currentUser.name, 120);

      await updateDoc(doc(db, 'complaints', complaintId), updates);
      await writeAuditLog(
        currentUser,
        'Ocorrência Atualizada',
        `Reclamação ${complaintId} atualizada para "${status}".`
      );
      return { ok: true, message: 'Estado da ocorrência atualizado.' };
    } catch (err) {
      return handleMutationError(err, OperationType.UPDATE, `complaints/${complaintId}`, 'Erro ao atualizar ocorrência.');
    }
  };

  return (
    <PlatformContext.Provider
      value={{
        state,
        authReady,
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
        logout,
        updateProfile,
        updateSecondPassword,
        verifySecondPassword,
        verifyUserPasswordWithStrike,
        unlockSessionWithPassword,
        createCourse,
        updateCourse,
        setCourseStatus,
        deleteCourse,
        addModuleToCourse,
        addLessonToModule,
        addLessonsBatchToModule,
        updateLessonInModule,
        deleteLessonFromModule,
        createBook,
        updateBook,
        setBookStatus,
        deleteBook,
        createVirtualRoom,
        setVirtualRoomStatus,
        toggleVirtualRoomLive,
        deleteVirtualRoom,
        purchaseVirtualRoom,
        payVirtualRoomPackageFee,
        payVirtualRoomClassFee,
        updateVirtualRoomFees,
        updateVirtualRoomPrice,
        hasVirtualRoomAccess,
        purchaseCourse,
        purchaseBook,
        approveOrder,
        rejectOrder,
        hasPendingOrder,
        toggleLessonComplete,
        getEnrollment,
        isEnrolled,
        hasPurchasedBook,
        getCreatorFinancials,
        issueWarning,
        acknowledgeWarning,
        recordPayout,
        requestWithdrawal,
        createDeposit,
        approveDeposit,
        rejectDeposit,
        createExtraYield,
        approveExtraYield,
        rejectExtraYield,
        adminManageExtraYield,
        settleExtraYield,
        setExtraYieldsEnabled,
        submitTransferProof,
        approveTransferProof,
        rejectTransferProof,
        setUserAccountStatus,
        setUserRole,
        issueAdminCertificate,
        deleteCertificate,
        resolveAdminChangeRequest,
        resolveFraudAttempt,
        platformStatus,
        setPlatformNeutralized,
        seedInitialCatalog,
        sendMessage,
        markMessageRead,
        submitComplaint,
        updateComplaintStatus,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform deve ser usado dentro de PlatformProvider');
  return ctx;
}
