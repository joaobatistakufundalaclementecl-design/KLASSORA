import React, { useState } from 'react';
import { BookOpen, GraduationCap } from 'lucide-react';

interface SmartImageProps {
  src?: string;
  alt: string;
  title?: string;
  kind?: 'course' | 'book' | 'hero';
  className?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  title,
  kind = 'course',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-emerald-50/70 text-slate-600 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        {kind === 'book' ? (
          <BookOpen className="w-8 h-8 text-[#0F766E] mb-2" />
        ) : (
          <GraduationCap className="w-8 h-8 text-[#0F766E] mb-2" />
        )}
        <p className="text-xs font-medium text-slate-700 line-clamp-2 max-w-[180px]">
          {title || alt}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
