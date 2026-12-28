import { rename, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";

const apiDir = path.join("src", "app", "api");
const stashDir = path.join(".gh-pages-api-stash");

async function run(command, args, env) {
  await new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env, shell: false });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
    });
    child.on("error", reject);
  });
}

await rm(stashDir, { recursive: true, force: true });
await rename(apiDir, stashDir);

try {
  await run("npx", ["next", "build"], {
    ...process.env,
    GITHUB_PAGES: "true",
    NEXT_PUBLIC_STATIC_ERP: "true",
    NEXT_PUBLIC_BASE_PATH: "/text2erp",
  });
} finally {
  await rename(stashDir, apiDir).catch(async () => {
    // If restore fails because api already exists, leave the stash for inspection.
  });
}
