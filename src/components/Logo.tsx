import { useEffect, useRef, useState } from 'react';

export function Logo({
  src,
  name,
  className = 'logo',
}: {
  src: string | null;
  name: string;
  className?: string;
}) {
  return (
    <span className={className} aria-hidden="true">
      <LogoContents key={src ?? ''} src={src} name={name} />
    </span>
  );
}
function LogoContents({ src, name }: { src: string | null; name: string }) {
  const [loaded, setLoaded] = useState(false),
    [nearViewport, setNearViewport] = useState(false),
    target = useRef<HTMLImageElement>(null);
  useEffect(() => {
    setLoaded(false);
    setNearViewport(false);
    if (!src) return;
    const image = target.current;
    if (!image || !('IntersectionObserver' in window)) {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNearViewport(true);
        observer.disconnect();
      },
      { rootMargin: '320px 0px' },
    );
    observer.observe(image);
    return () => observer.disconnect();
  }, [src]);
  return (
    <>
      {src && (
        <img
          ref={target}
          className="logo-image"
          src={nearViewport ? src : undefined}
          alt=""
          loading={nearViewport ? 'eager' : 'lazy'}
          decoding="async"
          data-loaded={loaded}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
        />
      )}
      <span className="logo-initials">{name.slice(0, 2).toLocaleUpperCase()}</span>
    </>
  );
}
