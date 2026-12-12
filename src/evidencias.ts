import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type Collection = 'demo' | 'historial';
export type Mode = 'normal' | 'lento' | 'ruta-invalida' | 'vista-previa' | 'vacio';
export type Evidence = {
  id: string;
  title: string;
  category: string;
  integrity: string;
  freshness: string;
  reviewed: boolean;
};
type Snapshot = { items: Evidence[]; revision: number; requests: number };
type Patch = { id: string; reviewed: boolean; fail: boolean; mode: Mode };
const base = import.meta.env.VITE_API_BASE_URL ?? '/api';
export const readKey = (collection: Collection, mode: Mode) => ['evidencias', collection, mode] as const;

const preview: Snapshot = {
  items: [{ id: 'Vista previa', title: 'El servidor todavía está respondiendo',
    category: 'Muestra de diseño', integrity: 'Sin verificar', freshness: 'Sin fecha', reviewed: false }],
  revision: 0,
  requests: 0,
};

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(base + path, init);
  if (!response.ok) throw new Error('La API respondió HTTP ' + response.status + '.');
  return response.json() as Promise<T>;
}

export function useEvidence(collection: Collection, mode: Mode) {
  return useQuery({
    queryKey: readKey(collection, mode),
    queryFn: ({ signal }) => json<Snapshot>(
      (mode === 'ruta-invalida' ? '/no-existe' : '/evidencias') +
      '?' + new URLSearchParams({ coleccion: collection, modo: mode }),
      { signal },
    ),
    placeholderData: collection === 'demo' && mode === 'vista-previa' ? preview : undefined,
    staleTime: 30_000,
  });
}

export function useReview() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ['revisar-evidencia', 'demo'],
    mutationFn: ({ id, reviewed, fail }: Patch) =>
      json<{ item: Evidence; revision: number }>('/evidencias/demo/' + encodeURIComponent(id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewed, fail }),
      }),
    onMutate: async ({ id, reviewed, mode }) => {
      const key = readKey('demo', mode);
      await client.cancelQueries({ queryKey: key, exact: true });
      const previous = client.getQueryData<Snapshot>(key);
      client.setQueryData<Snapshot>(key, current => current && {
        ...current,
        items: current.items.map(item => item.id === id ? { ...item, reviewed } : item),
      });
      return { key, previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) client.setQueryData(context.key, context.previous);
    },
    onSuccess: (_response, _patch, context) => {
      if (!context) return;
      void client.invalidateQueries({ queryKey: context.key, exact: true });
    },
    onSettled: (_response, error, _patch, context) => {
      if (error || !context) return;
      // Otras vistas de la demo se marcarán obsoletas; el historial queda aislado.
      void client.invalidateQueries({
        queryKey: ['evidencias', 'demo'],
        predicate: query => query.queryKey[2] !== context.key[2],
        refetchType: 'none',
      });
    },
  });
}
