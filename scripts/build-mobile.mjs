import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { PRODUCTION_API } from "../sync-config.js";
import { QUESTIONS } from "../questions.js";
import { DEFAULT_STATE, studyPool } from "../quiz-model.js";

const out = new URL("../dist/mobile/", import.meta.url);
const from = name => new URL(`../${name}`, import.meta.url);
const files = [
  "style.css", "app.js", "i18n.js", "quiz-model.js", "study-model.js",
  "learning-progress.js", "learning-store.js", "progress-model.js", "profile-ui.js",
  "platform.js", "support.html", "privacy.html", "ATTRIBUTION.txt", "scripts/migrate-localstorage.js"
];
const berlinBeta = process.argv.includes("--berlin-beta");
const questions = berlinBeta ? studyPool(QUESTIONS, DEFAULT_STATE) : QUESTIONS;
const api = new URL(process.env.EINTEST_MOBILE_API || PRODUCTION_API);
if (api.protocol !== "https:" || api.pathname !== "/" || api.username || api.password || api.search || api.hash) {
  throw new Error("Set EINTEST_MOBILE_API to the HTTPS origin of a Worker.");
}
await mkdir(new URL("scripts/", out), { recursive: true });
await Promise.all(files.map(name => cp(from(name), new URL(name, out))));
await cp(from("assets/"), new URL("assets/", out), { recursive: true });
const html = await readFile(from("index.html"), "utf8");
const manifest = JSON.parse(await readFile(from("manifest.json"), "utf8"));
if (berlinBeta) {
  manifest.name = "EinTest Berlin Beta";
  manifest.description = "Einbürgerungstest mit 310 Fragen zu Berlin.";
}
await Promise.all([
  writeFile(new URL("index.html", out), berlinBeta ? html.replace("Alle Bundesländer, Probeprüfungen", "Berlin, Probeprüfungen") : html),
  writeFile(new URL("questions.js", out), `export const QUESTIONS = ${JSON.stringify(questions)};\n`),
  writeFile(new URL("manifest.json", out), JSON.stringify(manifest) + "\n")
]);
await writeFile(new URL("sync-config.js", out), `export const SYNC_API = ${JSON.stringify(api.origin)};\n`);
await build({
  entryPoints: [new URL("./native-platform-entry.js", import.meta.url).pathname],
  outfile: new URL("native-platform.js", out).pathname,
  format: "esm", bundle: true, minify: true, target: ["safari15.4", "chrome105"]
});
console.log(`${berlinBeta ? "Berlin beta" : "Nationwide"} frontend packaged in dist/mobile with ${questions.length} questions`);
