import type { ComponentType, ReactNode, SVGProps } from 'react';
import './PageHeading.css';

/**
 * Cabeçalho padrão das telas principais (Quadros, Duelo, Ranking): ícone vermelho à esquerda e, ao lado, o texto em
 * japonês, o título serifado em marfim e a descrição. A página que o usa define `--u` (unidade de escala) quando
 * quer que ele acompanhe o resto do layout; sem `--u`, usa 12 px.
 */
export function PageHeading({ icon: Icon, kicker, title, description, className = '', children }: {
  icon: ComponentType<SVGProps<SVGSVGElement> & { strokeWidth?: number | string }>;
  kicker: string; title: string; description: string; className?: string; children?: ReactNode;
}) {
  return <header className={`page-heading ${className}`}>
    <Icon className="page-heading-icon" strokeWidth={1.6} aria-hidden="true" />
    <div className="page-heading-text"><p lang="ja">{kicker}</p><h1>{title}</h1><p>{description}</p></div>
    {children}
  </header>;
}
