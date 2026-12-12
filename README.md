# Faro · Evidencias con TanStack Query v5

Aplicación React + TypeScript con una API Node de práctica, una lista de evidencias ficticias y un historial separado. Funciona en local. Las operaciones de demostración se reinician al reiniciar la API.

## Instalación y arranque

Con Node 22 o posterior `npm ci`, `npm run dev` y abrir http://127.0.0.1:18776/. Para verificar `npm test` y `npm run build`. `npm run preview -- --host 127.0.0.1` permite revisar la compilación con la API de práctica. Una publicación del estático en otro host necesita su propio backend. La variable opcional `VITE_API_BASE_URL` cambia la base de la API y se toma de `.env.local`; el valor por defecto es `/api`.

## Lectura, caché y errores

- `main.tsx` crea un `QueryClient` compartido, monta `QueryClientProvider` y habilita las DevTools en desarrollo. Abrilas con su botón o agregá `?devtools` a la URL.
- `useEvidence` usa `['evidencias', colección, modo]`. Los resultados de la demo y el historial no se mezclan. En la práctica una respuesta se acepta como fresca para la caché durante 30 segundos, y las consultas inactivas se conservan hasta cinco minutos. Se desactivan reintentos automáticos para exponer fallos de manera determinista y hay un botón Reintentar.
- Respuesta demorada muestra carga; Ruta inexistente devuelve HTTP 404; Vista previa provisional muestra una fila neutra con `placeholderData`; Sin registros devuelve un array vacío válido. El resultado anterior se conserva al actualizarse la misma clave y se señala que es una copia. El tiempo de respuesta de la caché y la vigencia del documento son datos diferentes.

## Mutación y reversión

Al marcar una fila en la demo, `onMutate` cancela la lectura exacta, guarda la copia anterior y cambia el estado en pantalla. Se impiden cambios simultáneos desde este visor mientras espera respuesta. Con Simular rechazo, la API devuelve HTTP 409 y `onError` restaura la copia. Al completar, `onSuccess` invalida la clave visible de la demo y `onSettled` marca sus otras variantes como obsoletas sin refrescarlas si la escritura se confirmó. El historial sigue en solo lectura y su caché no se invalida. Las DevTools permiten ver la mutación exitosa y la lista en fetching.

## Estructura

`src/main.tsx` configura el cliente; `src/evidencias.ts` concentra las consultas y mutaciones; `src/App.tsx` presenta estados y acciones; `server/api.mjs` define la API de práctica; `tests/api.test.mjs` prueba las respuestas reales. Las pruebas locales usan un archivo temporal para verificar el historial de solo lectura.

[Documentación de TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview)
