import React, { useEffect, useState } from 'react';

interface CardArtImageProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  fallbackSubtitle?: string;
  fallbackBadge?: string;
  className?: string;
  fallbackClassName?: string;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
}

export const CardArtImage: React.FC<CardArtImageProps> = ({
  src,
  alt,
  fallbackTitle,
  fallbackSubtitle,
  fallbackBadge,
  className = 'h-full w-full object-cover',
  fallbackClassName = 'flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-800 to-slate-950 p-2 text-center',
  loading = 'lazy',
  draggable = false,
}) => {
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
  }, [src]);

  if (failed || !src) {
    return (
      <div className={fallbackClassName} role="img" aria-label={alt}>
        {fallbackBadge && (
          <div className="font-mono text-[10px] text-slate-400">{fallbackBadge}</div>
        )}
        <div className="mt-0.5 line-clamp-2 text-xs font-bold text-white">{fallbackTitle}</div>
        {fallbackSubtitle && (
          <div className="mt-0.5 line-clamp-1 text-[10px] text-slate-400">{fallbackSubtitle}</div>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      draggable={draggable}
      loading={loading}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
