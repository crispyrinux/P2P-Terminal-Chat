// src/main.ts

import { PeerApp } from './core/peerApp';

interface CliOptions {
  mode: 'listen' | 'connect' | 'none';
  port?: number;
  host?: string;
  username?: string;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = { mode: 'none' };
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--listen') {
      opts.mode = 'listen';
      const p = argv[i + 1];
      if (!p) throw new Error('Missing port after --listen');
      opts.port = parseInt(p, 10);
      i++;
    } else if (arg === '--connect') {
      opts.mode = 'connect';
      const target = argv[i + 1];
      if (!target) throw new Error('Missing host:port after --connect');
      const [host, portStr] = target.split(':');
      if (!host || !portStr) throw new Error('Invalid --connect format, expected host:port');
      opts.host = host;
      opts.port = parseInt(portStr, 10);
      i++;
    } else if (arg === '--name') {
      const name = argv[i + 1];
      if (!name) throw new Error('Missing username after --name');
      opts.username = name;
      i++;
    }
  }
  return opts;
}

function printUsage() {
  console.log('Usage:');
  console.log('  Listen mode : npm start -- --listen <port> --name <yourName>');
  console.log('  Connect mode: npm start -- --connect <host:port> --name <yourName>');
}

async function main() {
  try {
    const opts = parseArgs(process.argv);

    if (!opts.username || opts.mode === 'none' || !opts.port) {
      printUsage();
      process.exit(1);
    }

    const app = new PeerApp(opts.username);

    if (opts.mode === 'listen') {
      await app.startAsListener(opts.port);
    } else if (opts.mode === 'connect') {
      if (!opts.host) {
        printUsage();
        process.exit(1);
      }
      await app.startAsConnector(opts.host, opts.port);
    }
  } catch (err: any) {
    console.error('Error:', err.message);
    printUsage();
    process.exit(1);
  }
}

main();
