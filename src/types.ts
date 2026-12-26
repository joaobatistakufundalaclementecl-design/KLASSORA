export type UserRole =
  | 'student'
  | 'instructor'
  | 'seller'
  | 'aux_admin'
  | 'main_admin';

export type AccountStatus = 'active' | 'suspended';

export interface User {
  id: string;
  name: string;
  username?: string;
  email: string;
  password?: string;
  secondPassword?: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  suspensionReason?: string;
  bio?: string;
  termsAccepted: boolean;
  termsAcceptedAt: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Lesson {
  id: string;
  title: string;
  durationMinutes: number;
  videoUrl: string;
  videoFileName?: string;
  videoSourceType?: 'upload' | 'recording' | 'builtin';
  videoPartNumber?: number;
  videoTotalParts?: number;
  videoStartSeconds?: number;
  videoEndSeconds?: number;
  materialSummary: string;
  materialUrl?: string;
  materialFileName?: string;
  materialDownloadLabel?: string;
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: Lesson[];
}

export type CourseStatus = 'pending_approval' | 'published' | 'archived' | 'rejected';

export interface Course {
  id: string;
  title: string;
  category: string;
  description: string;
  priceKz: number;
  imageUrl: string;
  instructorId: string;
  instructorName: string;
  status: CourseStatus;
  modules: CourseModule[];
  createdAt: string;
  updatedAt: string;
}

export type BookStatus = 'pending_approval' | 'published' | 'archived' | 'rejected';

export interface Book {
  id: string;
  title: string;
  author: string;
  category: string;
  description: string;
  priceKz: number;
  format: 'Digital (PDF/EPUB)' | 'Físico (Entrega)' | 'Digital + Físico';
  stock: number;
  imageUrl: string;
  fileUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  sellerId: string;
  sellerName: string;
  status: BookStatus;
  createdAt: string;
}

export interface Order {
  id: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  itemType: 'course' | 'book' | 'virtual_room' | 'virtual_room_fee' | 'virtual_room_class_fee';
  itemId: string;
  itemTitle: string;
  grossAmountKz: number;
  platformCommissionKz: number; // 20%
  sellerNetKz: number; // 80%
  paymentMethod: string;
  paymentReference: string;
  proofUrl?: string;
  proofFileName?: string;
  status: 'confirmed' | 'pending_verification' | 'rejected';
  reviewedByName?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface Enrollment {
  id: string;
  studentId: string;
  instructorId?: string;
  courseId: string;
  completedLessonIds: string[];
  enrolledAt: string;
  lastAccessedAt: string;
}

export interface Certificate {
  id: string;
  verificationCode: string;
  studentId: string;
  studentName: string;
  instructorId?: string;
  courseId: string;
  courseTitle: string;
  instructorName: string;
  totalHours: number;
  issuedAt: string;
}

export interface InstructorWarning {
  id: string;
  instructorId: string;
  instructorName: string;
  infractionLevel: 1 | 2;
  reason: string;
  penaltyAmountKz: number; // 0 on level 1, financial penalty on level 2
  acknowledgedByInstructor: boolean;
  acknowledgedAt?: string;
  issuedById: string;
  issuedByName: string;
  createdAt: string;
}

export interface PayoutRecord {
  id: string;
  recipientId: string;
  recipientName: string;
  amountKz: number;
  method: string;
  reference: string;
  confirmedById: string;
  confirmedByName: string;
  createdAt: string;
}

export interface InternalMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientId: string;
  recipientName: string;
  recipientRole: UserRole;
  subject: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface Complaint {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: 'course' | 'book' | 'user' | 'platform';
  targetTitle: string;
  description: string;
  status: 'open' | 'in_review' | 'resolved';
  adminNotes?: string;
  resolvedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export type AdminRequestType =
  | 'suspend_user'
  | 'reactivate_user'
  | 'delete_course'
  | 'delete_book'
  | 'confirm_payout'
  | 'issue_penalty';

export interface AdminChangeRequest {
  id: string;
  requestedById: string;
  requestedByName: string;
  type: AdminRequestType;
  targetId: string;
  targetLabel: string;
  payload: Record<string, string | number>;
  justification: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedByName?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  details: string;
  createdAt: string;
}

export type FraudAttemptStatus = 'pending_review' | 'verified_released' | 'confirmed_fraud';

export interface FraudAttempt {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  userRole: UserRole;
  attemptCount: number;
  context: string;
  status: FraudAttemptStatus;
  verificationNotes?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface PlatformSettings {
  id: string;
  isNeutralized: boolean;
  neutralizedReason?: string;
  neutralizedById?: string;
  neutralizedByName?: string;
  neutralizedAt?: string;
  reactivatedByName?: string;
  reactivatedAt?: string;
  extraYieldsEnabled?: boolean;
  extraYieldsPausedReason?: string;
  virtualRoomPackageFeeKz?: number;
  virtualRoomClassFeeKz?: number;
  updatedAt: string;
}

export interface WithdrawalRecord {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  grossAmountKz: number;
  adminFeeKz: number; // 20% taxa administrativa automática
  netAmountKz: number; // 80% líquido para o utilizador
  balanceBeforeKz: number;
  remainingBalanceKz: number;
  method: 'Multicaixa Express' | 'Transferência Bancária IBAN';
  destination: string;
  reference: string;
  status: 'confirmed';
  createdAt: string;
}

export interface DepositRecord {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  amountKz: number;
  balanceBeforeKz: number;
  balanceAfterKz: number;
  method: 'Multicaixa Express' | 'Transferência Bancária IBAN' | 'Depósito Presencial / Comprovativo';
  reference: string;
  proofUrl?: string;
  proofFileName?: string;
  notes?: string;
  status: 'pending_approval' | 'confirmed' | 'rejected';
  reviewedByName?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export type ExtraYieldPlanId = 'plano_15d' | 'plano_30d' | 'plano_90d' | 'plano_180d';

export interface ExtraYieldRecord {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  planId: ExtraYieldPlanId;
  planName: string;
  termDays: 15 | 30 | 90 | 180;
  principalKz: number;
  bonusKz: number;
  totalReturnKz: number;
  fundingMethod: 'Saldo da Carteira KLASSORA' | 'Multicaixa Express' | 'Transferência Bancária IBAN';
  reference: string;
  proofUrl?: string;
  proofFileName?: string;
  notes?: string;
  status: 'pending_approval' | 'active' | 'paused' | 'matured' | 'rejected' | 'cancelled';
  maturityAt: string;
  createdAt: string;
  approvedAt?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  adminNotes?: string;
  creditedAt?: string;
}

export interface BankTransferProof {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  category:
    | 'Depósito / Transferência Geral'
    | 'Pagamento de Produto'
    | 'Rendimento Extra'
    | 'Repasse / Transferência Administrativa';
  amountKz: number;
  method: 'Multicaixa Express' | 'Transferência Bancária IBAN' | 'Depósito Presencial / Comprovativo';
  reference: string;
  proofUrl: string;
  proofFileName: string;
  notes?: string;
  status: 'pending_approval' | 'approved' | 'rejected';
  reviewedByName?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export type VirtualRoomStatus = 'pending_approval' | 'published' | 'archived' | 'rejected';

export interface VirtualRoom {
  id: string;
  title: string;
  category: string;
  description: string;
  priceKz: number;
  courseId?: string;
  courseTitle?: string;
  scheduleLabel: string;
  instructorId: string;
  instructorName: string;
  instructorPaid?: boolean;
  instructorPaidAt?: string;
  packageFeeKz?: number;
  perClassFeeKz?: number;
  paidClassCredits?: number;
  classesConducted?: number;
  isLive: boolean;
  status: VirtualRoomStatus;
  createdAt: string;
  updatedAt: string;
}

export interface VirtualRoomAccess {
  id: string; // `${roomId}_${studentId}`
  roomId: string;
  studentId: string;
  studentName: string;
  instructorId: string;
  grantedAt: string;
}

export interface VirtualRoomMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  isInstructorBroadcast: boolean;
  body: string;
  replyToId?: string;
  replyToSender?: string;
  replyToPreview?: string;
  createdAt: string;
}

export interface VirtualRoomParticipant {
  id: string; // user uid
  roomId: string;
  userName: string;
  userRole: UserRole;
  isHost: boolean;
  audioEnabled: boolean;
  videoEnabled: boolean;
  handRaised: boolean;
  joinedAt: string;
  lastSeenAt: string;
}

export interface VirtualRoomSignal {
  id: string;
  roomId: string;
  fromId: string;
  toId: string;
  type: 'offer' | 'answer' | 'ice';
  payload: string;
  createdAt: string;
}

export type VirtualRoomMaterialCategory = 'book' | 'diagram' | 'image' | 'slides' | 'notes';

export interface VirtualRoomMaterial {
  id: string;
  roomId: string;
  uploaderId: string;
  uploaderName: string;
  title: string;
  category: VirtualRoomMaterialCategory;
  description?: string;
  fileUrl: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface CourseQuestion {
  id: string;
  courseId: string;
  instructorId: string;
  studentThreadId: string;
  enrollmentId?: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  isInstructorReply: boolean;
  lessonId?: string;
  lessonTitle?: string;
  body: string;
  replyToId?: string;
  replyToSender?: string;
  replyToPreview?: string;
  createdAt: string;
}

export interface PlatformState {
  users: User[];
  courses: Course[];
  books: Book[];
  virtualRooms: VirtualRoom[];
  virtualRoomAccess: VirtualRoomAccess[];
  orders: Order[];
  enrollments: Enrollment[];
  certificates: Certificate[];
  warnings: InstructorWarning[];
  payouts: PayoutRecord[];
  withdrawals: WithdrawalRecord[];
  deposits: DepositRecord[];
  extraYields: ExtraYieldRecord[];
  transferProofs: BankTransferProof[];
  messages: InternalMessage[];
  complaints: Complaint[];
  adminRequests: AdminChangeRequest[];
  auditLogs: AuditLog[];
  fraudAttempts: FraudAttempt[];
}
