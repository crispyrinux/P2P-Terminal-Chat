// src/ui/terminalUI.ts

import * as readline from 'readline';
import { formatHHMM } from '../utils/time';

export class TerminalUI {
  private rl: readline.Interface | null = null;
  private username: string;

  constructor(username: string) {
    this.username = username;
  }

  startInputLoop(onLine: (text: string) => void) {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    this.rl.setPrompt(`${this.username}> `);
    this.rl.prompt();

    this.rl.on('line', (line) => {
      const text = line.trim();

      // Bersihkan baris input "username> bla bla"
      readline.cursorTo(process.stdout, 0);
      readline.clearLine(process.stdout, 0);

      if (text.length > 0) {
        // PeerApp yang akan nge-print [HH:MM] username: pesan
        onLine(text);
      }

      this.rl?.setPrompt(`${this.username}> `);
      this.rl?.prompt();
    });

    this.rl.on('close', () => {
      // User menekan Ctrl+D
      process.exit(0);
    });
  }

  printChat(from: string, timestamp: number, text: string) {
    const hhmm = formatHHMM(timestamp);
    const line = `[${hhmm}] ${from}: ${text}`;

    if (!this.rl) {
      console.log(line);
      return;
    }

    // Bersihkan baris input sementara
    readline.cursorTo(process.stdout, 0);
    readline.clearLine(process.stdout, 0);

    // Tulis pesan chat
    console.log(line);

    // Tampilkan prompt baru, input kosong
    this.rl.setPrompt(`${this.username}> `);
    this.rl.prompt();
  }

  printSystem(text: string) {
    const line = `[SYSTEM] ${text}`;

    if (!this.rl) {
      console.log(line);
      return;
    }

    readline.cursorTo(process.stdout, 0);
    readline.clearLine(process.stdout, 0);

    console.log(line);

    this.rl.setPrompt(`${this.username}> `);
    this.rl.prompt();
  }

  close() {
    this.rl?.close();
  }
}
