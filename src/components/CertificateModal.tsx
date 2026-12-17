import React, { useEffect, useRef, useState } from 'react';
import { Award, Printer, Stamp, X } from 'lucide-react';
import { OFFICIAL_PLATFORM_PHONE, OFFICIAL_PLATFORM_URL } from '../data/seedData';
import { Certificate } from '../types';
import { formatDatePt } from '../utils/format';
import { OfficialStamp } from './OfficialStamp';
import { PlatformQRCode } from './PlatformQRCode';

interface CertificateModalProps {
  certificate: Certificate;
  onClose: () => void;
}

const CERT_SIZE = 720;

export const CertificateModal: React.FC<CertificateModalProps> = ({ certificate, onClose }) => {
  const [stamped, setStamped] = useState(true);
  const [scale, setScale] = useState(1);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const availableWidth = containerRef.current.clientWidth;
      if (availableWidth > 0) {
        setScale(Math.min(1, availableWidth / CERT_SIZE));
      }
    };
    updateScale();

    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      const observer = new ResizeObserver(updateScale);
      observer.observe(containerRef.current);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const qrPayload = [
    'KLASSORA · ILASORA — Certificado Oficial',
    `Titular: ${certificate.studentName}`,
    `Curso: ${certificate.courseTitle}`,
    `Código: ${certificate.verificationCode}`,
    `Emissão: ${formatDatePt(certificate.issuedAt)}`,
    `Contacto / WhatsApp: ${OFFICIAL_PLATFORM_PHONE}`,
    `Plataforma: ${OFFICIAL_PLATFORM_URL}`,
  ].join('\n');

  const scaledDimension = Math.round(CERT_SIZE * scale);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Certificado Digital"
    >
      <div className="bg-white w-full max-w-[820px] max-h-[95vh] flex flex-col rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        {/* Modal Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b border-slate-200 no-print shrink-0 bg-white">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Award className="w-4 h-4 text-[#0F766E]" />
            <span>Certificado Digital Oficial (1:1)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStamped((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                stamped
                  ? 'bg-emerald-50 border-emerald-300 text-[#0F766E]'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Stamp className="w-4 h-4" />
              <span>{stamped ? 'Carimbo Oficial Ativo' : 'Carimbar Certificado'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / Guardar PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Responsive Scaled Equal-Dimension Certificate Viewport */}
        <div className="p-4 sm:p-8 bg-slate-100 overflow-y-auto flex flex-col items-center">
          <div ref={containerRef} className="w-full max-w-[720px] flex justify-center">
            <div
              style={{
                width: `${scaledDimension}px`,
                height: `${scaledDimension}px`,
              }}
              className="relative shrink-0"
            >
              {/* Fixed 720x720 Square Certificate Sheet — Identical Width & Length with Symmetrical Borders */}
              <div
                id="klassora-certificate-sheet"
                style={{
                  width: `${CERT_SIZE}px`,
                  height: `${CERT_SIZE}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }}
                className="bg-[#FCFBF7] p-[22px] shadow-lg relative overflow-hidden select-none"
              >
                {/* Outer Architectural Deep Teal Border (Equal on all 4 sides) */}
                <div className="w-full h-full border-[4px] border-[#0F766E] p-[10px] bg-white relative">
                  {/* Inner Gold Double Frame (Equal on all 4 sides) */}
                  <div className="w-full h-full border-[1.5px] border-[#B4892B] p-[28px] flex flex-col justify-between relative overflow-hidden">
                    {/* Symmetrical Corner Ornaments */}
                    <svg
                      width="36"
                      height="36"
                      viewBox="0 0 36 36"
                      className="absolute top-[8px] left-[8px] text-[#B4892B]"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M2 24V2H24" stroke="currentColor" strokeWidth="1.8" />
                      <path d="M7 18V7H18" stroke="#0F766E" strokeWidth="1.2" />
                    </svg>
                    <svg
                      width="36"
                      height="36"
                      viewBox="0 0 36 36"
                      className="absolute top-[8px] right-[8px] text-[#B4892B] rotate-90"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M2 24V2H24" stroke="currentColor" strokeWidth="1.8" />
                      <path d="M7 18V7H18" stroke="#0F766E" strokeWidth="1.2" />
                    </svg>
                    <svg
                      width="36"
                      height="36"
                      viewBox="0 0 36 36"
                      className="absolute bottom-[8px] right-[8px] text-[#B4892B] rotate-180"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M2 24V2H24" stroke="currentColor" strokeWidth="1.8" />
                      <path d="M7 18V7H18" stroke="#0F766E" strokeWidth="1.2" />
                    </svg>
                    <svg
                      width="36"
                      height="36"
                      viewBox="0 0 36 36"
                      className="absolute bottom-[8px] left-[8px] text-[#B4892B] -rotate-90"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path d="M2 24V2H24" stroke="currentColor" strokeWidth="1.8" />
                      <path d="M7 18V7H18" stroke="#0F766E" strokeWidth="1.2" />
                    </svg>

                    {/* Subtle Center Watermark Emblem */}
                    <div
                      className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04]"
                      aria-hidden="true"
                    >
                      <svg width="280" height="280" viewBox="0 0 24 24" fill="none">
                        <rect width="24" height="24" rx="5" fill="#0F766E" />
                        <path
                          d="M7 6.5V17.5M17 6.5L10.5 12L17 17.5"
                          stroke="white"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    {/* Top Header */}
                    <div className="relative z-10 text-center space-y-2.5 pt-1">
                      <div className="inline-flex items-center justify-center gap-2.5">
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <rect width="24" height="24" rx="5" fill="#0F766E" />
                          <path
                            d="M7 6.5V17.5M17 6.5L10.5 12L17 17.5"
                            stroke="white"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <div className="text-left">
                          <p className="text-base font-bold tracking-wider text-slate-900 leading-none">
                            KLASSORA · ILASORA
                          </p>
                          <p className="text-[9px] font-semibold tracking-[0.2em] text-[#B4892B] uppercase mt-0.5">
                            Ensino Digital &amp; Certificação · Angola
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-3 pt-1">
                        <span className="h-[1px] w-16 bg-[#B4892B]/60" />
                        <span className="text-[11px] font-mono font-semibold tracking-[0.26em] text-[#0F766E] uppercase">
                          Certificado Oficial
                        </span>
                        <span className="h-[1px] w-16 bg-[#B4892B]/60" />
                      </div>
                    </div>

                    {/* Main Recipient & Course Content */}
                    <div className="relative z-10 text-center space-y-4 px-4">
                      <p className="text-sm text-slate-600 tracking-wide">
                        Certifica-se para os devidos efeitos que
                      </p>

                      <div className="max-w-[520px] mx-auto pb-2 border-b-[1.5px] border-[#B4892B]/70">
                        <h2 className="text-[30px] leading-tight font-bold text-[#0F172A] tracking-tight">
                          {certificate.studentName}
                        </h2>
                      </div>

                      <p className="text-[14px] text-slate-700 max-w-[530px] mx-auto leading-relaxed">
                        concluiu com aproveitamento todas as atividades e requisitos da formação{' '}
                        <strong className="text-[#0F766E] font-bold">
                          {certificate.courseTitle}
                        </strong>
                        , perfazendo uma carga horária total de{' '}
                        <strong className="tabular-nums text-slate-900">
                          {certificate.totalHours} hora(s)
                        </strong>{' '}
                        através da plataforma digital KLASSORA.
                      </p>
                    </div>

                    {/* Symmetrical 3-Column Metadata Strip */}
                    <div className="relative z-10 grid grid-cols-3 border-y border-slate-200 py-3.5 text-center divide-x divide-slate-200 bg-slate-50/60">
                      <div className="px-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Formador / Entidade
                        </p>
                        <p className="text-xs font-bold text-slate-900 mt-1 truncate">
                          {certificate.instructorName}
                        </p>
                      </div>
                      <div className="px-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Data de Emissão
                        </p>
                        <p className="text-xs font-bold text-slate-900 mt-1 tabular-nums">
                          {formatDatePt(certificate.issuedAt)}
                        </p>
                      </div>
                      <div className="px-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Código de Verificação
                        </p>
                        <p className="text-xs font-mono font-bold text-[#0F766E] mt-1 tabular-nums truncate">
                          {certificate.verificationCode}
                        </p>
                      </div>
                    </div>

                    {/* Symmetrical Footer: QR Verification + Center Signature + Official Stamp */}
                    <div className="relative z-10 grid grid-cols-3 items-center gap-3 pt-1">
                      {/* Left: QR Code + Contact */}
                      <div className="flex items-center gap-2.5 text-left">
                        <PlatformQRCode
                          value={qrPayload}
                          size={78}
                          alt={`Código QR do certificado ${certificate.verificationCode}`}
                        />
                        <div className="space-y-0.5 text-[9.5px] text-slate-600 leading-tight">
                          <p className="font-bold text-slate-900">Verificação QR</p>
                          <p>KLASSORA · Angola</p>
                          <p className="font-mono font-semibold text-[#0F766E]">
                            {OFFICIAL_PLATFORM_PHONE}
                          </p>
                        </div>
                      </div>

                      {/* Center: Executive Signature Line */}
                      <div className="flex flex-col items-center justify-end text-center pt-4">
                        <div className="w-44 border-b border-slate-400 pb-1">
                          <p className="text-[11px] font-semibold italic text-slate-700">
                            Direção Geral KLASSORA
                          </p>
                        </div>
                        <p className="text-[9.5px] text-slate-500 mt-1">
                          Administrador Principal
                        </p>
                        <p className="text-[10.5px] font-bold text-slate-900 mt-0.5">
                          João Baptista Clemente
                        </p>
                      </div>

                      {/* Right: Official Ink Stamp */}
                      <div className="flex flex-col items-end justify-center pr-1">
                        {stamped ? (
                          <div className="flex flex-col items-center">
                            <OfficialStamp
                              verificationCode={certificate.verificationCode}
                              className="!w-[108px] !h-[108px]"
                            />
                          </div>
                        ) : (
                          <div className="w-[108px] h-[108px] border border-dashed border-slate-300 rounded-full flex items-center justify-center text-[9px] text-slate-400 text-center px-2">
                            Sem Carimbo
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
