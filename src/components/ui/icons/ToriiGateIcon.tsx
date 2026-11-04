import type { SVGProps } from 'react';

export function ToriiGateIcon({ size = 18, className, ...props }: { size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Viga superior curvada tradicional (Kasagi) */}
      <path d="M2 4.5c3.5-.8 6.5-1 10-1s6.5.2 10 1" />
      {/* Viga horizontal intermediária (Nuki) */}
      <path d="M4 8.5h16" />
      {/* Suporte central (Gakuzuka) */}
      <path d="M12 4v4.5" />
      {/* Pilares verticais (Hashira) */}
      <path d="M6.5 4.5v15.5" />
      <path d="M17.5 4.5v15.5" />
    </svg>
  );
}
