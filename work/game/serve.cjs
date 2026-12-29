const http = require('http');
const fs = require('fs');
const path = require('path');

const outDir = path.resolve(__dirname, '../../outputs');
const defaultFile = 'Maati-Village-Roads-5.html';
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

function startServer(port) {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    const rel = reqPath === '/' ? defaultFile : reqPath.replace(/^\/+/, '');
    const filePath = path.resolve(outDir, rel);
    if (!filePath.startsWith(outDir + path.sep) && filePath !== path.join(outDir, defaultFile)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end('Not found');
      }
      res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  server.on('error', err => {
    if (err.code === 'EADDRINUSE' && port < 8100) startServer(port + 1);
    else { console.error(err); process.exit(1); }
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Maati Village Roads running at http://localhost:${port}/`);
  });
}

startServer(8080);
