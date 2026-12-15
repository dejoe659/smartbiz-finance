/**
 * Sends email through Resend's HTTP API.
 * Needs RESEND_API_KEY and EMAIL_FROM. Without a key (local dev) the message is logged instead.
 * Note: Resend's test sender (onboarding@resend.dev) only delivers to the Resend account owner;
 * verify your own domain in Resend to email other users.
 */
export async function sendEmail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "SmartBiz Finance <onboarding@resend.dev>";
  if (!key) {
    console.log(`[email:dev] To: ${to}\nSubject: ${subject}\n${html}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) throw new Error(`Email failed (${res.status}): ${await res.text()}`);
}

export async function sendPasswordResetEmail(to: string, name: string, url: string) {
  await sendEmail(
    to,
    "Reset your SmartBiz Finance password",
    `<p>Hello ${escapeHtml(name)},</p><p>Click the link below to reset your password. It expires in 1 hour.</p><p><a href="${url}">Reset password</a></p><p>If you did not ask for this, ignore this email.</p>`,
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
