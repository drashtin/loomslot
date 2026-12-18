type Mail = { to: string; subject: string; text: string };
export async function sendMail(mail: Mail) {
  const key = process.env.BREVO_API_KEY || process.env.BREVO_SMTP_KEY;
  const sender = process.env.BREVO_SENDER_EMAIL;
  if (!key || !sender) return false;
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ sender: { email: sender, name: process.env.BREVO_SENDER_NAME || "LoomSlot" }, to: [{ email: mail.to }], subject: mail.subject, textContent: mail.text }),
  });
  if (!response.ok) throw Error(`Brevo email failed: ${response.status}`);
  return true;
}
