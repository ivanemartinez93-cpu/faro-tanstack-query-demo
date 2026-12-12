import { readFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

const demo = [
  { id: 'EV-021', title: 'Enlace al informe de validación', category: 'Trazabilidad', integrity: 'Coincide', freshness: 'Fecha sin verificar', reviewed: false },
  { id: 'EV-018', title: 'Registro de restauración', category: 'Continuidad', integrity: 'Coincide', freshness: 'Histórica', reviewed: true },
  { id: 'EV-014', title: 'Control de dependencias', category: 'Calidad', integrity: 'Sin huella de referencia', freshness: 'Fecha sin verificar', reviewed: false },
];
const archived = demo.slice(1, 2).map(({ id, title, ...item }) => ({
  ...item, id: 'HIST-018', title: 'Copia de ejemplo: '+title,
}));

function send(response, code, payload) {
  if (response.destroyed) return;
  response.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(payload));
}

async function readReview(request) {
  let body = '';
  for await (const part of request) {
    body += part;
    if (body.length > 1024) return null;
  }
  try {
    const payload = JSON.parse(body);
    return typeof payload?.reviewed === 'boolean' ? payload : null;
  } catch {
    return null;
  }
}

export function createApi({ snapshotFile } = {}) {
  const rows = structuredClone(demo);
  const counts = { demo: 0, historial: 0 };
  let revision = 1;

  async function getArchive() {
    if (!snapshotFile) return archived;
    const raw = JSON.parse(await readFile(snapshotFile, 'utf8').then(t => t.replace(/^\uFEFF/, '')));
    return raw.casos.map((item, i) => ({
      id: 'HIST-'+String(i+1).padStart(3, '0'),
      title: item.archivo, category: 'Archivo local',
      integrity: item.estado_integridad === 'COINCIDE' ? 'Coincide' : 'Integridad sin verificar',
      freshness: item.vigencia === 'FECHA_SIN_VERIFICAR' ? 'Fecha sin verificar' : item.vigencia,
      reviewed: false,
    }));
  }

  return async (request, response, next) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (!url.pathname.startsWith('/api/')) return next();
    try {
      if (request.method === 'GET' && url.pathname === '/api/evidencias') {
        const collection = url.searchParams.get('coleccion');
        const mode = url.searchParams.get('modo') || 'normal';
        if (!(collection === 'demo' || collection === 'historial') ||
            !['normal', 'lento', 'vista-previa', 'vacio'].includes(mode)) {
          return send(response, 400, { error: 'Parámetros de consulta inválidos.' });
        }
        counts[collection]++;
        await wait(mode === 'lento' ? 8500 : mode === 'vista-previa' ? 4100 : 2500);
        const items = mode === 'vacio' ? [] : collection === 'demo' ? rows : await getArchive();
        return send(response, 200, { items, revision: collection === 'demo' ? revision : 1, requests: counts[collection] });
      }

      const match = url.pathname.match(/^\/api\/evidencias\/demo\/(EV-\d+)$/);
      if (request.method === 'PATCH' && match) {
        const row = rows.find(item => item.id === match[1]);
        if (!row) return send(response, 404, { error: 'Registro inexistente.' });
        const edit = await readReview(request);
        if (!edit) return send(response, 400, { error: 'El estado tiene que ser booleano.' });
        await wait(1500);
        if (edit.fail === true) return send(response, 409, { error: 'La API de práctica rechazó el cambio.' });
        row.reviewed = edit.reviewed;
        revision++;
        return send(response, 200, { item: row, revision });
      }
      return send(response, 404, { error: 'La ruta de la API no existe.' });
    } catch {
      return send(response, 503, { error: 'No fue posible consultar el archivo de origen.' });
    }
  };
}
