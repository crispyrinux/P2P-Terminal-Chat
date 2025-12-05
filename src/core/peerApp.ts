// src/core/peerApp.ts

import { TcpConnectionManager, ManagedConnection } from '../net/tcpConnection';
import { CryptoEngine } from '../crypto/cryptoEngine';
import { TerminalUI } from '../ui/terminalUI';
import { AnyMessage, HandshakeMessage, ChatMessage } from '../types/messages';

export class PeerApp {
  private tcpManager: TcpConnectionManager;
  private crypto: CryptoEngine;
  private ui: TerminalUI;
  private username: string;
  private seq: number = 1;
  private sessionReady = false;
  private remoteUsername: string | null = null;
  private remoteFingerprint: string | null = null;

  constructor(username: string) {
    this.username = username;
    this.tcpManager = new TcpConnectionManager();
    this.crypto = new CryptoEngine();
    this.ui = new TerminalUI(username);
  }

  async startAsListener(port: number): Promise<void> {
    this.ui.printSystem(`Listening on port ${port}...`);
    await new Promise<void>((resolve) => {
      this.tcpManager.listen(port, (conn) => {
        // Tutup server setelah satu koneksi
        this.tcpManager.closeServer();
        this.handleConnection(conn, /*isInitiator*/ false).then(() => resolve());
      });
    });
  }

  async startAsConnector(host: string, port: number): Promise<void> {
    this.ui.printSystem(`Connecting to ${host}:${port}...`);
    try {
      const conn = await this.tcpManager.connect(host, port);
      await this.handleConnection(conn, /*isInitiator*/ true);
    } catch (err: any) {
      this.ui.printSystem(`Failed to connect: ${err.message}`);
    }
  }

  private async handleConnection(conn: ManagedConnection, isInitiator: boolean): Promise<void> {
    this.ui.printSystem('Peer connected. Starting secure handshake...');

    // Init ephemeral keys & send handshake
    const { publicKeyBase64, fingerprint } = this.crypto.initEphemeralKeyPair();

    const handshake: HandshakeMessage = {
      type: 'handshake',
      username: this.username,
      publicKey: publicKeyBase64,
      fingerprint
    };

    conn.send(handshake);

    // Listen for messages
    conn.on('message', (msg: AnyMessage) => {
      if (msg.type === 'handshake') {
        this.handleHandshake(conn, msg);
      } else if (msg.type === 'chat') {
        this.handleChatMessage(msg);
      }
    });

    conn.on('close', () => {
      this.ui.printSystem('Disconnected from peer.');
      this.ui.close();
      process.exit(0);
    });

    conn.on('error', (err) => {
      this.ui.printSystem(`Connection error: ${err.message}`);
      this.ui.close();
      process.exit(1);
    });

    // Kalau ingin, initiator bisa lakukan sesuatu ekstra di sini
    // tapi saat ini cukup menunggu handshake peer & session ready
  }

    private handleHandshake(conn: ManagedConnection, msg: HandshakeMessage) {
        // Simpan info remote
        this.remoteUsername = msg.username;
        this.remoteFingerprint = msg.fingerprint;

        // Derive session key (kalau belum)
        if (!this.crypto.isSessionReady()) {
        this.crypto.deriveSessionKey(msg.publicKey);
        }

        if (!this.sessionReady) {
        this.sessionReady = true;
        this.ui.printSystem(
            `Secure session established with "${this.remoteUsername}" (fingerprint ${this.remoteFingerprint}).`
        );

        // Mulai baca input user setelah sesi aman
        this.startChatLoop(conn);
        }
    }

  private handleChatMessage(msg: ChatMessage) {
    if (!this.crypto.isSessionReady()) {
      this.ui.printSystem('Received chat before session ready. Ignoring.');
      return;
    }

    try {
      const plaintext = this.crypto.decryptChat(msg);
      const from = msg.from;
      const ts = msg.timestamp;
      this.ui.printChat(from, ts, plaintext);
    } catch (err: any) {
      this.ui.printSystem(`Failed to decrypt message: ${err.message}`);
    }
  }

    private startChatLoop(conn: ManagedConnection) {
        this.ui.printSystem('You can start chatting now. Type your message and press Enter. Type /quit to exit.');

        this.ui.startInputLoop((text) => {
            if (text === '/quit') {
            this.ui.printSystem('Exiting...');
            conn.close();
            this.ui.close();
            process.exit(0);
            }

            if (!this.crypto.isSessionReady()) {
            this.ui.printSystem('Session not ready yet.');
            return;
            }

            const msg = this.crypto.encryptChat(this.username, text, this.seq++);
            conn.send(msg);

            // ❌ tidak ada local echo
            // biarkan hanya peer yang melihat pesan dalam format [HH:MM] pengirim: teks
        });
    }
}