// Runs the server (restarting on changes) and the page together. Data goes in .data.
import { spawn } from "node:child_process";
const kids = [spawn("node", ["--watch", "server/index.ts"], { stdio: "inherit" }), spawn("npx", ["vite"], { stdio: "inherit" })];
const stop = () => { kids.forEach((k) => k.kill()); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
kids.forEach((k) => k.on("exit", stop));
