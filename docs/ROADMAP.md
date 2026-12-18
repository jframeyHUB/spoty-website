# SPOTY build roadmap

## Done (app branch)
- Email-code sign-in, 4-step profile set-up, LinkedIn-style photo editor (move, zoom, straighten, rotate)
- Global / National / Age leaderboards (top 10 + your place), vote pages, free member votes with message (unlimited, one per member per year)
- Vote requests (3 a day), notifications, profile, settings, admin panel, draft rules

## Next
1. **Free public voting** (no profile needed): enter email on the vote page, Turnstile check, confirm link by email, vote counts (kind 'public_free', one per email per member per season). Same fake-email defences as the waitlist.
   Needs: Resend Pro before launch (free plan is 100 emails a day).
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
