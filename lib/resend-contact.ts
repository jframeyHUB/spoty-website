// Put someone on the Resend mailing list (Waitlist segment). Only called once their email is confirmed.
// Resend happily "creates" a contact that already exists, so look them up first.
const API = 'https://api.resend.com';

export async function addToMailingList(key: string, segment: string, email: string, firstName?: string | null) {
  const auth = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const path = `${API}/contacts/${encodeURIComponent(email)}`;
  const lookup = await fetch(path, { headers: auth });
  if (lookup.status === 404) {
    const created = await fetch(`${API}/contacts`, { method: 'POST', headers: auth, body: JSON.stringify({ email, first_name: firstName || undefined, unsubscribed: false, segments: [{ id: segment }] }) });
    if (!created.ok) throw new Error(`Resend create ${created.status}: ${await created.text()}`);
    return 'created';
  }
  if (!lookup.ok) throw new Error(`Resend lookup ${lookup.status}: ${await lookup.text()}`);
  const contact = await lookup.json().catch(() => ({}));
  if (contact.unsubscribed) await fetch(path, { method: 'PATCH', headers: auth, body: JSON.stringify({ unsubscribed: false }) });
  const added = await fetch(`${path}/segments/${encodeURIComponent(segment)}`, { method: 'POST', headers: auth });
  if (!added.ok) console.error('Resend segment note', added.status, await added.text());
  return 'existing';
}
