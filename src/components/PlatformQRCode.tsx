import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

interface PlatformQRCodeProps {
  value: string;
  size?: number;
  alt?: string;
  caption?: string;
  downloadFileName?: string;
  className?: string;
}

export const PlatformQRCode: React.FC<PlatformQRCodeProps> = ({
  value,
  size = 112,
  alt = 'Código QR Oficial KLASSORA',
  caption,
  downloadFileName,
  className = '',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: Math.max(200, size * 2),
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div className={`inline-flex flex-col items-center gap-1.5 ${className}`}>
      <div
        className="bg-white p-1.5 border border-slate-200 rounded-lg inline-flex items-center justify-center"
        style={{ width: size + 12, height: size + 12 }}
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={alt}
            width={size}
            height={size}
            className="block rounded-xs"
          />
        ) : (
          <div
            className="bg-slate-100 rounded-xs animate-pulse"
            style={{ width: size, height: size }}
          />
        )}
      </div>

      {caption && (
        <p className="text-[10px] text-slate-500 text-center leading-tight max-w-[140px]">
          {caption}
        </p>
      )}

      {downloadFileName && dataUrl && (
        <a
          href={dataUrl}
          download={downloadFileName}
          className="no-print inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline"
        >
          <Download className="w-3 h-3" />
          <span>Guardar QR</span>
        </a>
      )}
    </div>
  );
};
