import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createServer } from 'vite';
import { blockPrivateFiles } from '../server/devGuard.js';

// Uses the real vite.config.ts, once with the guard and once with Vite's own deny list.
for (const guarded of [true, false]) {
  test(`dev server hides data and keys (${guarded ? 'with guard' : 'vite deny list only'})`, async () => {
    const made: string[] = [];
    const secret = 'TOP-SECRET-VALUE';
    const files = ['.data/zz-test.json', 'zz-firebase-adminsdk-test.json', '.env.zztest'];
    const hadDataDir = fs.existsSync('.data');
    fs.mkdirSync('.data', { recursive: true });
    for (const f of files) {
      fs.writeFileSync(f, `{"k":"${secret}"}`);
      made.push(f);
    }
    const app = express();
    const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'spa', logLevel: 'silent' });
    if (guarded) app.use(blockPrivateFiles);
    app.use(vite.middlewares);
    const server = app.listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      for (const f of files) {
        for (const url of [`/${f}`, `/${f}?raw`, `/${f}?import&raw`, `/@fs${process.cwd()}/${f}`, `/${f.toUpperCase()}`]) {
          const body = await (await fetch(base + url)).text();
          assert.ok(!body.includes(secret), url);
        }
      }
      assert.equal((await fetch(`${base}/src/main.tsx`)).status, 200);
    } finally {
      server.close();
      await vite.close();
      for (const f of made) fs.rmSync(f, { force: true });
      if (!hadDataDir) fs.rmSync('.data', { recursive: true, force: true });
    }
  });
}
