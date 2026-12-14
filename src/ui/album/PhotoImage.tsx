import { useUi } from '@/i18n/LanguageProvider';
import { useEffect, useRef, useState } from 'react';
import { readOriginal, type Photo } from '@/capture/flight-album';

export function PhotoImage({ photo, full = false }: { photo: Photo; full?: boolean }) {
  const { t, format } = useUi();
  const image = useRef<HTMLImageElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let current = URL.createObjectURL(photo.thumbnail);
    if (image.current) image.current.src = current;
    if (full)
      void readOriginal(photo.id)
        .then((blob) => {
          if (cancelled) return;
          URL.revokeObjectURL(current);
          current = URL.createObjectURL(blob);
          if (image.current) image.current.src = current;
        })
        .catch(() => {
          if (!cancelled) setUnavailable(true);
        });
    return () => {
      cancelled = true;
      URL.revokeObjectURL(current);
    };
  }, [photo, full]);
  return (
    <>
      <img
        ref={image}
        alt={format.location(photo.locationLabel)}
        className={full ? 'tf-full-photo' : 'tf-cover'}
      />
      {unavailable && <span>{t('album.originalMissing')}</span>}
    </>
  );
}
