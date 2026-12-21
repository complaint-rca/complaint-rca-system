import { createApplication } from './application';
import { AppConfig } from './config/app.config';

async function bootstrap() {
  const app = await createApplication();
  const { port, host } = app.get(AppConfig);
  await app.listen(port, host);
}
void bootstrap().catch((error: Error & { code?: string }) => {
  console.error(
    'Startup failed',
    error.name,
    error.code ?? 'Check configuration',
  );
  process.exit(1);
});
