import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const BRAND = "ResumeAce";
const forbiddenBrands = ["Quick Drop", "QuickDrop", "Resumely"];
const textFilePattern = /\.(ts|tsx|css|html|json)$/;

const requiredBrandFiles = [
  "src/routes/__root.tsx",
  "src/routes/index.tsx",
  "src/routes/auth.tsx",
  "src/components/app-sidebar.tsx",
];

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    const stats = statSync(path);
    if (stats.isDirectory()) return walk(path);
    return textFilePattern.test(path) ? [path] : [];
  });
}

const failures = [];
const scannedFiles = walk("src");

for (const file of scannedFiles) {
  const content = readFileSync(file, "utf8");
  for (const oldBrand of forbiddenBrands) {
    if (content.includes(oldBrand)) {
      failures.push(`${file} still contains old brand string: ${oldBrand}`);
    }
  }
}

for (const file of requiredBrandFiles) {
  const content = readFileSync(file, "utf8");
  if (!content.includes(BRAND)) {
    failures.push(`${file} must include ${BRAND}`);
  }
}

const root = readFileSync("src/routes/__root.tsx", "utf8");
if (!root.includes(`title: "${BRAND}`)) {
  failures.push("Root metadata title must start with ResumeAce.");
}
if (!root.includes("name: \"description\"") || !root.includes(`${BRAND} is`)) {
  failures.push("Root metadata description must mention ResumeAce.");
}
if (!root.includes("property: \"og:title\"") || !root.includes(`content: "${BRAND}`)) {
  failures.push("Open Graph title metadata must mention ResumeAce.");
}

if (failures.length) {
  console.error("Branding audit failed:\n" + failures.map((failure) => `- ${failure}`).join("\n"));
  process.exit(1);
}

console.log(`Branding audit passed: ${BRAND} is applied across metadata and UI strings.`);