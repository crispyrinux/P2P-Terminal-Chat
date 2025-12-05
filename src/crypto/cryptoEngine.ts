// src/crypto/cryptoEngine.ts

import * as crypto from 'crypto';
import { ChatMessage } from '../types/messages';

export class CryptoEngine {
  private ecdh: crypto.ECDH | null = null;
  private sessionKey: Buffer | null = null;

  initEphemeralKeyPair() {
    this.ecdh = crypto.createECDH('prime256v1');
    this.ecdh.generateKeys();

    const publicKey = this.ecdh.getPublicKey(); // Buffer
    const fingerprint = crypto
      .createHash('sha256')
      .update(publicKey)
      .digest('hex')
      .slice(0, 16); // short fingerprint, 16 hex chars

    return {
      publicKeyBase64: publicKey.toString('base64'),
      fingerprint
    };
  }

  deriveSessionKey(peerPublicKeyBase64: string) {
    if (!this.ecdh) {
      throw new Error('ECDH not initialized');
    }
    const peerPub = Buffer.from(peerPublicKeyBase64, 'base64');
    const sharedSecret = this.ecdh.computeSecret(peerPub);

    // Simple KDF: SHA-256(sharedSecret) -> 32-byte key
    this.sessionKey = crypto
      .createHash('sha256')
      .update(sharedSecret)
      .digest();
  }

  isSessionReady(): boolean {
    return this.sessionKey !== null;
  }

  encryptChat(from: string, plaintext: string, seq: number): ChatMessage {
    if (!this.sessionKey) {
      throw new Error('Session key not established');
    }

    const nonce = crypto.randomBytes(12); // 96-bit nonce for AES-GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', this.sessionKey, nonce);

    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final()
    ]);

    const tag = cipher.getAuthTag();
    const timestamp = Date.now();

    const msg: ChatMessage = {
      type: 'chat',
      from,
      timestamp,
      seq,
      nonce: nonce.toString('base64'),
      ciphertext: ciphertext.toString('base64'),
      tag: tag.toString('base64')
    };

    return msg;
  }

  decryptChat(msg: ChatMessage): string {
    if (!this.sessionKey) {
      throw new Error('Session key not established');
    }

    const nonce = Buffer.from(msg.nonce, 'base64');
    const ciphertext = Buffer.from(msg.ciphertext, 'base64');
    const tag = Buffer.from(msg.tag, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', this.sessionKey, nonce);
    decipher.setAuthTag(tag);

    const plaintextBuf = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final()
    ]);

    return plaintextBuf.toString('utf8');
  }
}
