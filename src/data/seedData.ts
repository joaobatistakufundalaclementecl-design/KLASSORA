import { ExtraYieldPlanId, PlatformState } from '../types';

export const WITHDRAWAL_ADMIN_FEE_RATE = 0.2;
export const DEFAULT_VIRTUAL_ROOM_PACKAGE_FEE_KZ = 5000;
export const DEFAULT_VIRTUAL_ROOM_CLASS_FEE_KZ = 2000;

export interface ExtraYieldPlan {
  id: ExtraYieldPlanId;
  name: string;
  termDays: 15 | 30 | 90 | 180;
  bonusRate: number;
  multiplierLabel: string;
  description: string;
  examplePrincipalKz: number;
  exampleTotalKz: number;
}

export const EXTRA_YIELD_MIN_BALANCE_KZ = 2000;

export const EXTRA_YIELD_PLANS: ExtraYieldPlan[] = [
  {
    id: 'plano_15d',
    name: 'Plano Quinzenal (15 Dias)',
    termDays: 15,
    bonusRate: 0.25,
    multiplierLabel: '+25% de acréscimo (1,25x)',
    description:
      'Requer saldo mínimo de 2.000 Kz na carteira e aprovação do Administrador Principal. Ex: ativa 2.000 Kz e em 15 dias aumenta +500 Kz (recebe 2.500 Kz).',
    examplePrincipalKz: 2000,
    exampleTotalKz: 2500,
  },
  {
    id: 'plano_30d',
    name: 'Plano Mensal (30 Dias)',
    termDays: 30,
    bonusRate: 0.5,
    multiplierLabel: '+50% de acréscimo (1,5x)',
    description:
      'Requer saldo mínimo de 2.000 Kz na carteira e aprovação do Administrador Principal. Ex: ativa 2.000 Kz e em 30 dias aumenta +1.000 Kz (recebe 3.000 Kz).',
    examplePrincipalKz: 2000,
    exampleTotalKz: 3000,
  },
  {
    id: 'plano_90d',
    name: 'Plano Trimestral (90 Dias)',
    termDays: 90,
    bonusRate: 1.5,
    multiplierLabel: '+150% de acréscimo (2,5x)',
    description:
      'Requer saldo mínimo de 2.000 Kz na carteira e aprovação do Administrador Principal. Ex: ativa 2.000 Kz e em 90 dias aumenta +3.000 Kz (recebe 5.000 Kz).',
    examplePrincipalKz: 2000,
    exampleTotalKz: 5000,
  },
  {
    id: 'plano_180d',
    name: 'Plano Semestral (180 Dias)',
    termDays: 180,
    bonusRate: 3.0,
    multiplierLabel: '+300% de acréscimo (4x)',
    description:
      'Requer saldo mínimo de 2.000 Kz na carteira e aprovação do Administrador Principal. Ex: ativa 2.000 Kz e em 180 dias aumenta +6.000 Kz (recebe 8.000 Kz).',
    examplePrincipalKz: 2000,
    exampleTotalKz: 8000,
  },
];

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_klassora_studio_1796115623589.jpg',
  courseTech: '/src/assets/images/course_web_engineering_1796115624082.jpg',
  courseFinance: '/src/assets/images/course_business_finance_1796115624725.jpg',
  courseDesign: '/src/assets/images/course_digital_design_1796115624835.jpg',
  bookGreen: '/src/assets/images/book_angola_empreendedor_1796115625496.jpg',
  bookCharcoal: '/src/assets/images/book_financas_kwanza_1796115625532.jpg',
};

export const COURSE_CATEGORIES = [
  'Tecnologia e Programação',
  'Negócios e Finanças',
  'Design e Criatividade',
  'Marketing Digital',
  'Idiomas e Comunicação',
  'Gestão e Liderança',
];

export const BOOK_CATEGORIES = [
  'Empreendedorismo',
  'Finanças Pessoais',
  'Tecnologia',
  'Desenvolvimento Pessoal',
  'Literatura e Ensaios',
];

export const OFFICIAL_PLATFORM_URL = 'https://klassora.vercel.app';
export const OFFICIAL_PLATFORM_PHONE = '+244 964 856 978';
export const OFFICIAL_PLATFORM_PHONE_RAW = '244964856978';

export const OFFICIAL_BANK_ACCOUNTS = {
  accountHolder: 'João Baptista Kufudanla Clemente',
  phone: '+244 964 856 978',
  accounts: [
    {
      bank: 'BFA — Banco de Fomento Angola',
      shortName: 'BFA',
      accountNumber: '19282434530001',
      iban: '00600009282434530141',
    },
    {
      bank: 'Banco BIC',
      shortName: 'BIC',
      accountNumber: '17132522514001',
      iban: 'A006005100007132522514183',
    },
  ],
};

export const OFFICIAL_CHANNELS = [
  { name: 'WhatsApp Oficial', detail: '+244 964 856 978', href: 'https://wa.me/244964856978', kind: 'social' },
  { name: 'Telemóvel (Chamada Direta)', detail: '+244 964 856 978', href: 'tel:+244964856978', kind: 'phone' },
  { name: 'SMS Oficial', detail: '+244 964 856 978', href: 'sms:+244964856978', kind: 'phone' },
  { name: 'Facebook', detail: '/klassora.ao · +244 964 856 978', href: 'https://wa.me/244964856978?text=Ol%C3%A1%20KLASSORA%20(Facebook)', kind: 'social' },
  { name: 'Instagram', detail: '@klassora.ao · +244 964 856 978', href: 'https://wa.me/244964856978?text=Ol%C3%A1%20KLASSORA%20(Instagram)', kind: 'social' },
  { name: 'TikTok', detail: '@klassora.oficial · +244 964 856 978', href: 'https://wa.me/244964856978?text=Ol%C3%A1%20KLASSORA%20(TikTok)', kind: 'social' },
  { name: 'Telegram', detail: '+244 964 856 978', href: 'https://t.me/+244964856978', kind: 'social' },
  { name: 'YouTube', detail: 'KLASSORA Academia', href: 'https://youtube.com', kind: 'social' },
];

export const PLATFORM_TERMS_SUMMARY = [
  '1. Aceitação Obrigatória: O registo na plataforma KLASSORA (ILASORA) exige a aceitação integral destas normas de utilização, ética pedagógica e comércio.',
  '2. Comissões e Pagamentos (Fase 1): Cada curso ou livro vendido gera uma comissão de 20% para a plataforma KLASSORA e 80% líquidos para o formador ou vendedor, sujeitos a validação administrativa.',
  '3. Qualidade e Direitos Autorais: O formador e o vendedor garantem que os vídeos, materiais didáticos e livros publicados são originais ou devidamente licenciados.',
  '4. Disciplina dos Formadores — 1.ª Infração: O incumprimento das regras pedagógicas, atrasos injustificados ou conteúdo inadequado origina uma advertência formal com confirmação digital obrigatória.',
  '5. Disciplina dos Formadores — 2.ª Infração: A reincidência implica a aplicação de uma penalização financeira deduzida diretamente sobre o saldo a receber do formador.',
  '6. Segurança e Administração: O Administrador Principal detém autoridade final sobre aprovações, suspensões de contas e alterações críticas propostas por administradores auxiliares.',
];

export const INITIAL_PLATFORM_STATE: PlatformState = {
  users: [
    {
      id: 'usr-admin-main',
      name: 'João Baptista Kufudanla Clemente',
      email: 'admin@klassora.ao',
      password: '123456',
      secondPassword: '2026',
      phone: '+244 964 856 978',
      role: 'main_admin',
      status: 'active',
      bio: 'Administrador Principal responsável pela supervisão geral da KLASSORA (ILASORA).',
      termsAccepted: true,
      termsAcceptedAt: '2026-01-10T09:00:00.000Z',
      createdAt: '2026-01-10T09:00:00.000Z',
    },
    {
      id: 'usr-admin-aux',
      name: 'Helena Sebastião',
      email: 'auxiliar@klassora.ao',
      password: '123456',
      phone: '+244 924 112 300',
      role: 'aux_admin',
      status: 'active',
      bio: 'Administradora Auxiliar dedicada à moderação de cursos, livros e suporte aos alunos.',
      termsAccepted: true,
      termsAcceptedAt: '2026-01-15T10:30:00.000Z',
      createdAt: '2026-01-15T10:30:00.000Z',
    },
    {
      id: 'usr-inst-1',
      name: 'Eng. Mateus Neto',
      email: 'formador@klassora.ao',
      password: '123456',
      secondPassword: '4321',
      phone: '+244 925 890 120',
      role: 'instructor',
      status: 'active',
      bio: 'Engenheiro de Software e Formador de Desenvolvimento Web e Sistemas Empresariais em Luanda.',
      termsAccepted: true,
      termsAcceptedAt: '2026-02-01T08:15:00.000Z',
      createdAt: '2026-02-01T08:15:00.000Z',
    },
    {
      id: 'usr-inst-2',
      name: 'Dra. Carla Domingos',
      email: 'carla@klassora.ao',
      password: '123456',
      phone: '+244 950 310 440',
      role: 'instructor',
      status: 'active',
      bio: 'Consultora financeira e docente de gestão empresarial para PMEs angolanas.',
      termsAccepted: true,
      termsAcceptedAt: '2026-02-05T11:20:00.000Z',
      createdAt: '2026-02-05T11:20:00.000Z',
    },
    {
      id: 'usr-seller-1',
      name: 'Edições Kwanza Sul',
      email: 'vendedor@klassora.ao',
      password: '123456',
      phone: '+244 923 778 901',
      role: 'seller',
      status: 'active',
      bio: 'Livraria parceira especializada em obras técnicas, finanças e empreendedorismo nacional.',
      termsAccepted: true,
      termsAcceptedAt: '2026-02-12T14:00:00.000Z',
      createdAt: '2026-02-12T14:00:00.000Z',
    },
    {
      id: 'usr-student-1',
      name: 'Diogo Manuel',
      email: 'aluno@klassora.ao',
      password: '123456',
      secondPassword: '1234',
      phone: '+244 950 887 210',
      role: 'student',
      status: 'active',
      bio: 'Estudante de engenharia e empreendedor digital em Benguela.',
      termsAccepted: true,
      termsAcceptedAt: '2026-03-02T16:45:00.000Z',
      createdAt: '2026-03-02T16:45:00.000Z',
    },
  ],
  courses: [
    {
      id: 'crs-web-fullstack',
      title: 'Desenvolvimento Web Moderno com TypeScript e React',
      category: 'Tecnologia e Programação',
      description:
        'Domine a criação de aplicações web profissionais do zero à publicação, com arquitetura limpa, gestão de estado e boas práticas para o mercado angolano e internacional.',
      priceKz: 35000,
      imageUrl: GENERATED_IMAGES.courseTech,
      instructorId: 'usr-inst-1',
      instructorName: 'Eng. Mateus Neto',
      status: 'published',
      createdAt: '2026-02-10T10:00:00.000Z',
      updatedAt: '2026-02-10T10:00:00.000Z',
      modules: [
        {
          id: 'mod-1',
          title: 'Módulo 1: Fundamentos de Interface e TypeScript',
          lessons: [
            {
              id: 'les-101',
              title: 'Estrutura de projeto e tipagem estrita',
              durationMinutes: 18,
              videoUrl: 'builtin://web-01',
              materialSummary:
                'Resumo técnico sobre configuração do tsconfig, interfaces de domínio e organização modular de componentes React.',
              materialDownloadLabel: 'Guia_TypeScript_Modulo1.pdf',
            },
            {
              id: 'les-102',
              title: 'Componentes reutilizáveis e acessibilidade',
              durationMinutes: 24,
              videoUrl: 'builtin://web-02',
              materialSummary:
                'Padrões de composição, contraste WCAG AA e adaptação responsiva entre telemóveis e computadores.',
              materialDownloadLabel: 'Checklist_UI_Responsiva.pdf',
            },
          ],
        },
        {
          id: 'mod-2',
          title: 'Módulo 2: Gestão de Dados e Publicação',
          lessons: [
            {
              id: 'les-103',
              title: 'Fluxo de compras, carrinhos e persistência local',
              durationMinutes: 28,
              videoUrl: 'builtin://web-03',
              materialSummary:
                'Implementação prática de cálculo de comissões, registo de encomendas e validação de formulários.',
              materialDownloadLabel: 'Exercicio_Comercio_Digital.pdf',
            },
          ],
        },
      ],
    },
    {
      id: 'crs-financas-pme',
      title: 'Gestão Financeira e Contabilidade Prática em Kwanza',
      category: 'Negócios e Finanças',
      description:
        'Aprenda a estruturar fluxo de caixa, formação de preços, margem de lucro e controlo fiscal para pequenos negócios e prestadores de serviços em Angola.',
      priceKz: 28000,
      imageUrl: GENERATED_IMAGES.courseFinance,
      instructorId: 'usr-inst-2',
      instructorName: 'Dra. Carla Domingos',
      status: 'published',
      createdAt: '2026-02-18T09:00:00.000Z',
      updatedAt: '2026-02-18T09:00:00.000Z',
      modules: [
        {
          id: 'mod-201',
          title: 'Módulo 1: Fluxo de Caixa e Precificação',
          lessons: [
            {
              id: 'les-201',
              title: 'Separar contas pessoais das contas da empresa',
              durationMinutes: 16,
              videoUrl: 'builtin://fin-01',
              materialSummary:
                'Metodologia simples de registo diário de entradas e saídas em Kwanza com reserva de emergência.',
              materialDownloadLabel: 'Folha_Fluxo_Caixa_Kz.xlsx',
            },
            {
              id: 'les-202',
              title: 'Cálculo de margem líquida e comissões digitais',
              durationMinutes: 22,
              videoUrl: 'builtin://fin-02',
              materialSummary:
                'Como calcular preço final considerando custos fixos, impostos e comissões de plataformas digitais (80/20).',
              materialDownloadLabel: 'Calculadora_Precos_PME.pdf',
            },
          ],
        },
      ],
    },
    {
      id: 'crs-design-sistemas',
      title: 'Design Editorial, Tipografia e Identidade Visual',
      category: 'Design e Criatividade',
      description:
        'Crie marcas memoráveis, grelhas tipográficas elegantes e apresentações comerciais de alto padrão para clientes exigentes.',
      priceKz: 24500,
      imageUrl: GENERATED_IMAGES.courseDesign,
      instructorId: 'usr-inst-1',
      instructorName: 'Eng. Mateus Neto',
      status: 'published',
      createdAt: '2026-03-01T14:30:00.000Z',
      updatedAt: '2026-03-01T14:30:00.000Z',
      modules: [
        {
          id: 'mod-301',
          title: 'Módulo 1: Fundamentos da Grelha e Tipografia',
          lessons: [
            {
              id: 'les-301',
              title: 'Hierarquia visual e combinação de duas fontes',
              durationMinutes: 20,
              videoUrl: 'builtin://des-01',
              materialSummary:
                'Regras práticas de contraste, espaçamento e proporção 60-30-10 para interfaces e catálogos.',
              materialDownloadLabel: 'Manual_Tipografia_Editorial.pdf',
            },
            {
              id: 'les-302',
              title: 'Apresentação de identidade para clientes',
              durationMinutes: 25,
              videoUrl: 'builtin://des-02',
              materialSummary:
                'Como estruturar entregas profissionais e construir um portfólio sólido.',
            },
          ],
        },
      ],
    },
    {
      id: 'crs-marketing-pendente',
      title: 'Vendas Digitais e Tráfego Orgânico para Negócios Locais',
      category: 'Marketing Digital',
      description:
        'Estratégias práticas para atrair clientes pelo WhatsApp, Instagram e TikTok sem depender de orçamentos elevados.',
      priceKz: 19000,
      imageUrl: GENERATED_IMAGES.courseFinance,
      instructorId: 'usr-inst-2',
      instructorName: 'Dra. Carla Domingos',
      status: 'pending_approval',
      createdAt: '2026-03-20T11:00:00.000Z',
      updatedAt: '2026-03-20T11:00:00.000Z',
      modules: [
        {
          id: 'mod-401',
          title: 'Módulo 1: Posicionamento e Funil no WhatsApp',
          lessons: [
            {
              id: 'les-401',
              title: 'Catálogo estruturado e atendimento rápido',
              durationMinutes: 15,
              videoUrl: 'builtin://mkt-01',
              materialSummary: 'Modelos de scripts de atendimento e conversão direta.',
            },
          ],
        },
      ],
    },
  ],
  books: [
    {
      id: 'bk-empreendedor-ao',
      title: 'Manual do Empreendedor Moderno em Angola',
      author: 'Dr. António Kiala',
      category: 'Empreendedorismo',
      description:
        'Guia prático sobre formalização de empresas, captação de clientes, gestão de equipas e construção de negócios sustentáveis no mercado angolano.',
      priceKz: 9500,
      format: 'Digital + Físico',
      stock: 42,
      imageUrl: GENERATED_IMAGES.bookGreen,
      sellerId: 'usr-seller-1',
      sellerName: 'Edições Kwanza Sul',
      status: 'published',
      createdAt: '2026-02-15T12:00:00.000Z',
    },
    {
      id: 'bk-financas-kwanza',
      title: 'O Caminho da Prosperidade: Finanças em Kwanza',
      author: 'Dra. Carla Domingos',
      category: 'Finanças Pessoais',
      description:
        'Estratégias objetivas de poupança, controlo de orçamento familiar, mitigação de riscos e preparação para investimentos de longo prazo.',
      priceKz: 8000,
      format: 'Digital (PDF/EPUB)',
      stock: 150,
      imageUrl: GENERATED_IMAGES.bookCharcoal,
      sellerId: 'usr-inst-2',
      sellerName: 'Dra. Carla Domingos',
      status: 'published',
      createdAt: '2026-02-22T15:00:00.000Z',
    },
  ],
  orders: [
    {
      id: 'ORD-2026-001',
      buyerId: 'usr-student-1',
      buyerName: 'Diogo Manuel',
      sellerId: 'usr-inst-1',
      sellerName: 'Eng. Mateus Neto',
      itemType: 'course',
      itemId: 'crs-web-fullstack',
      itemTitle: 'Desenvolvimento Web Moderno com TypeScript e React',
      grossAmountKz: 35000,
      platformCommissionKz: 7000,
      sellerNetKz: 28000,
      paymentMethod: 'Transferência Bancária (Registo Fase 1)',
      paymentReference: 'REF-BAI-90841',
      status: 'confirmed',
      createdAt: '2026-03-05T10:15:00.000Z',
    },
    {
      id: 'ORD-2026-002',
      buyerId: 'usr-student-1',
      buyerName: 'Diogo Manuel',
      sellerId: 'usr-inst-1',
      sellerName: 'Eng. Mateus Neto',
      itemType: 'course',
      itemId: 'crs-design-sistemas',
      itemTitle: 'Design Editorial, Tipografia e Identidade Visual',
      grossAmountKz: 24500,
      platformCommissionKz: 4900,
      sellerNetKz: 19600,
      paymentMethod: 'Referência Manual (Fase 1)',
      paymentReference: 'REF-BFA-44120',
      status: 'confirmed',
      createdAt: '2026-03-08T14:20:00.000Z',
    },
    {
      id: 'ORD-2026-003',
      buyerId: 'usr-student-1',
      buyerName: 'Diogo Manuel',
      sellerId: 'usr-seller-1',
      sellerName: 'Edições Kwanza Sul',
      itemType: 'book',
      itemId: 'bk-empreendedor-ao',
      itemTitle: 'Manual do Empreendedor Moderno em Angola',
      grossAmountKz: 9500,
      platformCommissionKz: 1900,
      sellerNetKz: 7600,
      paymentMethod: 'Transferência Bancária (Registo Fase 1)',
      paymentReference: 'REF-BAI-99214',
      status: 'confirmed',
      createdAt: '2026-03-10T11:45:00.000Z',
    },
  ],
  enrollments: [
    {
      id: 'ENR-101',
      studentId: 'usr-student-1',
      courseId: 'crs-web-fullstack',
      completedLessonIds: ['les-101', 'les-102'],
      enrolledAt: '2026-03-05T10:15:00.000Z',
      lastAccessedAt: '2026-03-14T18:00:00.000Z',
    },
    {
      id: 'ENR-102',
      studentId: 'usr-student-1',
      courseId: 'crs-design-sistemas',
      completedLessonIds: ['les-301', 'les-302'],
      enrolledAt: '2026-03-08T14:20:00.000Z',
      lastAccessedAt: '2026-03-12T17:10:00.000Z',
    },
  ],
  certificates: [
    {
      id: 'CERT-102',
      verificationCode: 'KLS-2026-8410-DSGN',
      studentId: 'usr-student-1',
      studentName: 'Diogo Manuel',
      courseId: 'crs-design-sistemas',
      courseTitle: 'Design Editorial, Tipografia e Identidade Visual',
      instructorName: 'Eng. Mateus Neto',
      totalHours: 1,
      issuedAt: '2026-03-12T17:12:00.000Z',
    },
  ],
  warnings: [
    {
      id: 'WRN-001',
      instructorId: 'usr-inst-2',
      instructorName: 'Dra. Carla Domingos',
      infractionLevel: 1,
      reason: 'Material complementar do Módulo 1 enviado sem numeração de páginas padronizada.',
      penaltyAmountKz: 0,
      acknowledgedByInstructor: false,
      issuedById: 'usr-admin-main',
      issuedByName: 'João Batista Clemente',
      createdAt: '2026-03-15T09:30:00.000Z',
    },
  ],
  payouts: [
    {
      id: 'PAY-001',
      recipientId: 'usr-inst-1',
      recipientName: 'Eng. Mateus Neto',
      amountKz: 19600,
      method: 'Transferência Bancária IBAN (Confirmada)',
      reference: 'LIQ-2026-03-001',
      confirmedById: 'usr-admin-main',
      confirmedByName: 'João Batista Clemente',
      createdAt: '2026-03-13T15:00:00.000Z',
    },
  ],
  withdrawals: [],
  deposits: [],
  extraYields: [],
  transferProofs: [],
  messages: [
    {
      id: 'MSG-001',
      senderId: 'usr-student-1',
      senderName: 'Diogo Manuel',
      senderRole: 'student',
      recipientId: 'usr-inst-1',
      recipientName: 'Eng. Mateus Neto',
      recipientRole: 'instructor',
      subject: 'Dúvida sobre o Módulo 2 de TypeScript',
      body: 'Bom dia Engenheiro Mateus, gostei muito da aula de componentes reutilizáveis. O ficheiro do exercício prático do Módulo 2 já está disponível para descarregar?',
      read: true,
      createdAt: '2026-03-14T09:10:00.000Z',
    },
    {
      id: 'MSG-002',
      senderId: 'usr-inst-1',
      senderName: 'Eng. Mateus Neto',
      senderRole: 'instructor',
      recipientId: 'usr-student-1',
      recipientName: 'Diogo Manuel',
      recipientRole: 'student',
      subject: 'Re: Dúvida sobre o Módulo 2 de TypeScript',
      body: 'Olá Diogo! Sim, já se encontra anexado na lição 3 do Módulo 2. Qualquer questão adicional pode escrever por aqui.',
      read: false,
      createdAt: '2026-03-14T10:05:00.000Z',
    },
  ],
  complaints: [
    {
      id: 'CMP-001',
      reporterId: 'usr-student-1',
      reporterName: 'Diogo Manuel',
      targetType: 'book',
      targetTitle: 'Manual do Empreendedor Moderno em Angola',
      description: 'Gostaria de confirmar o prazo de entrega da edição física para a província de Benguela.',
      status: 'in_review',
      adminNotes: 'Equipa logística da Edições Kwanza Sul contactada para confirmar guia de envio.',
      createdAt: '2026-03-16T11:30:00.000Z',
      updatedAt: '2026-03-16T13:00:00.000Z',
    },
  ],
  adminRequests: [
    {
      id: 'REQ-001',
      requestedById: 'usr-admin-aux',
      requestedByName: 'Helena Sebastião',
      type: 'confirm_payout',
      targetId: 'usr-seller-1',
      targetLabel: 'Edições Kwanza Sul — Liquidação de 7.600 Kz',
      payload: { amountKz: 7600, method: 'Transferência Bancária IBAN' },
      justification: 'Venda confirmada ORD-2026-003 (80% líquido após 20% comissão KLASSORA). Solicita autorização final.',
      status: 'pending',
      createdAt: '2026-03-19T14:00:00.000Z',
    },
  ],
  auditLogs: [
    {
      id: 'LOG-001',
      actorId: 'usr-admin-main',
      actorName: 'João Batista Clemente',
      actorRole: 'main_admin',
      action: 'Liquidação Confirmada',
      details: 'Pagamento de 19.600 Kz confirmado para Eng. Mateus Neto (Ref: LIQ-2026-03-001).',
      createdAt: '2026-03-13T15:00:00.000Z',
    },
    {
      id: 'LOG-002',
      actorId: 'usr-admin-main',
      actorName: 'João Batista Clemente',
      actorRole: 'main_admin',
      action: 'Advertência Formal Emitida',
      details: '1.ª Infração registada para Dra. Carla Domingos (aguarda confirmação digital).',
      createdAt: '2026-03-15T09:30:00.000Z',
    },
    {
      id: 'LOG-003',
      actorId: 'usr-admin-aux',
      actorName: 'Helena Sebastião',
      actorRole: 'aux_admin',
      action: 'Pedido de Alteração Submetido',
      details: 'Solicitou aprovação do Administrador Principal para liquidar 7.600 Kz a Edições Kwanza Sul.',
      createdAt: '2026-03-19T14:00:00.000Z',
    },
  ],
  fraudAttempts: [],
  virtualRooms: [],
  virtualRoomAccess: [],
};
