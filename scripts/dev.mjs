import { spawn } from 'node:child_process';
import net from 'node:net';

const API_PORT = Number(process.env.PORT) || 5001;
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function isPortListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function waitForBackendHealth(maxWaitMs = 15000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < maxWaitMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/health`);
      if (res.ok) return true;
    } catch {
      // Wait for server startup
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function main() {
  const children = [];
  let shuttingDown = false;

  const shutdown = (signal = 'SIGTERM') => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
      if (!child.killed) {
        child.kill(signal);
      }
    }
  };

  process.on('SIGINT', () => {
    shutdown('SIGINT');
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    shutdown('SIGTERM');
    process.exit(0);
  });

  const backendAlreadyRunning = await isPortListening(API_PORT);

  if (backendAlreadyRunning) {
    console.log(
      `[Eventify] Backend API already running on port ${API_PORT}; reusing existing server.`
    );
  } else {
    console.log(`[Eventify] Starting Express API backend on port ${API_PORT}...`);
    const serverProc = spawn(npmCmd, ['--prefix', 'server', 'run', 'dev'], {
      stdio: 'inherit',
    });
    children.push(serverProc);

    serverProc.on('exit', (code) => {
      if (!shuttingDown && code && code !== 0) {
        console.error(
          `[Eventify] Backend server exited unexpectedly (code ${code}). Check MongoDB and server/.env.`
        );
        shutdown();
        process.exit(code);
      }
    });

    const healthy = await waitForBackendHealth();
    if (!healthy) {
      console.error(
        `[Eventify] Backend failed to answer /api/health on port ${API_PORT} within 15s.`
      );
      shutdown();
      process.exit(1);
    }
  }

  console.log('[Eventify] Starting Vite frontend dev server...');
  const viteArgs = ['vite', ...process.argv.slice(2)];
  const viteProc = spawn(npxCmd, viteArgs, {
    stdio: 'inherit',
  });
  children.push(viteProc);

  viteProc.on('exit', (code) => {
    shutdown();
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error('[Eventify] Dev launcher error:', err);
  process.exit(1);
});
