// Stand-in for Issac's processing service. POST /process answers per the current mode:
//   accept       200 { lockfile, result }
//   reject       422 { result }
//   unavailable  503
//   hang         never answers, so the caller's abort signal fires
// PUT /scenario { "mode": "<mode>" } sets the mode for later calls and clears the history below; the default is accept.
// GET /requests lists every POST /process body received with its idempotency-key, oldest first.
// A repeated idempotency-key gets the verdict it got first, even after a mode change; 503 and hang are not remembered.
import { createServer } from 'node:http';

const port = Number(process.env.PORT ?? 4010);
const modes = new Set(['accept', 'reject', 'unavailable', 'hang']);

let mode = 'accept';
let requests = [];
let verdicts = new Map();

function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('error', reject);
    request.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}'));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function send(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}

function decide(input) {
  if (mode === 'reject') {
    return { status: 422, body: { result: { stub: true, verdict: 'rejected', reason: 'rejected by the stub' } } };
  }
  const lockfile = JSON.stringify({ stub: true, bundleKey: input.bundleKey, dependencies: {} });
  return { status: 200, body: { lockfile, result: { stub: true, verdict: 'accepted' } } };
}

async function handleProcess(request, response) {
  const key = request.headers['idempotency-key'];
  if (typeof key !== 'string' || key === '') return send(response, 400, { error: 'idempotency-key header required' });
  const input = await readJson(request);
  requests.push({ idempotencyKey: key, body: input });

  const earlier = verdicts.get(key);
  if (earlier) return send(response, earlier.status, earlier.body);
  if (mode === 'unavailable') return send(response, 503, { error: 'unavailable' });
  if (mode === 'hang') return;

  const verdict = decide(input);
  verdicts.set(key, verdict);
  send(response, verdict.status, verdict.body);
}

async function handleScenario(request, response) {
  const next = (await readJson(request)).mode;
  if (!modes.has(next)) return send(response, 400, { error: `mode must be one of ${[...modes].join(', ')}` });
  mode = next;
  requests = [];
  verdicts = new Map();
  send(response, 200, { mode });
}

const server = createServer((request, response) => {
  const route = `${request.method} ${request.url}`;
  const handled =
    route === 'POST /process'
      ? handleProcess(request, response)
      : route === 'PUT /scenario'
        ? handleScenario(request, response)
        : route === 'GET /requests'
          ? Promise.resolve(send(response, 200, { mode, requests }))
          : Promise.resolve(send(response, 404, { error: 'not found' }));
  handled.catch(() => send(response, 400, { error: 'invalid json body' }));
});

server.listen(port, () => console.log(`processing stub on ${port}, mode ${mode}`));
