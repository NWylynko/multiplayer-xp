import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";

const status = JSON.parse(
  execFileSync("pnpm", ["exec", "supabase", "status", "--output", "json"], {
    encoding: "utf8",
  }),
) as { API_URL: string; PUBLISHABLE_KEY: string };
if (!status.API_URL || !status.PUBLISHABLE_KEY)
  throw new Error(
    "Local Supabase must be running before configuring the browser app",
  );
await writeFile(
  ".env.development",
  `SUPABASE_URL=${status.API_URL}\nSUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}\n`,
);
console.log(
  "Configured ignored .env.development with the local Supabase URL and publishable key.",
);
