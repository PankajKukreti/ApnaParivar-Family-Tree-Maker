import { useState } from 'react';
import { User } from 'lucide-react';
import { Person } from '../types/family';
import { getResolvedPhotoUrl } from '../assets/sampleImages';
import { isSafeImageUrl } from '../utils/storage';

interface AvatarCircleProps {
  person: Person;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

const ICON_SIZES = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-7 h-7',
};

export function AvatarCircle({ person, size = 'md' }: AvatarCircleProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = getResolvedPhotoUrl(person);
  const hasPhoto = !imgFailed && Boolean(resolvedSrc) && (resolvedSrc!.startsWith('/') || resolvedSrc!.startsWith('data:') || isSafeImageUrl(resolvedSrc));

  const ringClass = person.isLate
    ? 'ring-[1.5px] ring-[#9E8B78]/60 ring-offset-2 ring-offset-white'
    : 'ring-1 ring-black/[0.06]';

  if (hasPhoto && resolvedSrc) {
    return (
      <img
        src={resolvedSrc}
        alt={person.name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} ${ringClass} rounded-full object-cover object-top shrink-0 bg-[#F2F0EC] ${
          person.isLate ? 'sepia-[0.18]' : ''
        }`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${SIZE_CLASSES[size]} ${ringClass} rounded-full flex items-center justify-center shrink-0 select-none bg-[#EEEDE8] text-[#78746C]`}
    >
      <User className={ICON_SIZES[size]} strokeWidth={1.6} />
    </div>
  );
}
