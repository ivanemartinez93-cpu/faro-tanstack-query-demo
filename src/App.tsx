import { useState } from 'react';
import { useEvidence, useReview } from './evidencias';
import type { Collection, Mode } from './evidencias';

export function App() {
  const [collection, setCollection] = useState<Collection>('demo');
  const [mode, setMode] = useState<Mode>('normal');
  const [failWrite, setFailWrite] = useState(false);
  const query = useEvidence(collection, mode);
  const review = useReview();
  const snapshot = query.data;
  const preview = query.isPlaceholderData;
  const busy = review.isPending || query.isFetching;
  const confirmed = snapshot && !preview;

  return (
    <main>
      <header className="masthead">
        <div className="identity"><span aria-hidden="true" className="mark">F</span> Faro</div>
        <div className="system"><span /> {collection === 'demo' ? 'Laboratorio local' : 'Historial de solo lectura'}</div>
      </header>
      <section className="overview">
        <div>
          <h1>Evidencias</h1>
          <p>Consultá el estado de los registros y comprobá cuándo se sincronizaron.</p>
        </div>
        <button className="primary" disabled={busy} onClick={() => void query.refetch()}>Actualizar lista</button>
      </section>

      <div className="metrics">
        <div><span>Registros</span><strong>{confirmed ? snapshot.items.length : '—'}</strong></div>
        <div><span>Revisión confirmada</span><strong>{confirmed && !review.isPending ? snapshot.items.filter(x => x.reviewed).length : '—'}</strong></div>
        <div><span>Revisión del servidor</span><strong>{confirmed ? 'v'+snapshot.revision : '—'}</strong></div>
      </div>
      <section className="panel" aria-labelledby="panel-title">
        <div className="panel-title">
          <h2 id="panel-title">Registros de evidencia</h2>
          <span className="live">{query.isFetching ? 'Consultando' : confirmed && !query.isError ? 'Respuesta recibida' : 'Sin confirmación'}</span>
        </div>
        <div className="controls">
          <label>Colección
            <select disabled={review.isPending} value={collection} onChange={e => {
              setCollection(e.currentTarget.value as Collection); setMode('normal'); review.reset();
            }}>
              <option value="demo">Demostración</option>
              <option value="historial">Historial de pruebas</option>
            </select>
          </label>
          <label>Escenario de lectura
            <select disabled={review.isPending} value={mode} onChange={e => {
              setMode(e.currentTarget.value as Mode); review.reset();
            }}>
              <option value="normal">Respuesta normal</option>
              <option value="lento">Respuesta demorada</option>
              <option value="ruta-invalida">Ruta inexistente</option>
              <option value="vista-previa">Vista previa provisional</option>
              <option value="vacio">Sin registros</option>
            </select>
          </label>
          {collection === 'demo' && <label className="fail-check"><input
            type="checkbox" checked={failWrite} disabled={review.isPending}
            onChange={e=>setFailWrite(e.currentTarget.checked)} /> Simular rechazo de escritura</label>}
        </div>
        <div className="notices" aria-live="polite">
          {query.isPending && <p className="note">Cargando evidencias…</p>}
          {preview && <p className="note">Vista previa provisional. Aún no hay datos confirmados.</p>}
          {confirmed && query.isFetching && <p className="note">Actualizando en segundo plano. Se muestra la última copia recibida.</p>}
          {query.isError && <div className="note error" role="alert">
            {confirmed ? 'Falló la actualización. Se conserva la última copia recibida.' : 'No se pudieron cargar las evidencias.'} {query.error.message}
            <button onClick={() => void query.refetch()} disabled={query.isFetching}>Reintentar</button>
          </div>}
          {review.isPending && <p className="note">Cambio pendiente de confirmación.</p>}
          {review.isError && <p className="note error" role="alert">Cambio rechazado. Se restauró el estado anterior.</p>}
          {review.isSuccess && <p className="note good">Cambio confirmado por la API.</p>}
          {confirmed && snapshot.items.length === 0 && <p className="note">La consulta terminó sin registros.</p>}
        </div>
        {snapshot && snapshot.items.length > 0 && <div className="table-scroll"><table>
          <thead><tr><th>Evidencia</th><th>Integridad</th><th>Vigencia</th><th>Revisión</th></tr></thead>
          <tbody>{snapshot.items.map(item => <tr key={item.id}>
            <td><strong>{item.title}</strong><small>{item.id} · {item.category}</small></td>
            <td><span className="badge">{item.integrity}</span></td>
            <td className="muted">{item.freshness}</td>
            <td>{collection === 'demo' && !preview ? <button
              className="review" aria-pressed={item.reviewed} data-testid={'review-'+item.id}
              disabled={busy || query.isError}
              onClick={() => review.mutate({ id: item.id, reviewed: !item.reviewed, fail: failWrite, mode })}>
              {item.reviewed ? 'Revisada' : 'Marcar revisada'}
            </button> : <span className="muted">Solo lectura</span>}</td>
          </tr>)}</tbody>
        </table></div>}
        <footer>Última respuesta local {confirmed ? new Date(query.dataUpdatedAt).toLocaleTimeString('es-AR') : '—'}</footer>
      </section>
    </main>
  );
}
