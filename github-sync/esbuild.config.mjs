import esbuild from "esbuild";
import fs from "fs";

const prod = process.argv[2] === "production";
const outdir = prod ? "dist" : ".";

if (prod) {
  fs.mkdirSync(outdir, { recursive: true });
}

const context = await esbuild.context({
  entryPoints: ["main.ts"],
  bundle: true,
  external: ["obsidian", "electron", "node:*", "crypto", "os", "path", "fs", "child_process"],
  format: "cjs",
  target: "es2018",
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  outfile: `${outdir}/main.js`,
  platform: "node",
});

if (prod) {
  await context.rebuild();
  fs.copyFileSync("manifest.json", `${outdir}/manifest.json`);
  if (fs.existsSync("styles.css")) {
    fs.copyFileSync("styles.css", `${outdir}/styles.css`);
  }
  process.exit(0);
} else {
  await context.watch();
}
