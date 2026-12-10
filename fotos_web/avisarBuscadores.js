// Avisa a Bing, Yandex, Naver, Seznam (y por ellos a ChatGPT Search y Copilot) que hay paginas nuevas o cambiadas.
// Protocolo IndexNow: https://www.indexnow.org
// Uso (DESPUES de subir la web a GitHub y que este en linea): node avisarBuscadores.js
const fs = require('fs');
const path = require('path');

const WEB = path.join(__dirname, '..');
const HOST = 'josepmobile.com';

// La clave es el nombre del archivo <clave>.txt que esta en la raiz de la web
const archivoClave = fs.readdirSync(WEB).find(f => /^[a-f0-9]{32}\.txt$/.test(f));
if (!archivoClave) { console.error('No encuentro el archivo de clave IndexNow en la raiz de la web.'); process.exit(1); }
const key = archivoClave.replace('.txt', '');

const sitemap = fs.readFileSync(path.join(WEB, 'sitemap.xml'), 'utf8');
const urlList = [...sitemap.matchAll(/<loc>(https:\/\/josepmobile\.com[^<]*)<\/loc>/g)].map(m => m[1]);
urlList.push(`https://${HOST}/llms.txt`);

(async () => {
    const res = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList })
    });
    console.log(`IndexNow: ${urlList.length} URLs enviadas -> respuesta ${res.status} ${res.status === 200 || res.status === 202 ? '(OK)' : await res.text()}`);
})();
