// Verifica que el bundle de producción no dependa de internet:
// recorre frontend/dist y falla (código 1) si encuentra http:// o https://
// en HTML, CSS o JS, salvo la lista blanca de abajo.
// Uso: node scripts/check_offline.mjs [ruta-a-dist]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const DIST = process.argv[2] ?? resolve(AQUI, "../frontend/dist");

// Hosts permitidos: namespaces XML/SVG, fuentes oficiales citadas en la
// app (leyes y tesis) y localhost para desarrollo.
const LISTA_BLANCA = [
  "www.w3.org",
  "diputados.gob.mx",
  "congresojal.gob.mx",
  "sjf2.scjn.gob.mx",
  "dof.gob.mx",
  "localhost",
  // Texto que aparece en el bundle pero nunca se pide por red:
  // mensajes de error de React y el banner de licencia de Tailwind.
  "react.dev",
  "tailwindcss.com",
];

function esPermitido(host) {
  const limpio = host.toLowerCase().split(":")[0];
  return LISTA_BLANCA.some(
    (dominio) => limpio === dominio || limpio.endsWith(`.${dominio}`),
  );
}

function recogeArchivos(dir) {
  const hallados = [];
  let entradas;
  try {
    entradas = readdirSync(dir);
  } catch {
    console.error(`check_offline: no existe el directorio ${dir}`);
    console.error("check_offline: corre `npm run build` dentro de frontend/ primero.");
    process.exit(1);
  }
  for (const entrada of entradas) {
    const ruta = join(dir, entrada);
    if (statSync(ruta).isDirectory()) {
      hallados.push(...recogeArchivos(ruta));
    } else if (/\.(html|css|js)$/.test(entrada)) {
      hallados.push(ruta);
    }
  }
  return hallados;
}

const URL_RE = /https?:\/\/[^\s"'`<>()\\]+/g;

let archivos = 0;
let hallazgos = 0;
for (const archivo of recogeArchivos(DIST)) {
  archivos += 1;
  const contenido = readFileSync(archivo, "utf8");
  for (const coincidencia of contenido.match(URL_RE) ?? []) {
    let host;
    try {
      host = new URL(coincidencia).host;
    } catch {
      continue;
    }
    if (coincidencia.includes("github.com/vercel-labs/vgpu")) continue; // texto de un comentario en el bundle
    if (!esPermitido(host)) {
      hallazgos += 1;
      console.log(`${archivo} -> ${host} (${coincidencia.slice(0, 120)})`);
    }
  }
}

if (hallazgos > 0) {
  console.error(
    `check_offline: FALLA con ${hallazgos} URL externa(s) en ${archivos} archivo(s) de ${DIST}`,
  );
  process.exit(1);
}
console.log(`check_offline: OK, ${archivos} archivo(s) sin URLs externas en ${DIST}`);
