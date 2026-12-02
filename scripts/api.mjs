import { readSecret } from './secret.mjs';
import { startStudioServer } from '../server/studio.mjs';
await startStudioServer(await readSecret());
