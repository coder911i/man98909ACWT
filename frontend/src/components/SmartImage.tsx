import React, { useState } from 'react';
import { IMAGE_MAP } from '../data/seedData';
import { ImageKey } from '../types/store';

interface SmartImageProps {
  imageKey: ImageKey;
  alt?: string;
  className?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({ imageKey, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);
  const meta = IMAGE_MAP[imageKey] ?? IMAGE_MAP.rudraksha;

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-light-primary-container via-light-surface-container to-light-surface-container-low text-light-on-primary-container p-4 text-center ${className}`}
        role="img"
        aria-label={alt || meta.alt}
      >
        <svg viewBox="0 0 64 64" className="w-10 h-10 mb-2 opacity-80" fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="24" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx="32" cy="32" r="11" stroke={meta.accent} strokeWidth="2" />
          <circle cx="32" cy="32" r="3" fill={meta.accent} />
        </svg>
        <span className="font-label text-label-sm leading-tight max-w-[160px] truncate">{alt || meta.alt}</span>
      </div>
    );
  }

  return (
    <img
      src={meta.src}
      alt={alt || meta.alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
