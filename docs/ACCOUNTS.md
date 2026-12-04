# Accounts

BGQuick sign-in uses Firebase Authentication and Cloud Firestore on the Spark plan. The site stays fully usable without an account. An account is only for friends who have been approved.

## How sign-in works

Someone can continue with Google, or use an email and a password. Google opens in a popup. An email account has to verify that address before approval counts. The site then reads that person's own allowlist document. Once approved, they can save a first name on their profile. Nothing else on the site asks for a sign-in.

The browser keeps the session with Firebase's default local persistence. After a successful sign-in, a flag in local storage (`bgq-auth-hint`, the value `1`) lets the next visit load the SDK when the page is idle. The flag is not an email, a name, or a user id. Signing out removes it.

The Firebase SDK is loaded from `www.gstatic.com` only for that idle restore, or when the person opens the account dialog. Signed-out visitors do not download it.

## Data model

Firestore database `(default)`.

`allowlist/{emailLowercase}` is created in the Firebase console. The website never writes it.

- `approved` is true or false
- `firstName` is an optional string that pre-fills the profile

The website reads only the signed-in person's own allowlist document, and only after the email is verified.

`users/{uid}` is written by the signed-in, approved person.

- `firstName` is 1 to 24 characters
- `createdAt` is the server time, set once
- `updatedAt` is the server time

The profile stores no email, no user id field, no BoardGameGeek username, and no photo.

## Admin tasks

`docs/accounts/firestore.rules` is a copy. The Firebase console is the source of truth. Paste that file into Firestore rules and publish it before sign-in can succeed. Until those rules are published, the dialog says sign-in isn't switched on yet. The rest of the site is unchanged.

1. Paste `docs/accounts/firestore.rules` into Firestore, then Rules, then Publish.
2. Add a person by creating an allowlist document. The document id is their email in lowercase. Set `approved` to true. `firstName` is optional.
3. Open Authentication, then Users, to see who has signed in and may be waiting.
4. To revoke access, set `approved` to false, or disable the account in Authentication.

## Spark plan

Use only Authentication and Firestore. Do not enable Cloud Functions, Storage, Phone auth, Blaze billing, App Check, Analytics, or any other Firebase product. This project stays on the free Spark plan.

## Web config

The values in `auth-config.mjs` are the public Firebase web config. They are not secrets. Do not add a service account, a private key, or an admin token to this repository.

Firebase docs: [Get started with Firebase Authentication on Websites](https://firebase.google.com/docs/auth/web/start) and [Get started with Cloud Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started).
