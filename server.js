// Small local server, no packages needed.
//   node server.js           only this computer can open the page
//   node server.js --share   other devices on the same Wi-Fi can open it too
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const share = process.argv.includes('--share');
const root = __dirname, port = Number(process.env.PORT) || 4190;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { rel = '/'; }
  const file = path.join(root, rel.endsWith('/') ? rel + 'index.html' : rel);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  if (file.includes('\0')) { res.writeHead(400).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
  });
}).on('error', err => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.log(`Port ${port} is already in use. The page may already be running at http://localhost:${port}`);
  process.exit(1);
}).listen(port, share ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Adneck landing page: http://localhost:${port}`);
  if (!share) return;
  for (const a of Object.values(os.networkInterfaces()).flat())
    if (a.family === 'IPv4' && !a.internal) console.log(`On the same Wi-Fi:   http://${a.address}:${port}`);
});
