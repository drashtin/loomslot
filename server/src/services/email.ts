type Mail = { to: string; subject: string; text: string };
export async function sendMail(mail: Mail) {
  const key = process.env.BREVO_API_KEY || process.env.BREVO_SMTP_KEY;
  const sender = process.env.BREVO_SENDER_EMAIL;
  if (!key || !sender) {
    console.warn("[mail] configuration_missing");
    return false;
  }
  if (!key.startsWith("xkeysib-")) {
    console.warn("[mail] invalid_credential_type");
    throw Error("Brevo requires an API key, not an SMTP credential");
  }
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: { "api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ sender: { email: sender, name: process.env.BREVO_SENDER_NAME || "LoomSlot" }, to: [{ email: mail.to }], subject: mail.subject, textContent: mail.text }),
  }).catch(() => {
    console.warn("[mail] provider_connection_failed");
    throw Error("Brevo connection failed");
  });
  if (!response.ok) {
    console.warn(`[mail] provider_rejected status=${response.status}`);
    throw Error(`Brevo email failed: ${response.status}`);
  }
  console.info("[mail] provider_accepted");
  return true;
}
