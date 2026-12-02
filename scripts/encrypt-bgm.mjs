import { createCipheriv, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const directory = new URL("../assets/bgm/", import.meta.url);
const configPath = new URL("playback.json", directory);
const names = (await readdir(directory)).filter((name) => name.endsWith(".bgm"));
if (!names.length) throw new Error("No converted .bgm files found in assets/bgm");

let config;
try {
  config = JSON.parse(await readFile(configPath, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  config = { key: randomBytes(32).toString("base64") };
  await writeFile(configPath, JSON.stringify(config) + "\n", { flag: "wx" });
}
const key = Buffer.from(config.key, "base64");
if (key.length !== 32) throw new Error("Expected a 256-bit BGM playback key");

const encrypted = new URL("encrypted/", directory);
await mkdir(encrypted, { recursive: true });
for (const name of names) {
  const audio = await readFile(new URL(name, directory));
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(audio), cipher.final()]);
  await writeFile(new URL(`${name}.enc`, encrypted), Buffer.concat([iv, data, cipher.getAuthTag()]));
}
console.log(`Encrypted ${names.length} BGM tracks.`);
