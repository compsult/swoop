import { onRequest } from '../functions/_middleware';
import type { Env as MiddlewareEnv } from '../functions/_middleware';

export interface WorkerEnv extends MiddlewareEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return onRequest({
      request,
      env,
      next: () => env.ASSETS.fetch(request),
    });
  },
};
