/** Инсталира Chromium за скрийншотите в D:\dev-cache\ms-playwright (npm run browsers). */
import "./env-d";
import { execSync } from "node:child_process";

execSync("npx playwright install chromium", { stdio: "inherit", env: process.env });
