import React, { useState } from 'react';

interface AnveshaLogoProps {
  compact?: boolean;
  onDark?: boolean;
  className?: string;
}

const ANVESHA_LOGO_SRC = 'src/assets/images/Anvesha AI Orbital A Emblem-2.png';

export function AnveshaLogo({ compact = false, onDark = false, className = '' }: AnveshaLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <div
        className={`w-8 h-8 rounded-full overflow-hidden shrink-0 border-2 border-[#C7A76C] ring-1 ring-[#8062D9]/45 shadow-sm transition-transform duration-300 group-hover:scale-105 flex items-center justify-center ${
          onDark ? 'bg-[#0C1930]' : 'bg-[#14243B]'
        }`}
      >
        {imgFailed ? (
          <span className="text-xs font-extrabold tracking-tight text-[#E0CFA8]">A</span>
        ) : (
          <img
            src={ANVESHA_LOGO_SRC}
            alt="ANVESHA & ZIVA Emblem"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top"
            referrerPolicy="no-referrer"
          />
        )}
      </div>
      {!compact && (
        <span
          className={`text-lg font-bold tracking-tight ${
            onDark ? 'text-[#F5F4EF]' : 'text-[#0C1930] dark:text-[#F5F4EF]'
          }`}
        >
          ANVESHA
        </span>
      )}
    </div>
  );
}
