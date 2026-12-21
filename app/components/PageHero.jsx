import Reveal from '@/app/components/Reveal';

export default function PageHero({
  children,
  imageSrc,
  imageAlt,
  imageCaption = 'Representative stock photo · Pexels',
}) {
  return (
    <section className="page-hero page-hero--with-image">
      <div className="container page-hero-layout">
        <div className="page-hero-copy">{children}</div>
        <figure className="page-hero-visual">
          <img
            src={imageSrc}
            alt={imageAlt}
            width="1440"
            height="960"
            fetchPriority="high"
          />
          <figcaption>{imageCaption}</figcaption>
        </figure>
      </div>
    </section>
  );
}
