# Story Tellers

Story Tellers is a native Android voice notebook. This repo starts with the email-auth integration, not user content or deployment secrets.

## Authentication

- Android uses Supabase Auth for email/password accounts. Only a Supabase publishable API key is used on-device. Passwords go directly to Supabase.
- The notebook backend verifies Supabase sessions using the project's Auth user endpoint before issuing a short-lived app session. Accounts are scoped by the Supabase project and verified user ID, not by email.
- Existing ChatGPT notebooks still open with the original sign-in. This integration does not move recordings or projects to a different database or auto-link accounts by email.
- User records, audio, covers, and AI credentials are not included in this repository.

## Setup

1. Enable email/password authentication and keep email confirmation on.
2. Under Authentication → URL Configuration, allow the Android confirmation redirect: `https://first-telling.doubledonweezy.chatgpt.site/mobile/email-confirmed`.
3. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before inviting people outside the Supabase project team. The default sender is for team testing.
4. The native source reads a project URL and publishable key in `EmailAuth.java`. Configure the same project URL and publishable key for the backend as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Never use a service-role key on a device.

This setup changes who authenticates new Android accounts, not where story content is stored.
