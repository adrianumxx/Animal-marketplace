/** Read at run time. A NEXT_PUBLIC_ name would be fixed at build time, with the builder's own localhost. */
export const appUrl = () => process.env.APP_URL || "http://localhost:3000";
