// After the build, rename dist/index.html to dist/chart-tool.html.
import { renameSync } from "node:fs";
renameSync("dist/index.html", "dist/chart-tool.html");
console.log("Built dist/chart-tool.html");
