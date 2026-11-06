import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EloOverview } from '../EloOverview';
import * as content from '@/lib/content/data';
import type { EloState } from '@/lib/reviews/service';

vi.mock('@/components/ui/Navbar', () => ({ Navbar: () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);

const asOf = '2026-11-05T12:00:00Z';
const make = (module_id: string, hours: number) => ({ user_id: 'u', module_id, last_passed_at: asOf, due_at: new Date(Date.parse(asOf) + hours * 3600000).toISOString(), interval_hours: 24, successes: 0, full_required: false, held_rp: 0, final_rp: 35, completion_rp: 20, cycle: 1 });

describe('lista de revisões do Elo', () => {
  it('é uma região rolável com as revisões pendentes sempre no topo', () => {
    const modules = content.MODULES.filter(m => m.is_available).slice(0, 6);
    // Próximas primeiro na entrada, para provar que a tela reordena.
    const reviews = [make(modules[0].id, 6), make(modules[1].id, 30), make(modules[2].id, -3), make(modules[3].id, -50), make(modules[4].id, 2), make(modules[5].id, -1)];
    const state = { as_of: asOf, personal: null, players: 1, reviews, completed_module_ids: reviews.map(r => r.module_id), owned_records: 0, review_successes: 0 } as unknown as EloState;
    render(<EloOverview user={{ id: 'u', username: 'u', display_name: 'U', avatar_url: null } as never} state={state} content={content as never} />);
    const list = screen.getByRole('region', { name: 'Lista de revisões' });
    expect(list.getAttribute('tabindex')).toBe('0');
    const rows = [...list.querySelectorAll('.elo-review-row')];
    expect(rows).toHaveLength(6);
    expect(rows.map(row => row.hasAttribute('data-due'))).toEqual([true, true, true, false, false, false]);
    const order = rows.map(row => modules.findIndex(m => row.textContent?.includes(m.title)));
    expect(within(list).getAllByRole('link', { name: 'Revisar' })).toHaveLength(3);
    expect(order.slice(0, 3)).toEqual(expect.arrayContaining([3, 2, 5]));
    expect(screen.getByText('3 pendentes')).toBeDefined();
  });
});
