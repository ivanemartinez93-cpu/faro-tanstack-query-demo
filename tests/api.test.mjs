import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../server/api.mjs';

async function start(snapshotFile) {
  const api = createApi({ snapshotFile });
  const server = createServer((req, res) => api(req, res, () => res.end()));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const home = 'http://127.0.0.1:' + server.address().port;
  return { fetch: (url, init) => fetch(home + '/api' + url, init), close: () => server.close() };
}

const read = (client, collection, mode = 'normal') =>
  client.fetch('/evidencias?coleccion='+collection+'&modo='+mode).then(res => res.json());
const patch = (client, fail, reviewed = true) =>
  client.fetch('/evidencias/demo/EV-021', {
    method: 'PATCH', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ reviewed, fail }),
  });

test('error 404 y respuesta vacía 200 son estados independientes', async t => {
  const client = await start();
  t.after(client.close);
  const noRoute = await client.fetch('/no-existe');
  assert.equal(noRoute.status, 404);
  assert.deepEqual((await read(client, 'demo', 'vacio')).items, []);
});

test('la API confirma una mutación y el rechazo deja intacto el servidor', async t => {
  const client = await start();
  t.after(client.close);
  const first = await read(client, 'demo');
  assert.equal(first.items[0].reviewed, false);
  assert.equal((await patch(client, true)).status, 409);
  const afterError = await read(client, 'demo');
  assert.equal(afterError.items[0].reviewed, false);
  assert.equal(afterError.revision, first.revision);
  assert.equal((await patch(client, false)).status, 200);
  const afterWrite = await read(client, 'demo');
  assert.equal(afterWrite.items[0].reviewed, true);
  assert.equal(afterWrite.revision, first.revision + 1);
});

test('el historial lee el archivo autorizado y la API rechaza modificarlo', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'faro-query-'));
  const filename = join(temp, 'fictional.json');
  const raw = JSON.stringify({ casos: [{ archivo:'prueba.json', estado_integridad:'COINCIDE', vigencia:'FECHA_SIN_VERIFICAR' }] });
  await writeFile(filename, raw);
  const client = await start(filename);
  t.after(async () => { client.close(); await unlink(filename); await rmdir(temp); });
  const historic = await read(client, 'historial');
  assert.equal(historic.items[0].freshness, 'Fecha sin verificar');
  const response = await client.fetch('/evidencias/historial/HIST-001', { method:'PATCH' });
  assert.equal(response.status, 404);
  assert.deepEqual((await read(client, 'historial')).items, historic.items);
});
