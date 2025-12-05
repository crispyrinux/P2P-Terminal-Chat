// src/types/messages.ts

export type MessageType = 'handshake' | 'chat';

export interface BaseMessage {
  type: MessageType;
}

export interface HandshakeMessage extends BaseMessage {
  type: 'handshake';
  username: string;
  publicKey: string;   // base64
  fingerprint: string; // hex pendek (fingerprint public key)
}

export interface ChatMessage extends BaseMessage {
  type: 'chat';
  from: string;
  timestamp: number;   // Date.now()
  seq: number;         // sequence number dari pengirim
  nonce: string;       // base64
  ciphertext: string;  // base64
  tag: string;         // base64 (AES-GCM auth tag)
}

export type AnyMessage = HandshakeMessage | ChatMessage;
