import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Pool } from "pg";
import { z } from "zod";
import type { Config } from "../config.js";
import { exigirSesion } from "../auth/session-token.js";
import { puedeVerSeccion, seccionesDeSesion } from "../auth/scopes.js";
import { errores } from "../errors.js";
import { ID_RE, parsear } from "../validacion.js";
import { activitySchema, patchSchema } from "./schema.js";
import { copyActivity, createActivity, deleteActivity, getActivity, listActivities, updateActivity } from "./repository.js";

export function registerActividadesRoutes(app: FastifyInstance, { config, pool }: { config: Config; pool: Pool }): void {
  async function teacher(request: FastifyRequest) {
    const user = await exigirSesion(request, pool, config);
    if (user.rol !== "docente") throw errores.noAutorizado();
    return { user, sections: await seccionesDeSesion(pool, user.id, user.rol) };
  }
  function id(value: string): string {
    if (!ID_RE.test(value)) throw errores.noEncontrado();
    return value;
  }
  app.get<{ Querystring: { seccionId?: string } }>("/actividades", async (request) => {
    const user = await exigirSesion(request, pool, config);
    let sections = await seccionesDeSesion(pool, user.id, user.rol);
    const selected = request.query.seccionId;
    if (selected !== undefined) {
      if (!ID_RE.test(selected)) throw errores.seccionInvalida();
      if (!(await puedeVerSeccion(pool, user.id, user.rol, selected))) throw errores.noAutorizado();
      sections = [selected];
    }
    return listActivities(pool, sections, user.rol === "alumno");
  });
  app.get<{ Params: { id: string } }>("/actividades/:id", async (request) => {
    const user = await exigirSesion(request, pool, config);
    const activity = await getActivity(pool, id(request.params.id));
    if (!activity || (user.rol === "alumno" && activity.estado === "borrador") ||
      !(await puedeVerSeccion(pool, user.id, user.rol, activity.seccionId))) throw errores.noEncontrado();
    return activity;
  });
  app.post("/actividades", async (request, reply) => {
    const { user } = await teacher(request);
    const activity = await createActivity(pool, user.id, parsear(activitySchema, request.body));
    return reply.code(201).send(activity);
  });
  app.put<{ Params: { id: string } }>("/actividades/:id", async (request) => {
    const { user, sections } = await teacher(request);
    return updateActivity(pool, id(request.params.id), user.id, sections, parsear(patchSchema, request.body));
  });
  app.post<{ Params: { id: string } }>("/actividades/:id/duplicar", async (request, reply) => {
    const { user, sections } = await teacher(request);
    const data = parsear(z.object({ seccionDestinoId: z.string().regex(ID_RE) }), request.body);
    const activity = await copyActivity(pool, id(request.params.id), user.id, sections, data.seccionDestinoId);
    return reply.code(201).send(activity);
  });
  app.delete<{ Params: { id: string } }>("/actividades/:id", async (request, reply) => {
    const { sections } = await teacher(request);
    await deleteActivity(pool, id(request.params.id), sections);
    return reply.code(204).send();
  });
}
