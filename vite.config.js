import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import https from 'https'
import http from 'http'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'img-proxy',
      configureServer(server) {
        server.middlewares.use('/img-proxy', (req, res) => {
          const params = new URLSearchParams(req.url.replace(/^\/?\?/, ''));
          const imgUrl = params.get('url');
          if (!imgUrl) { res.statusCode = 400; res.end('missing url'); return; }

          const client = imgUrl.startsWith('https') ? https : http;
          client.get(imgUrl, (imgRes) => {
            res.writeHead(200, {
              'Content-Type': imgRes.headers['content-type'] || 'image/jpeg',
              'Access-Control-Allow-Origin': '*',
              'Cache-Control': 'public, max-age=3600',
            });
            imgRes.pipe(res);
          }).on('error', (e) => {
            res.statusCode = 500;
            res.end('proxy error: ' + e.message);
          });
        });
      }
    }
  ]
})
