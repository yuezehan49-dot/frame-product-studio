import { readSecret } from './secret.mjs';
import { startStudioServer } from '../server/studio.mjs';
const key = await readSecret();
// The key stays in the API closure; never forward it to Vite or the browser.
delete process.env.DIFY_API_KEY;
await startStudioServer(key);
process.argv = [process.argv[0],process.argv[1],'dev'];
await import('./run-framework.mjs');
