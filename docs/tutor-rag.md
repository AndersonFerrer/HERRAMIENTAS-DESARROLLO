# Tutor RAG real — guía de prueba manual

Feature: `odd/tasks/tutor-rag.md`. El tutor deja de ser plantilla y responde con material
real del curso, enviado a OpenAI. Sin navegador automatizado: estos pasos son tuyos.

## Configurar la clave (solo backend)

`apps/api` lee cuatro variables; sólo `OPENAI_API_KEY` y `OPENAI_MODEL` son obligatorias
para que el tutor responda.

```bash
export OPENAI_API_KEY="sk-..."        # tu clave real, nunca la commitees
export OPENAI_MODEL="gpt-6-luna"      # el identificador que devuelve tu panel de OpenAI
# opcionales
export OPENAI_BASE_URL="https://api.openai.com/v1"
export OPENAI_TIMEOUT_MS="20000"
```

La clave vive únicamente en el proceso de la API. El navegador nunca la recibe, no se
registra en logs y no aparece en los mensajes de error: si el proveedor la repite, se
reemplaza por `[redactada]`.

**Sin clave**, `POST /tutor/ask` responde 503 con un mensaje accionable y el resto de la
app (login, contenido, actividades, entregas) sigue funcionando igual.

> El identificador `gpt-6-luna` no se puede verificar desde el código. Si OpenAI lo
> rechaza, la API devuelve 503 con el mensaje del proveedor: cambia `OPENAI_MODEL` y
> reinicia, sin tocar el código.

## Probar el flujo

1. Aplica la migración nueva: `pnpm --filter api db:migrate`. Crea el índice de búsqueda;
   no toca datos ni columnas.
2. Levanta PostgreSQL, la API en `http://localhost:3000` y la web en
   `http://localhost:5173` con `VITE_BACKEND_URL=http://localhost:3000`.
3. Entra como `alumno@utp.edu` (contraseña demo habitual) y abre una clase de
   **Estudio**.
4. Pregunta algo que el material de esa sección sí trate, por ejemplo
   `¿cómo valido la entrada antes del Si?`.
5. Debe responder en español, con tono cercano y formato Markdown (negritas, listas y
   bloques de pseudocódigo se ven formateados, no como `**`). Debajo aparece **Fuentes**
   con chips `S{n}-C{m}`, semana y título del material, y cada fuente es un enlace que
   abre esa clase en el lector de estudio. Si la consulta no encuentra coincidencias
   léxicas, la respuesta se apoya en los primeros materiales de la sección.
6. Repite desde **Práctica**: el panel se titula "Pide una pista al tutor".
7. Comprueba la persistencia en la base:

```sql
select id, modo, left(pregunta, 40), left(respuesta, 40), seccion_id, creada_en
  from consultas_tutor order by id desc limit 5;
select consulta_id, semana_numero, clase_id, seccion_id, etiqueta
  from citas_tutor order by consulta_id desc limit 10;
```

## Verificaciones de regla

- **Sección ajena**: pidiendo `seccionId` de otra sección, la API responde 403 y no llama
  al proveedor.
- **Docente**: el esquema sólo guarda consultas de alumnos, así que un docente recibe 403
  con un mensaje explicativo (no es un fallo: lo impone `consultas_tutor`).
- **Evaluación**: `modo: "evaluacion"` responde 400 y no llega al proveedor. El panel del
  tutor no existe en la sala de examen.
- **Clave ausente o inválida**: 503 con mensaje claro; la app sigue usable.
- **Sin inventar fuentes**: las citas son los materiales enviados como contexto (máximo 3),
  nunca lo que el modelo escriba en su texto.

## Búsqueda híbrida (pgvector)

El tutor combina dos recuperaciones sobre el material de la sección: la léxica de
siempre (índice GIN, buena para términos exactos como `Definir`, `Como Real` o `<-`)
y la vectorial con pgvector (buena para sinónimos y paráfrasis). La fusión es
**léxico primero**: se envían los aciertos léxicos y el vector completa hasta 3, para
que un término exacto del curso nunca ceda su lugar a un vecino semántico.

- La migración `0003` agrega la extensión `vector`, la columna `embedding` y su índice
  HNSW. Es aditiva: no toca columnas ni datos existentes.
- Los vectores se calculan con `OPENAI_EMBEDDING_MODEL` (default
  `text-embedding-3-small`, 1536 dimensiones) usando la misma `OPENAI_API_KEY`.
- Backfill inicial y reparación manual: `pnpm --filter api embeddings:backfill`.
  Recorre los materiales sin vector o embebidos con otro modelo e imprime cuántos procesó.
- **Auto-curación**: al abrir el tutor, la API re-embebe hasta 10 materiales pendientes de
  la sección. Si un docente edita un material, su vector se invalida en el mismo guardado
  (nunca se llama al proveedor desde esa ruta) y se recalcula en la siguiente consulta.
- **Degradación**: sin clave, sin modelo o si el proveedor falla, el tutor responde con la
  búsqueda léxica. Nunca devuelve 500 por culpa de los embeddings.
- Cambiar de modelo de embeddings obliga a re-embebr todo: el vector de otro modelo se
  ignora. Si el modelo nuevo no tiene 1536 dimensiones, hace falta una migración.

## Qué sabe del alumno

Cada consulta arma un expediente con los datos del alumno en sesión: actividades
**pendientes** (con vencimiento y marca de vencida), sus **entregas** con `notaFinal`
y estado de revisión, y el estado de cada **práctica**. Viaja como bloque
`SITUACIÓN DEL ALUMNO` dentro del prompt, con topes de 10 filas por lista y totales
reales en el resumen; el bloque rotula el recorte cuando lo hay.

- Sólo datos propios: el alumno sale del token, las secciones de sus matrículas activas,
  y ningún campo del cuerpo puede cambiarlos.
- Nunca se devuelve al cliente: la respuesta sigue siendo `{ respuesta, citas }`.
- Si el expediente falla, la consulta responde igual, sin el bloque.
- **Sin memoria**: cada pregunta es independiente; no se envían turnos anteriores.

## Verificación automatizada

```bash
pnpm test                     # API + web; acá incluye tutor.test.ts y tutor-proveedor.test.ts
pnpm -r build                 # tsc de api + tsc -b y Vite de web
```

`apps/api/test/tutor.test.ts` usa un proveedor falso inyectado: la suite nunca llama a
OpenAI. `apps/api/test/tutor-proveedor.test.ts` cubre el saneo de errores del proveedor y
que la clave no se filtre.
