import { createApp } from './server/app';
import { ENV } from './server/config/env';

async function bootstrap() {
  const app = await createApp();

  app.listen(ENV.PORT, '0.0.0.0', () => {
    console.log(`OficioPro server listening on http://0.0.0.0:${ENV.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start OficioPro server:', err);
  process.exit(1);
});
