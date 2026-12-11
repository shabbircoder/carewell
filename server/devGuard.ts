import type { NextFunction, Request, Response } from 'express';

const PRIVATE = /\/\.(data|env|git)|adminsdk|service-?_?account|\/(server|scripts|tests|api)\/|\/server\.ts/;

/** Stops the development server from handing out data, keys or server code. */
export function blockPrivateFiles(req: Request, res: Response, next: NextFunction) {
  let url: string;
  try {
    url = decodeURIComponent(req.url).replace(/\\/g, '/').toLowerCase();
  } catch {
    return void res.status(400).end();
  }
  if (PRIVATE.test(url)) return void res.status(404).end();
  next();
}
