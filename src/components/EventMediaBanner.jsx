import { CalendarDays } from 'lucide-react';
import { useEffect, useState } from 'react';

export const CATEGORY_STYLES = {
  Technical: {
    badge: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100',
    gradient: 'from-indigo-500 via-indigo-600 to-violet-600',
  },
  Cultural: {
    badge: 'bg-pink-50 text-pink-700 ring-1 ring-pink-100',
    gradient: 'from-pink-500 via-rose-500 to-fuchsia-600',
  },
  Workshop: {
    badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
    gradient: 'from-amber-500 via-orange-500 to-amber-600',
  },
  Sports: {
    badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
    gradient: 'from-emerald-500 via-teal-500 to-cyan-600',
  },
  Seminar: {
    badge: 'bg-sky-50 text-sky-700 ring-1 ring-sky-100',
    gradient: 'from-sky-500 via-blue-500 to-indigo-600',
  },
};

export default function EventMediaBanner({
  image,
  title,
  category,
  className = 'h-40 w-full',
  iconSize = 'h-8 w-8',
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [image]);

  const style = CATEGORY_STYLES[category] || CATEGORY_STYLES.Technical;
  const showImage = Boolean(image && image.trim() && !hasError);

  if (showImage) {
    return (
      <div className={`overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={image}
          alt={title || 'Event banner'}
          onError={() => setHasError(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br ${style.gradient} text-white/90 ${className}`}
    >
      <CalendarDays className={iconSize} />
    </div>
  );
}
