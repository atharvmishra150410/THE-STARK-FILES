import React, { useState } from 'react';

interface StarkEmblemProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Brand emblem for THE STARK FILES featuring the 3D metallic
 * magnifying-glass & document-analysis application icon with
 * an inline SVG fallback if the image fails to load.
 */
export function StarkEmblem({ size = 'md', className = '' }: StarkEmblemProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-12 h-12 rounded-xl'
        : 'w-10 h-10 rounded-xl';

  if (imgFailed) {
    return (
      <div
        className={`${dims} relative shrink-0 bg-gradient-to-br from-[#711F22] to-[#561518] border border-[#C69A4A]/65 shadow-[0_3px_10px_rgba(113,31,34,0.22)] flex items-center justify-center ${className}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 40 40" fill="none" className="w-[78%] h-[78%]" xmlns="http://www.w3.org/2000/svg">
          <path d="M11.5 9.5H22L26.5 14V29.5H11.5V9.5Z" stroke="#E7D9C3" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="22.8" cy="22.8" r="5.6" fill="#711F22" stroke="#C69A4A" strokeWidth="2" />
          <path d="M27.1 27.1L31.4 31.4" stroke="#C69A4A" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${dims} relative shrink-0 overflow-hidden bg-[#711F22] border border-[#C69A4A]/55 shadow-[0_3px_12px_rgba(113,31,34,0.24)] ${className}`}
    >
      <img
        src="/icons/stark-files-icon-192.png"
        alt="THE STARK FILES emblem"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
