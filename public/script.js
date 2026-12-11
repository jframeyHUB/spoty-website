const OPENED = Date.now(); // used to spot bots that submit instantly
// Waitlist sign-up: posts to /api/waitlist, then shows the person their own invite link.
(function () {
  // Remember who invited this visitor (spoty.club/?ref=code), even if they sign up later.
  let ref = '';
  try {
    const fromUrl = new URLSearchParams(location.search).get('ref');
    if (fromUrl && /^[a-z0-9-]{3,24}$/i.test(fromUrl)) localStorage.setItem('spoty_ref', fromUrl.toLowerCase());
    ref = localStorage.getItem('spoty_ref') || '';
  } catch (e) { /* storage blocked */ }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function inviteHtml(data) {
    const link = `https://spoty.club/?ref=${data.code}`;
    const text = encodeURIComponent(`I've just joined SPOTY, the Sales Person of the Year awards. Get on the list: ${link}`);
    const head = data.confirmed === false
      ? (data.existing ? "You're nearly in. <b>Confirm your email</b> with the link we sent you (check spam too), so your spot and your invites count." : "Nearly there! <b>Check your inbox and click the link to confirm your email.</b> Your spot, and your invites, only count once you do.")
      : (data.existing ? "You're already on the list." : "You're in! Check your inbox for your welcome email.");
    const progress = data.founding
      ? "<b>You're a Founding Member.</b> Keep inviting to climb the top recruiters board."
      : `Invite <b>3 salespeople</b> with your link to become a <b>Founding Member</b>, first 1,000 only.${data.invites ? ` You've invited <b>${data.invites}</b> so far.` : ''}`;
    return `<div class="invite-box">
      <p>${head} ${progress}</p>
      <div class="invite-link"><code>${esc(link.replace('https://', ''))}</code><button type="button" data-copy="${esc(link)}">Copy</button></div>
      <div class="invite-actions">
        <a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}" target="_blank" rel="noopener">Share on LinkedIn</a>
        <a href="https://wa.me/?text=${text}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="ghost" href="/invite/${esc(data.code)}">See your progress</a>
      </div>
    </div>`;
  }

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    try { await navigator.clipboard.writeText(btn.dataset.copy); btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = 'Copy'), 2000); } catch (err) { /* clipboard blocked */ }
  });

  document.querySelectorAll('[data-waitlist]').forEach((form) => {
    const status = form.querySelector('[data-status]');
    const button = form.querySelector('button[type="submit"]');
    const input = form.querySelector('input[type="email"]');
    const nameInput = form.querySelector('input[name="first_name"]');
    const original = status.innerHTML;
    const box = document.createElement('div');
    box.className = 'human-check';
    status.parentNode.insertBefore(box, status);
    const widget = window.spotyHuman ? window.spotyHuman.mount(box) : Promise.resolve(null);

    const show = (html, cls) => {
      status.innerHTML = html;
      status.className = 'form-note' + (cls ? ' ' + cls : '');
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        show('Please enter a valid email address.', 'err');
        input.focus();
        return;
      }
      button.disabled = true;
      button.textContent = 'Joining…';
      try {
        const token = window.spotyHuman ? await window.spotyHuman.token(widget) : '';
        if (window.spotyHuman && !token) { show('Please tick “Verify you are human”, then press the button again.', 'err'); return; }
        const res = await fetch('/api/waitlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, first_name: nameInput ? nameInput.value.trim() : '', ref, company_site: form.company_site.value, t: OPENED, token })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          form.reset();
          if (data.code) show(inviteHtml(data), 'ok');
          else show(data.existing ? "You're already on the list. We've emailed you a reminder." : "You're on the list. Check your inbox for your welcome email.", 'ok');
        } else if (data.fallback) {
          show('Sign-ups open very soon. For now, email <a href="mailto:sales@spoty.club?subject=SPOTY%20early%20access">sales@spoty.club</a> and we\'ll add you.', 'err');
        } else {
          show(data.error || 'Something went wrong. Please try again.', 'err');
        }
      } catch (err) {
        show('Something went wrong. Please try again.', 'err');
      } finally {
        if (window.spotyHuman) window.spotyHuman.reset(widget);
        button.disabled = false;
        button.textContent = 'Get early access';
        if (!status.textContent) status.innerHTML = original;
      }
    });
  });
})();
