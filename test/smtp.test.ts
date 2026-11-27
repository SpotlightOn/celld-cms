import { describe, expect, it } from "vitest";
import { parseSender, runSession, type SmtpConfig, type SmtpTransport } from "../src/lib/smtp";

const config: SmtpConfig = {
  host: "smtp.example.com",
  port: 587,
  user: "you@example.com",
  password: "s3cret",
  from: "you@example.com",
};

/** The answers of the server, one per read. */
const greeting = "220 smtp.example.com ESMTP\r\n";
const capabilities = "250-smtp.example.com\r\n250-SIZE 10240000\r\n250 STARTTLS\r\n";
const readyForTls = "220 ready for TLS\r\n";
const helloAgain = "250 smtp.example.com\r\n";
const wantsUser = "334 VXNlcm5hbWU6\r\n";
const wantsPassword = "334 UGFzc3dvcmQ6\r\n";
const authenticated = "235 authenticated\r\n";
const senderOk = "250 sender ok\r\n";
const recipientOk = "250 recipient ok\r\n";
const sendIt = "354 send it\r\n";
const queued = "250 queued\r\n";

/** A mail server that answers with a fixed dialogue and records the lines. */
class FakeServer implements SmtpTransport {
  /** Every line the client sent. */
  readonly sent: string[] = [];
  /** The responses the server hands out, one per read. */
  readonly answers: string[];

  constructor(answers: string[]) {
    this.answers = answers;
  }

  async write(text: string): Promise<void> {
    this.sent.push(text);
  }

  async read(): Promise<string> {
    const answer = this.answers.shift();
    if (answer === undefined) {
      throw new Error("The fake server ran out of answers.");
    }
    return answer;
  }

  async upgrade(): Promise<void> {
    this.sent.push("[starttls]");
  }
}

describe("the sender of a mail", () => {
  it("takes the address out of a name", () => {
    expect(parseSender("Website <mail@example.com>")).toEqual({
      name: "Website",
      address: "mail@example.com",
    });
    expect(parseSender("mail@example.com")).toEqual({ address: "mail@example.com" });
    expect(parseSender('"Der Name" <mail@example.com>')).toEqual({
      name: "Der Name",
      address: "mail@example.com",
    });
  });
});

describe("the SMTP session", () => {
  it("greets, upgrades, logs in and sends the message", async () => {
    const server = new FakeServer([
      greeting,
      capabilities,
      readyForTls,
      helloAgain,
      wantsUser,
      wantsPassword,
      authenticated,
      senderOk,
      recipientOk,
      sendIt,
      queued,
    ]);

    await runSession(server, config, {
      to: "visitor@example.com",
      subject: "Contact from Ada",
      text: "Hello there.",
    });

    expect(server.sent[0]).toBe("EHLO celld-hono\r\n");
    expect(server.sent).toContain("STARTTLS\r\n");
    expect(server.sent).toContain("[starttls]");
    expect(server.sent).toContain("AUTH LOGIN\r\n");
    expect(server.sent).toContain(`${btoa("you@example.com")}\r\n`);
    expect(server.sent).toContain(`${btoa("s3cret")}\r\n`);
    expect(server.sent).toContain("MAIL FROM:<you@example.com>\r\n");
    expect(server.sent).toContain("RCPT TO:<visitor@example.com>\r\n");
    expect(server.sent).toContain("DATA\r\n");
    expect(server.sent.at(-1)).toBe("QUIT\r\n");

    const message = server.sent.find((line) => line.includes("Subject:"));
    expect(message).toContain("Subject: Contact from Ada\r\n");
    expect(message).toContain("To: visitor@example.com\r\n");
    expect(message).toContain("Hello there.\r\n.\r\n");
  });

  it("escapes a line of the body that starts with a dot", async () => {
    const server = new FakeServer([
      greeting,
      capabilities,
      readyForTls,
      helloAgain,
      wantsUser,
      wantsPassword,
      authenticated,
      senderOk,
      recipientOk,
      sendIt,
      queued,
    ]);

    await runSession(server, config, {
      to: "visitor@example.com",
      subject: "Contact",
      text: "first line\n. hidden line\nlast line",
    });

    const message = server.sent.find((line) => line.includes("Subject:"));
    expect(message).toContain("first line\r\n.. hidden line\r\nlast line");
  });

  it("refuses a server without STARTTLS", async () => {
    const server = new FakeServer([greeting, helloAgain]);

    await expect(
      runSession(server, config, { to: "visitor@example.com", subject: "s", text: "t" }),
    ).rejects.toThrow("does not offer STARTTLS");
  });

  it("refuses a wrong password", async () => {
    const server = new FakeServer([
      greeting,
      capabilities,
      readyForTls,
      helloAgain,
      wantsUser,
      wantsPassword,
      "535 authentication failed\r\n",
    ]);

    await expect(
      runSession(server, config, { to: "visitor@example.com", subject: "s", text: "t" }),
    ).rejects.toThrow("refused the login password");
  });
});
