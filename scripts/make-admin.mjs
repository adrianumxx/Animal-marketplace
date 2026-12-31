// Makes an account that already exists an admin: npm run admin -- you@example.com [https://site]
import fs from "node:fs";
import jwt from "jsonwebtoken";

const DEFAULT_SITE = "https://animal.colvmn.eu";
const [email, site = DEFAULT_SITE] = process.argv.slice(2);
if (!email) throw new Error("Write the email address of the account");

const secret = fs.readFileSync(".env.local", "utf8").match(/^JWT_SECRET=(.+)$/m)?.[1].trim();
if (!secret) throw new Error("JWT_SECRET is missing from .env.local");

const token = jwt.sign({ email: email.toLowerCase() }, secret, { audience: "admin-claim", expiresIn: "2m" });
const res = await fetch(`${site}/api/admin/claim`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
const answer = await res.json();
process.stdout.write(res.ok ? "Done. Sign out and in again.\n" : `Not done: ${answer.error}\n`);
process.exitCode = res.ok ? 0 : 1;
