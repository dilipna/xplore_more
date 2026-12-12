// Cross-platform `KEY=VALUE ... -- command args` (PowerShell has no inline env syntax).
// Usage: node scripts/with-env.ts SHOW_DRAFTS=1 -- next dev
import { spawn } from "node:child_process";

const argv = process.argv.slice(2);
const sep = argv.indexOf("--");
if (sep < 1 || sep === argv.length - 1) {
  console.error("usage: node scripts/with-env.ts KEY=VALUE [...] -- command [args]");
  process.exit(2);
}
const env: NodeJS.ProcessEnv = { ...process.env };
for (const pair of argv.slice(0, sep)) {
  const i = pair.indexOf("=");
  if (i < 1) throw new Error(`not KEY=VALUE: ${pair}`);
  env[pair.slice(0, i)] = pair.slice(i + 1);
}
const [cmd, ...args] = argv.slice(sep + 1) as [string, ...string[]];
const child = spawn(cmd, args, { stdio: "inherit", env, shell: process.platform === "win32" });
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 1)));
