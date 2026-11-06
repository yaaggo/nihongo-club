import type { CSSProperties } from 'react';
import './BrandName.css';

/**
 * Nome do app: "Nihongo" + "Climb". Ao passar o mouse sobre "Climb", as letras se transformam no kanji 登 (noboru: subir, escalar).
 * O nome acessível é sempre "NihongoClimb"; o kanji é só enfeite.
 */
export function BrandName({ className = '', climbColor = '#D9383A' }: { className?: string; /** Cor de "Climb" e do kanji. */ climbColor?: string }) {
  return <span className={`brand-name ${className}`} role="img" aria-label="NihongoClimb" style={{ '--climb': climbColor } as CSSProperties}>
    <span aria-hidden="true">Nihongo</span>
    <span className="brand-climb" aria-hidden="true"><span className="brand-climb-text">Climb</span><span className="brand-climb-kanji" lang="ja">登</span></span>
  </span>;
}
