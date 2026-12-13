import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
if (process.env.CI || process.env.RENDER || process.env.VERCEL || process.env.NODE_ENV === "production") {
  console.error("Comando restrito ao terminal local.");
  process.exit(1);
}
const mobileOrigin = process.env.HOMOLOGACAO_SITE_URL;
if (mobileOrigin && !/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(mobileOrigin)) {
  console.error("HOMOLOGACAO_SITE_URL deve ser a origem HTTPS do túnel trycloudflare.com, sem barra final.");
  process.exit(1);
}
const require = createRequire(import.meta.url);
const allowed = new Set(["path","pathext","systemroot","windir","comspec","home","userprofile","appdata","localappdata","temp","tmp","tmpdir","lang","lc_all","term","systemdrive","homedrive","homepath"]);
const os = Object.fromEntries(Object.entries(process.env).filter(([key]) => allowed.has(key.toLowerCase())));
const child = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", "3000"], {
  cwd: resolve("."),
  stdio: "inherit",
  env: {
    ...os,
    NODE_ENV: "development",
    NEXT_PUBLIC_SITE_URL: mobileOrigin || "http://localhost:3000",
    NEXT_PUBLIC_API_URL: "http://127.0.0.1:3333/api/v1",
    NEXT_PUBLIC_API_SAME_ORIGIN: "true",
    NEXT_TELEMETRY_DISABLED: "1",
  },
});
child.on("error", () => { console.error("Nao foi possivel iniciar o frontend local."); process.exitCode = 1; });
child.on("exit", code => { process.exitCode = code ?? 0; });
for (const signal of ["SIGINT","SIGTERM"]) process.on(signal, () => child.kill(signal));
