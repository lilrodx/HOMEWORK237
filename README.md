# HomeWork237

Find work · Find a home · Cameroon.

HomeWork237 helps young Cameroonians find paid work and find a real home — in one place, at a fair price, without being cheated.

> "I'm Marc Rodney, a first-year software student at Saint Louis University Institute, and I built HomeWork237 so no young person gets cheated out of a job or a home."

## What is in this repository

`index.html` is a **static showcase copy** of the current HomeWork237 website. It mirrors the live site:

- The landing page (Home / About / Contact) with the founder story and a live-looking feed
- Login and sign-up with the three account types: job seeker, employer, landlord
- The three dashboards — job seeker, employer, landlord — each with Home, Profile, Messages and Menu tabs
- Light and dark themes, with just a touch of the Cameroon flag colours (green, red, yellow)
- The official logo: two hands holding a house, with a briefcase in the centre
- Posting jobs and houses with a photo from your gallery, status **Available → Reserved → Taken**
- Requirements & Conditions on every job (national ID card and clean-record checks), profiles with ratings and reviews
- Edit and delete features: delete your own posts, withdraw an application, delete a message you sent, remove saved listings, delete or replace a post's photo — every delete asks for confirmation first
- The founder admin view (sign in with the founder account) with every table, CSV downloads, a full JSON export, and delete buttons

## Honest status

**The fully functional version of HomeWork237 — real accounts, a real database, saved posts, photos and messages — lives in Muse for now.** That is the version people actually use.

This GitHub copy is for **showcasing the project and keeping the code**. In this static copy:

- The listings you see are **examples**, not real posts.
- Anything you do here (sign up, post, delete) is saved **only in your own browser** (localStorage) — there is no server and no database behind this file, and nobody else can see it.
- Phone numbers, prices and names in the examples are illustrative.

## What comes next

- Public hosting with the real database behind it, so anyone can open HomeWork237 from a link
- A domain name
- Google sign-in (the live MVP uses email + password accounts)
- Then a mobile app

## How to view the showcase

Open `index.html` in any browser, or serve this folder with any static host (for example GitHub Pages).

Tip: to preview the founder admin view in this showcase, create an account or log in with the founder email `marcrodneyxx@gmail.com` — the Menu tab then shows **Founder admin — all data**.
