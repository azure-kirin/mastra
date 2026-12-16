import { startDemoIfRequested } from './demo/boot';
import { renderStartupError } from './startup-error';

try {
  // Demo mode (`?demo=<scenario>`, see src/demo/README.md) must answer the API before Studio makes its first request.
  const overlay = await startDemoIfRequested();
  const { startStudio } = await import('./main');
  startStudio({ overlay });
} catch (error) {
  console.error('Mastra Studio failed to start', error);
  renderStartupError(error);
}
