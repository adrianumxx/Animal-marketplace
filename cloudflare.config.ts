import { bindings, defineConfig, defineWorker, exports } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

// Temporary address, until PawTrust has a domain of its own.
const HOSTNAME = "animal.colvmn.eu";
const SITE_URL = `https://${HOSTNAME}`;
const LOCAL_URL = "http://localhost:3000";

export default defineConfig(({ mode }) => ({
  worker: defineWorker({
    name: "pawtrust",
    entrypoint,
    compatibilityDate: "2026-12-31",
    domains: [HOSTNAME],
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    exports: {
      SiteServer: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      ASSETS: bindings.assets(),
      APP_URL: bindings.text(mode === "development" ? LOCAL_URL : SITE_URL),
      // The value is uploaded with `npm run deploy:first` or `npx cf workers secrets update`, never written here.
      JWT_SECRET: bindings.secret(),
    },
  }),
}));
