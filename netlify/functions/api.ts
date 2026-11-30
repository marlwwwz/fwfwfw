import serverless from 'serverless-http';
import { createApiRuntime } from '../../server/createApiApp';

let cachedHandler: ReturnType<typeof serverless> | null = null;

export const handler = async (event: unknown, context: unknown) => {
  if (!cachedHandler) {
    const runtime = await createApiRuntime();
    cachedHandler = serverless(runtime.app);
  }
  return cachedHandler(event as Parameters<ReturnType<typeof serverless>>[0], context as Parameters<ReturnType<typeof serverless>>[1]);
};
