# SPOTY build roadmap

## Done (app branch)
- Email-code sign-in, 4-step profile set-up, LinkedIn-style photo editor (move, zoom, straighten, rotate)
- Global / National / Age leaderboards (top 10 + your place), vote pages, free member votes with message (unlimited, one per member per year)
- Vote requests (3 a day), notifications, profile, settings, admin panel, draft rules
- Free public voting (no profile): first name + email + human check, "Confirm your vote" email, one vote per email per member per season (migration 0006)
- Vote QR code on Get votes and your own vote page, with a downloadable branded QR card

## Next
1. **Resend Pro** before launch: the free plan sends 100 emails a day, and every public vote is one email.
2. **Supabase Pro** (stops the free-plan pausing, adds daily backups).

## Scheduled after free public voting + Supabase Pro (launch)
- **Personalised LinkedIn banners and post images** for every member: their name, photo and their own vote link
  (`spoty.club/v/<handle>`), generated on demand from the certificate generator (`tools/certificates`).
  Shown on Get votes and in the launch email. Replaces the generic "I'm going for SPOTY 2027" images.
- Personalised member certificate and navy insignia download.
- Launch email to the waitlist.

## On hold (decided 18 Dec 2026)
- **Voting is free.** No paid votes. Feedback was that 99p votes looked like a pay-to-win popularity contest.
- **Premium profile features** (and any other revenue: sponsors, employer/team packages) held until the member base is bigger.
