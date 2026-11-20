# Probar secciones y actividades reales

El docente trabaja con una sección activa. El selector del menú lateral cambia el contexto de todo su panel; no existe una opción «Todas».

## Preparación

Mantén PostgreSQL abierto. Desde la raíz del proyecto, inicia una sola instancia de cada servicio en terminales separadas:

```bash
pnpm dev:api
pnpm --filter web dev --host localhost --port 5173 --strictPort
```

La API local usa el puerto 3000 en la configuración actual y `apps/web/.env` debe apuntar a `VITE_BACKEND_URL=http://localhost:3000`. Si tu API ya está funcionando, no ejecutes una segunda instancia. Abre `http://localhost:5173`.

No ejecutes `db/rebuild.sh`: elimina los datos existentes. Esta feature no requiere migraciones ni recrear la base.

## Cuentas de demostración

Contraseña: `utp1234`.

| Cuenta | Rol | Secciones |
|---|---|---|
| docente@utp.edu | Docente | A1, B2 |
| lucia.ramos@utp.edu | Docente | C3 |
| alumno@utp.edu | Alumno | A1 |
| camila.rojas@utp.edu | Alumno | B2 |
| luis.paredes@utp.edu | Alumno | C3 |

Los códigos de sección pueden cambiar si los editaste previamente.

## Recorrido manual

1. Ingresa como `docente@utp.edu`. El selector debe ofrecer solo sus secciones A1/B2. Cambia entre ellas y revisa que alumnos, material, actividades y resumen correspondan a la sección activa.
2. En **Secciones**, consulta el listado real de alumnos. Cambia el horario de la sección, guarda y recarga: debe conservarse. Edita un material y comprueba que el alumno de esa sección ve el cambio; las otras secciones conservan su contenido.
3. En **Actividades**, crea un borrador con una ventana válida, duración y rúbrica cuya suma no supere 20. La actividad se asigna automáticamente a la sección activa. Recarga: debe mantenerse. Cambia de sección: no debe aparecer allí.
4. Ingresa como alumno de la sección: no debe ver el borrador. Como docente, publica la actividad. El alumno debe verla ahora; un alumno de otra sección no debe verla. Utiliza **Práctica** para tipo práctica o **Evaluación** para tarea/examen.
5. Como docente, edita título, instrucciones, fechas y criterios. Comprueba la persistencia al recargar. Duplica hacia tu otra sección: la copia debe aparecer allí como borrador, sin cambiar el original.
6. Cierra una actividad y comprueba que conserva ese estado tras recargar. Puedes eliminar una actividad de prueba sin entregas; la API rechaza eliminar o mover de sección una actividad con entregas existentes. No uses actividades que quieras conservar para esta comprobación.
7. Ingresa como `lucia.ramos@utp.edu`: su selector solo debe ofrecer C3. Ninguno de los docentes debe poder administrar grupos del otro.
8. Cambia de sección mientras tienes abierto el formulario de actividad: se limpia el formulario para evitar guardar en un grupo distinto. La selección se mantiene al navegar entre pantallas docentes; al cerrar la sesión o recargar puede volver a la primera sección disponible.

## Qué está conectado y qué no

**Real en PostgreSQL:** autenticación, matrícula al registrarse, listado de secciones propias y alumnos activos, edición de código/horario, materiales, actividades, estados, rúbricas y duplicación. El runner PSeInt también usa la API.

**Fuera de este avance:** tutor RAG/IA y persistencia backend de entregas, incidencias, calificaciones y notas. Las pantallas docentes lo indican expresamente en modo HTTP; no deben presentar entregas locales como datos reales. El registro/entrega desde el alumno todavía tiene comportamiento local y no completa el circuito de revisión del backend. No interpretes una entrega local como una entrega guardada en PostgreSQL.

## Comprobación automatizada realizada

Se utilizaron una base aislada, pruebas de API mediante Fastify y pruebas de adaptadores/selección, además de las compilaciones de API y web. No se automatizó ningún navegador ni se alteró la base de desarrollo. El recorrido visual anterior queda para tu comprobación manual.
