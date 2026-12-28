import { spawn } from "node:child_process";

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env: process.env });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
    });
    child.on("error", reject);
  });
}

if (process.env.GITHUB_PAGES === "true") {
  await run("node", ["scripts/build-gh-pages.mjs"]);
} else {
  await run("npx", ["next", "build"]);
  await run("node", ["scripts/migrate.mjs"]);
}
