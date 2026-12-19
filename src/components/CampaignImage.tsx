import { useState } from 'react';
import { HeartHandshake } from 'lucide-react';

interface CampaignImageProps {
  src?: string;
  alt: string;
  category?: string;
  className?: string;
}

export function CampaignImage({
  src,
  alt,
  category,
  className = 'w-full h-44 object-cover',
}: CampaignImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`bg-gradient-to-br from-slate-100 via-teal-50 to-slate-200 flex flex-col items-center justify-center text-slate-600 p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <HeartHandshake className="w-7 h-7 text-teal-700 mb-2" strokeWidth={1.75} />
        <span className="text-xs font-medium text-slate-700 text-center line-clamp-1">
          {category || 'Program Yayasan'}
        </span>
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
}
