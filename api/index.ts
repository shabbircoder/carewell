// Vercel entry point: every /api/* request is handled here (see vercel.json).
import { createApp } from '../server/app.js';
import { appOptionsFromEnv } from '../server/config.js';

export default createApp(appOptionsFromEnv(true));
