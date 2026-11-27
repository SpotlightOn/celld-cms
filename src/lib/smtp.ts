/**
 * A small SMTP client.
 *
 * A Worker cannot open a socket to a mail server with the Node APIs, but
 * `cloudflare:sockets` opens a TCP connection — and celld implements the same
 * API. The client speaks enough SMTP for a submission: EHLO, STARTTLS, AUTH
 * LOGIN and the message itself.
 */

import { connect } from "cloudflare:sockets";

/** The credentials of the mail server. */
export interface SmtpConfig {
  /** The host of the mail server. */
  host: string;
  /** The port. 465 is TLS from the start, every other port uses STARTTLS. */
  port: number;
  /** The user of the login. */
  user: string;
  /** The password of the login. */
  password: string;
  /** The sender of the mail, with or without a name. */
  from: string;
}

/** The mail that goes out. */
export interface SmtpMail {
  /** The recipient of the mail. */
  to: string;
  /** The subject line. */
  subject: string;
  /** The body, as plain text. */
  text: string;
}

/** The connection the client speaks over. */
export interface SmtpTransport {
  /** Sends a line to the server. */
  write(text: string): Promise<void>;
  /** Reads one response; a multi-line response ends with a line "250 ". */
  read(): Promise<string>;
  /** Upgrades the connection to TLS after the STARTTLS of the server. */
  upgrade(): Promise<void>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
/** The name the client greets the server with. */
const clientName = "celld-hono";

/** The connection to the mail server, over TCP. */
class SocketTransport implements SmtpTransport {
  #socket: Socket;
  #reader: ReadableStreamDefaultReader<Uint8Array>;
  #writer: WritableStreamDefaultWriter<Uint8Array>;
  #buffer = "";

  constructor(socket: Socket) {
    this.#socket = socket;
    this.#reader = socket.readable.getReader() as ReadableStreamDefaultReader<Uint8Array>;
    this.#writer = socket.writable.getWriter() as WritableStreamDefaultWriter<Uint8Array>;
  }

  async write(text: string): Promise<void> {
    await this.#writer.write(encoder.encode(text));
  }

  async read(): Promise<string> {
    for (;;) {
      const line = await this.#readLine();
      if (/^\d{3} /.test(line)) {
        return line;
      }
    }
  }

  async upgrade(): Promise<void> {
    this.#socket = this.#socket.startTls();
    this.#reader = this.#socket.readable.getReader() as ReadableStreamDefaultReader<Uint8Array>;
    this.#writer = this.#socket.writable.getWriter() as WritableStreamDefaultWriter<Uint8Array>;
  }

  async #readLine(): Promise<string> {
    for (;;) {
      const end = this.#buffer.indexOf("\r\n");
      if (end >= 0) {
        const line = this.#buffer.slice(0, end);
        this.#buffer = this.#buffer.slice(end + 2);
        return line;
      }
      const { value, done } = await this.#reader.read();
      if (done) {
        throw new Error("The mail server closed the connection.");
      }
      this.#buffer += decoder.decode(value, { stream: true });
    }
  }
}

/** The sender of a mail: the address and, if there is one, the name. */
export interface Sender {
  /** The name that shows in the client of the reader. */
  name?: string;
  /** The address of the sender. */
  address: string;
}

/**
 * Splits "Website <mail@example.com>" into its name and its address.
 *
 * The envelope carries the bare address; the name belongs into the header.
 */
export function parseSender(from: string): Sender {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  if (match) {
    const name = match[1]?.replace(/^"|"$/g, "").trim();
    return { name: name || undefined, address: match[2] ?? from.trim() };
  }
  return { address: from.trim() };
}

/** Base64 of the UTF-8 bytes of a text, as AUTH LOGIN wants it. */
function base64(text: string): string {
  let binary = "";
  for (const byte of encoder.encode(text)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Escapes the lines of the body that start with a dot. */
function dotStuff(text: string): string {
  return text.replace(/^\./gm, "..");
}

/** The message with its headers. */
export function buildMessage(config: SmtpConfig, mail: SmtpMail): string {
  const headers = [
    `From: ${config.from}`,
    `To: ${mail.to}`,
    `Subject: ${mail.subject}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
  ];
  // The body goes out with the line endings of SMTP, and a line that starts
  // with a dot is escaped.
  const body = dotStuff(mail.text.replace(/\r?\n/g, "\r\n"));
  return `${headers.join("\r\n")}\r\n\r\n${body}\r\n.\r\n`;
}

/** Reads a response and fails when the server did not answer with the code. */
async function expect(transport: SmtpTransport, code: number, step: string): Promise<string> {
  const response = await transport.read();
  if (!response.startsWith(String(code))) {
    throw new Error(`The mail server refused the ${step}: ${response}`);
  }
  return response;
}

/**
 * Speaks the session of one mail.
 *
 * The connection is TLS from the start on port 465, otherwise the client asks
 * for STARTTLS and upgrades the connection.
 */
export async function runSession(
  transport: SmtpTransport,
  config: SmtpConfig,
  mail: SmtpMail,
): Promise<void> {
  const secure = config.port === 465;

  await expect(transport, 220, "greeting");

  await transport.write(`EHLO ${clientName}\r\n`);
  const capabilities = await transport.read();
  if (!secure) {
    if (!capabilities.toUpperCase().includes("STARTTLS")) {
      throw new Error("The mail server does not offer STARTTLS.");
    }
    await transport.write("STARTTLS\r\n");
    await expect(transport, 220, "STARTTLS");
    await transport.upgrade();
    await transport.write(`EHLO ${clientName}\r\n`);
    await transport.read();
  }

  await transport.write("AUTH LOGIN\r\n");
  await expect(transport, 334, "login");
  await transport.write(`${base64(config.user)}\r\n`);
  await expect(transport, 334, "login name");
  await transport.write(`${base64(config.password)}\r\n`);
  await expect(transport, 235, "login password");

  await transport.write(`MAIL FROM:<${parseSender(config.from).address}>\r\n`);
  await expect(transport, 250, "sender");
  await transport.write(`RCPT TO:<${mail.to}>\r\n`);
  await expect(transport, 250, "recipient");

  await transport.write("DATA\r\n");
  await expect(transport, 354, "message");
  await transport.write(buildMessage(config, mail));
  await expect(transport, 250, "message");

  await transport.write("QUIT\r\n");
}

/**
 * Sends a mail through the mail server.
 */
export async function sendMail(config: SmtpConfig, mail: SmtpMail): Promise<void> {
  const secure = config.port === 465;
  const socket = connect(
    { hostname: config.host, port: config.port },
    { secureTransport: secure ? "on" : "starttls", allowHalfOpen: false },
  );
  await runSession(new SocketTransport(socket), config, mail);
}
