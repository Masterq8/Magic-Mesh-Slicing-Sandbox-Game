// Test-only helper: receives canvas snapshots from the running page and writes
// them into tests/evidence so acceptance evidence lives with the project.
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(root, 'tests', 'evidence');
const port = Number(process.env.CAPTURE_PORT ?? 8765);

await mkdir(outDir, { recursive: true });

createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.writeHead(405).end('method not allowed');
    return;
  }

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try {
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const base64 = String(payload.data ?? '').replace(/^data:image\/\w+;base64,/, '');
    const name = String(payload.name ?? 'shot.png').replace(/[^\w.-]/g, '_');
    const target = join(outDir, name);
    await writeFile(target, Buffer.from(base64, 'base64'));
    console.log(`saved ${target} (${base64.length} b64 chars)`);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, target }));
  } catch (error) {
    res.writeHead(400, { 'Content-Type': 'application/json' }).end(
      JSON.stringify({ ok: false, error: String(error) }),
    );
  }
}).listen(port, '127.0.0.1', () => console.log(`capture server on http://127.0.0.1:${port}`));
