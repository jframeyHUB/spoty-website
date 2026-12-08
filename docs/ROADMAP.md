# SPOTY build roadmap

## Done (app branch)
- Email-code sign-in, 4-step profile set-up, LinkedIn-style photo editor (move, zoom, straighten, rotate)
- Global / National / Age leaderboards (top 10 + your place), vote pages, free member vote with message
- Vote requests (3 a day), notifications, profile, settings, admin panel, draft rules

## Next
1. **Payments**: Stripe (cards, Apple Pay, Google Pay) for £0.99 votes; local currencies (US$/C$0.99 fixed); one-vote check per email/card.
   Needs: UK company formed, Stripe account, solicitor check of paid voting rules.
2. **Supabase Pro** (stops the free-plan pausing, adds daily backups).

## Scheduled after payments + Supabase Pro (launch)
- **Personalised LinkedIn banners and post images** for every member: their name, photo and their own vote link
  (`spoty.club/v/<handle>`), generated on demand from the certificate generator (`tools/certificates`).
  Shown on Get votes and in the launch email. Replaces the generic "I'm going for SPOTY 2027" images.
- Personalised member certificate and navy insignia download.
- Launch email to the waitlist.
