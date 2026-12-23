import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { describe, expect, it, vi } from "vitest";
import { brand } from "@/config/brand";
import { createSesEmail } from "./ses";

// No network: a real client with only `send` stubbed, so we check the exact request SES would get.
function sesWith(handler: (cmd: SendEmailCommand) => unknown, replyTo?: string) {
  const client = new SESv2Client({ region: "ap-south-1" });
  const send = vi
    .spyOn(client, "send")
    .mockImplementation(((cmd: SendEmailCommand) => Promise.resolve().then(() => handler(cmd))) as never);
  const email = createSesEmail({ client, from: "no-reply@example.com", replyTo, appUrl: "https://app.example.com" });
  return { email, send };
}

const receipt = { orderId: "order-1", items: [{ title: "Career Basics", amountPaise: 179900 }], totalPaise: 179900 };

describe("ses email adapter", () => {
  it("sends one SES v2 email with our rendered subject, text and HTML, from the brand name", async () => {
    const { email, send } = sesWith(() => ({ MessageId: "m-1" }));
    await email.send("receipt", "learner@example.com", receipt);

    expect(send).toHaveBeenCalledTimes(1);
    const cmd = send.mock.calls[0][0] as SendEmailCommand;
    expect(cmd).toBeInstanceOf(SendEmailCommand);
    const input = cmd.input;
    expect(input.FromEmailAddress).toBe(`"${brand.name}" <no-reply@example.com>`);
    expect(input.Destination).toEqual({ ToAddresses: ["learner@example.com"] });
    expect(input.ReplyToAddresses).toBeUndefined();
    const simple = input.Content?.Simple;
    expect(simple?.Subject).toEqual({ Data: `Your ${brand.name} receipt`, Charset: "UTF-8" });
    expect(simple?.Body?.Text?.Data).toContain("Career Basics");
    expect(simple?.Body?.Html?.Data).toContain("<!doctype html>");
    expect(simple?.Body?.Html?.Charset).toBe("UTF-8");
  });

  it("sets Reply-To only when one is configured", async () => {
    const { email, send } = sesWith(() => ({}), "help@example.com");
    await email.send("receipt", "learner@example.com", receipt);
    expect((send.mock.calls[0][0] as SendEmailCommand).input.ReplyToAddresses).toEqual(["help@example.com"]);
  });

  it("rethrows a failure with the SES error name only, never the address SES put in its message", async () => {
    const { email } = sesWith(() => {
      const err = new Error("Email address is not verified. The following identities failed: learner@example.com");
      err.name = "MessageRejected";
      throw err;
    });
    const thrown = await email.send("receipt", "learner@example.com", receipt).catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).name).toBe("MessageRejected");
    expect((thrown as Error).message).not.toContain("learner@example.com");
    expect((thrown as Error).cause).toBeUndefined();
  });
});
