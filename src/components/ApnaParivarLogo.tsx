import React from 'react';

interface ApnaParivarLogoProps {
  compact?: boolean;
  className?: string;
}

export function ApnaParivarLogo({ compact = false, className = '' }: ApnaParivarLogoProps) {
  return (
    <span className={`font-display text-[17px] font-semibold tracking-tight text-[#1C1917] whitespace-nowrap ${className}`}>
      ApnaParivar
      {!compact && (
        <span className="hidden xl:inline font-sans text-[11px] font-medium text-[#78746E] ml-1.5 tracking-normal">
          Family Tree Maker
        </span>
      )}
    </span>
  );
}
