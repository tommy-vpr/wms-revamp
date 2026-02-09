import type { FastifyPluginAsync } from "fastify";
import { waveTestService } from "@wms/domain";

export const waveTestRoutes: FastifyPluginAsync = async (app) => {
  // POST /api/wave/test — trigger a test wave
  app.post<{ Body: { count?: number } }>("/test", async (req, reply) => {
    try {
      const count = req.body?.count ?? 3;
      const result = await waveTestService.startWave(count);
      return reply.send({ success: true, data: result });
    } catch (err: any) {
      return reply.status(400).send({ success: false, error: err.message });
    }
  });
};
