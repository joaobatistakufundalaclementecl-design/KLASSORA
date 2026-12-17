import React, { useId } from 'react';
import { OFFICIAL_PLATFORM_PHONE } from '../data/seedData';

interface OfficialStampProps {
  verificationCode?: string;
  className?: string;
}

export const OfficialStamp: React.FC<OfficialStampProps> = ({
  verificationCode,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const topPathId = `klassora-stamp-top-${uid}`;
  const bottomPathId = `klassora-stamp-bottom-${uid}`;

  return (
    <div
      className={`inline-flex items-center justify-center select-none -rotate-6 w-28 h-28 sm:w-32 sm:h-32 ${className}`}
      aria-label="Carimbo Oficial KLASSORA"
    >
      <svg
        viewBox="0 0 180 180"
        className="w-full h-full text-[#0F766E] opacity-95"
        role="img"
        aria-label="Carimbo Oficial da Plataforma KLASSORA"
      >
        <defs>
          <path id={topPathId} d="M 26,90 A 64,64 0 1,1 154,90" />
          <path id={bottomPathId} d="M 24,96 A 66,66 0 0,0 156,96" />
        </defs>

        {/* Outer institutional rings */}
        <circle
          cx="90"
          cy="90"
          r="84"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
        />
        <circle
          cx="90"
          cy="90"
          r="78"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="3 2.5"
        />
        <circle
          cx="90"
          cy="90"
          r="52"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />

        {/* Curved top and bottom text */}
        <text
          fill="currentColor"
          fontSize="10.5"
          fontWeight="700"
          letterSpacing="2"
          fontFamily="Outfit, Plus Jakarta Sans, system-ui, sans-serif"
        >
          <textPath href={`#${topPathId}`} startOffset="50%" textAnchor="middle">
            KLASSORA · ILASORA · ANGOLA
          </textPath>
        </text>

        <text
          fill="currentColor"
          fontSize="9.2"
          fontWeight="700"
          letterSpacing="1.6"
          fontFamily="Outfit, Plus Jakarta Sans, system-ui, sans-serif"
        >
          <textPath href={`#${bottomPathId}`} startOffset="50%" textAnchor="middle">
            CERTIFICADO VERIFICADO
          </textPath>
        </text>

        {/* Center banner lines */}
        <line x1="20" y1="73" x2="160" y2="73" stroke="currentColor" strokeWidth="1.6" />
        <line x1="20" y1="107" x2="160" y2="107" stroke="currentColor" strokeWidth="1.6" />

        {/* Side stars */}
        <text x="31" y="94" fill="currentColor" fontSize="11" textAnchor="middle">
          ★
        </text>
        <text x="149" y="94" fill="currentColor" fontSize="11" textAnchor="middle">
          ★
        </text>

        {/* Center text */}
        <text
          x="90"
          y="87"
          fill="currentColor"
          fontSize="10.5"
          fontWeight="800"
          letterSpacing="1"
          textAnchor="middle"
          fontFamily="Outfit, Plus Jakarta Sans, system-ui, sans-serif"
        >
          CARIMBO OFICIAL
        </text>
        <text
          x="90"
          y="100"
          fill="currentColor"
          fontSize="8"
          fontWeight="700"
          letterSpacing="0.5"
          textAnchor="middle"
          fontFamily="JetBrains Mono, monospace"
        >
          {verificationCode ? verificationCode.slice(0, 14) : OFFICIAL_PLATFORM_PHONE}
        </text>

        {/* Subtle inner crest */}
        <text
          x="90"
          y="63"
          fill="currentColor"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="1.2"
          textAnchor="middle"
          fontFamily="Outfit, system-ui, sans-serif"
        >
          DIREÇÃO GERAL
        </text>
        <text
          x="90"
          y="123"
          fill="currentColor"
          fontSize="7.2"
          fontWeight="600"
          textAnchor="middle"
          fontFamily="JetBrains Mono, monospace"
        >
          {OFFICIAL_PLATFORM_PHONE}
        </text>
      </svg>
    </div>
  );
};
