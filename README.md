# PawTrust

Pet marketplace for Belgium, the Netherlands and Luxembourg.

Next.js App Router code, built with [vinext](https://github.com/cloudflare/vinext) and hosted on Cloudflare Workers. Data, photos and documents are in the SQLite database of the same Cloudflare object that runs the site: no other service is needed.

## Run it locally

1. `npm install`
2. Create `.env.local` from `.env.example` and fill in `JWT_SECRET` (16 characters or more).
3. `npm run dev`, then open `http://localhost:3000/en`.

The Worker only receives the variables declared in `cloudflare.config.ts`, or added to it as secrets.

## Check it

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Deploy

1. `npx cf auth login`
2. First time: `npm run deploy:first`. It uploads only the secret declared in `cloudflare.config.ts`, read from `.env.local`.
3. After that: `npm run deploy`.

Add an optional key (`RESEND_API_KEY`, `MAIL_FROM`) with `npx cf workers secrets update <NAME>`.

Species and breeds come from `src/lib/catalogue.ts` and are added when the site starts.

To become an admin, sign up on the site, then run `npm run admin -- you@example.com`. It signs the request with `JWT_SECRET` from `.env.local`, which must be the one the site uses.

## How it is hosted

`worker/index.ts` sends every request to one Durable Object, `SiteServer`, that runs the site next to its own database. The object can hold up to 10 GB and Cloudflare can restore it to any moment of the last 30 days. One object serves the whole site, so if traffic grows a lot, move the photos to R2 first and then split the requests over several objects.

`src/lib/db` stores documents as JSON in SQLite. It supports only the searches and changes that the site uses; anything else fails with a clear error.
