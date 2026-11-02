import Image from 'next/image';

interface StageEmblemProps {
  /** Glifo exibido no emblema quando a etapa não tem arte própria. */
  glyph?: string;
  /** Arte da etapa (ex.: emblema da lua e torii). */
  imageSrc?: string;
  alt: string;
  size?: number;
}

/** Círculo de etapa, sem moldura escura; idêntico para todas as etapas. */
export function StageEmblem({ glyph, imageSrc, alt, size = 114 }: StageEmblemProps) {
  return (
    <div className="relative shrink-0 flex items-center justify-center overflow-visible" style={{ width: size, height: size }}>
      <div className="relative z-10 w-full h-full rounded-full animate-fade ">
        {imageSrc ? (
          <Image src={imageSrc} alt={alt} width={size} height={size} className="w-full h-full object-contain select-none" style={{ filter: 'drop-shadow(0 0 22px rgba(200,40,45,.3))' }} priority />
        ) : (
          <div
            role="img"
            aria-label={alt}
            className="w-full h-full rounded-full flex items-center justify-center bg-[radial-gradient(circle_at_35%_30%,#4a2226,#1a1517_70%)] border border-[#e5484d]/40 font-serif-jp text-white"
            style={{ fontSize: size * 0.42 }}
          >
            {glyph}
          </div>
        )}
      </div>
    </div>
  );
}
