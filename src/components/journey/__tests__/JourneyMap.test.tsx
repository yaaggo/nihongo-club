import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { JourneyMap, type JourneyNode } from '../JourneyMap';
import { FUJI_SUMMIT, JOURNEY_CANVAS_HEIGHT, JOURNEY_CANVAS_WIDTH } from '@/lib/journey/geometry';

afterEach(cleanup);
const nodes: JourneyNode[] = [
  { key: 'learn', number: 1, title: 'Aprender', description: '', state: 'completed', href: '/learn' },
  { key: 'questions', number: 2, title: 'Leitura', description: '', state: 'current', href: '/exercise/vowels' },
  { key: 'summit', number: 3, title: 'Desafio final', description: '', state: 'locked', href: '/exercise/final' },
];

describe('activity choices', () => {
  it('opens the two gate choices next to the pointer', () => {
    render(<JourneyMap nodes={nodes.map((node) => ({ ...node, state: 'completed' }))} bonus={{ href: '/challenge/timed', unlocked: true }}/>);
    fireEvent.click(screen.getAllByRole('button', { name: 'Abrir opções do cume (Portão Torii)' })[0], { clientX: 200, clientY: 160, detail: 1 });
    const menu = screen.getByRole('dialog');
    expect(menu.style.left).toBe('208px');
    expect(menu.style.top).toBe('170px');
    expect(within(menu).getByRole('link', { name: 'Exercício final' }).getAttribute('href')).toBe('/exercise/final');
    expect(within(menu).getByRole('link', { name: /Modo Tempo\s*60s/ }).getAttribute('href')).toBe('/challenge/timed');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar opções' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('keeps the final gate on the wallpaper summit even with old saved coordinates', () => {
    const movedNodes = nodes.map((node) => ({ ...node, coords: [200, 800] as [number, number] }));
    const { container } = render(<JourneyMap nodes={movedNodes}/>);
    const svg = container.querySelector('svg.journey-map-svg')!;
    const gate = svg.querySelector('image')!;
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid slice');
    expect(JOURNEY_CANVAS_WIDTH / JOURNEY_CANVAS_HEIGHT).toBe(2560 / 1440);
    expect(Number(gate.getAttribute('x')) + Number(gate.getAttribute('width')) / 2).toBe(FUJI_SUMMIT[0]);
    expect(Number(gate.getAttribute('y')) + Number(gate.getAttribute('height'))).toBe(FUJI_SUMMIT[1]);
  });
  it('links straight to the activity without opening a ranking menu', () => {
    render(<JourneyMap nodes={nodes}/>);
    const activity = screen.getAllByRole('link', { name: '2. Leitura' })[0];
    expect(activity.getAttribute('href')).toBe('/exercise/vowels');
    expect(activity.getAttribute('aria-haspopup')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('preserves the final and timed activity choices without ranking links', () => {
    render(<JourneyMap nodes={nodes} bonus={{ href: '/challenge/timed', unlocked: false }}/>);
    fireEvent.click(screen.getAllByRole('button', { name: 'Abrir opções do cume (Portão Torii)' })[0]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('link', { name: 'Fazer atividade' })).toBeNull();
    expect(within(dialog).queryByRole('link', { name: /Ranking/ })).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('jornada no celular em pé', () => {
  const nodes = [
    { key: 'learn', number: 1, title: 'Introdução', description: '', href: '/a', state: 'completed' as const, rp: 5 },
    { key: 'words_speedrun', number: 2, title: 'Velocidade', description: '', exerciseId: 'x', href: '/b', state: 'current' as const, rp: 20 },
    { key: 'summit', number: 3, title: 'Desafio final', description: '', exerciseId: 'y', href: '/c', state: 'locked' as const, rp: 35 },
  ];
  it('tem um caminho próprio sobre a arte vertical, sem RP escrito no mapa', () => {
    const { container } = render(<JourneyMap nodes={nodes} />);
    const mobile = container.querySelector('svg.journey-mobile')!;
    expect(mobile).not.toBeNull();
    expect(mobile.querySelector('image[href="/images/journey-mobile.webp"]')).not.toBeNull();
    expect(mobile.textContent).toContain('Velocidade');
    expect([...mobile.querySelectorAll('text')].some(t => t.textContent?.includes('RP'))).toBe(false);
  });
  it('a etapa de velocidade tem tooltip com o RP e ícone próprio (raio)', () => {
    const { container } = render(<JourneyMap nodes={nodes} />);
    expect(container.querySelector('svg.journey-map-svg title')?.textContent).toBeTruthy();
    expect([...container.querySelectorAll('svg.journey-map-svg title')].some(t => t.textContent === 'Velocidade · +20 RP')).toBe(true);
  });
});
