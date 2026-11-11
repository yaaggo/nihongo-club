import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StudentDrawingsView } from '../StudentDrawingsView';
import { RolesView } from '../RolesView';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('atualização da galeria consulta novamente sem perder filtros', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ drawings: [], hasMore: false, people: [{ id: 'p', username: 'pessoa', display_name: 'Pessoa' }], characters: [] })));
  vi.stubGlobal('fetch', fetcher);
  const view = render(<StudentDrawingsView refreshVersion={0} />);
  await screen.findByText('Pessoa (@pessoa)');
  fireEvent.change(screen.getByLabelText('Pessoa'), { target: { value: 'p' } });
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  view.rerender(<StudentDrawingsView refreshVersion={1} />);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
  expect((screen.getByLabelText('Pessoa') as HTMLSelectElement).value).toBe('p');
});
it('remontar cargos para atualizar consulta as contas novamente', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ accounts: [] })));
  vi.stubGlobal('fetch', fetcher);
  const view = render(<RolesView key="0" />);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  view.rerender(<RolesView key="1" />);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
});
