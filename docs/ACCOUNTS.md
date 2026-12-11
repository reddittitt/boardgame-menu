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

## Shelves

Approved friends can open Shelves at `#/shelves` and keep a list of games they own. Anyone else sees a short note instead of the lists.

A shelf is one Firestore document, `shelves/{uid}`, written only by that person.

- `firstName` is the name friends see. It is the first name on that person's allowlist entry, or, if that was left blank, the first name on their profile.
- `owned` is the BoardGameGeek ids of base games in the BGQuick catalog. The site keeps at most 1,000. The rules cap the list at 1,500.
- `custom` is games that are not in the catalog, as plain text. At most 200 names, each 1 to 60 characters.
- `createdAt` and `updatedAt` are server timestamps.

The document stores no email, no user id field, no BoardGameGeek username, no photo, and no notes. Approved friends see each other's first name and games. They do not see emails or BoardGameGeek usernames. Those first names appear on Shelves and Gift lists.

My shelf can import owned base games from a BoardGameGeek collection. The username is used only for that request. It is not saved or shown. The preview counts games, and nothing is written until Save. Add keeps the current shelf. Replace asks before it removes games that were added by hand.

Whose games, Game Night, the picker, and Play Tonight keep using the static owner lists. Saving a shelf does not change that data.

## Lent to

On My shelf, that person can keep a lent-to list. It is a private note of where a game went. It is not a request, and a friend looking at the shelf does not see it.

The list is one Firestore document, `loans/{uid}`. Only that signed-in person can read or write it. There is no list, so one friend cannot open another's document. The website never ships this data as a file, and it is not stored in the browser.

- `items` is a map of at most 200 games. The key is the catalog id, or the custom name when that name can be stored as a map key
- `borrowerName` is a first name, checked with the same rules as a shelf. It is not an email and not a BoardGameGeek username
- `lentAt` is the date, `YYYY-MM-DD`
- `createdAt` is the server time, set once
- `updatedAt` is the server time

A first name on a loan is not stored on `shelves/{uid}`, because approved friends can read every shelf. Games that are not owned stay off the shelf, and the site will not put them on this list.

The My loans card shows a LENT tag, the game, and the first name. Returned and Cancel each clear that entry. On your own tiles, a game is marked Available or On loan. A friend's view of a shelf stays the tile grid, with no loan tag and no first name from this list.

Cody pastes `docs/accounts/firestore.rules` into the Firebase console for project `bgquick-5b632` before the list will save. The website cannot publish rules.

Opening Shelves reads the collection once, at most 50 documents, about one read per friend. The page keeps that result in memory for five minutes. Refresh reads again. There is no live listener, and shelf data is not stored in the browser.

A trade board could later be its own collection, `trades/{autoId}` with `ownerUid`. The group play log is `groupPlays/{playId}`, described below. Gift lists are their own documents, described below. The `shelves` document could later gain `wishlist` and `forTrade` arrays by extending the `hasOnly` list in the rules.

## Gift lists

Approved friends can open Gift lists at `#/gifts` and keep one list of wishes. Anyone else sees a short note instead of the lists. `#/gifts/{uid}` opens one person's list.

A list is one Firestore document, `giftLists/{uid}`, written only by that person.

- `firstName` is the name friends see. It uses the same rule as a shelf.
- `items` is a map of wishes, keyed by item id. A catalog wish stores a BoardGameGeek id and a slug. A custom wish stores a free-text name. An optional note is part of the wish. The site keeps at most 200 wishes. Notes stay short and cannot contain an email address.
- `createdAt` and `updatedAt` are server timestamps.

The list document stores no email, no claim, and no BoardGameGeek username. Claims live in `giftClaims/{listUid}/items/{itemId}`. A friend who is not the owner may read those claims and create one claim per item. The first claim wins. That friend can delete their own claim. Other friends see that the item was claimed, not who claimed it. The owner's page does not read the claims collection.

Opening Gift lists reads at most 50 list documents. It also reads shelf documents to learn a friend's first name when that friend has not made a list. It reads claims only while a friend is looking at someone else's list. Nothing from another person's list is stored in the browser.

Cody publishes `docs/accounts/firestore.rules` in the Firebase console (project `bgquick-5b632`) before claims will save. The website cannot publish rules.

## Stats

Approved friends can open Stats at `#/stats`. Anyone else sees a short note instead of the charts. The link is shown only after approval.

The collection charts use the catalog already on the page, plus `data/group-ratings.json`. They include no prices and no play counts. Preordered games stay out of those totals. The page says how many are preordered on their own line. The Group / My games toggle matches All Games. Group is the default. `#/stats?collection=mine` opens My games.

Play counts and prices are a separate Firestore document, `stats/{uid}`. Only that signed-in person can read or write it. There is no list, so one friend cannot open another's document. The website never ships this data as a file.

- `asOf` is the date of the import
- `plays` holds play counts and last-played dates. It stores no player names and no locations
- `spend` holds a price and an acquired date per purchase. Prices exclude shipping and tax. It stores no store names and no order numbers
- `createdAt` is the server time, set once
- `updatedAt` is the server time

A missing play row means that owned game has no logged plays. Those games are the shelf of shame. A missing rating is a different list, Not rated yet.

Opening Stats reads that one document once. The page keeps the result in memory for five minutes. Refresh reads again. There is no live listener. Play and price data is not stored in the browser.

Import is a file the person chooses on the Stats page. The browser checks the shape, then asks before it writes. Saving replaces the previous document. Saved appears only after the write is read back and matches. Remove deletes that document after a confirm.

Plays logged on base Moonrakers count toward Moonrakers: Titan Edition. The page applies that when it imports.

Cody publishes the rules, then imports a file named `stats-import.json` from the Stats page. Until the rules are published, the page says stats aren't switched on yet.

1. Paste `docs/accounts/firestore.rules` into Firestore, then Rules, then Publish.
2. Sign in and open Stats.
3. Choose Import my plays and prices, pick `stats-import.json`, check the counts, and save.
4. Do not commit that file, email it to a public list, or paste a token into chat.
5. Do not enable Cloud Functions, Cloud Storage, or the Blaze plan.

## Vote pages

The site owner can build a game-night vote page at `#/vote-builder`. That address is not in the menu. Friends open the share link without signing in. The page is one Firestore document, `voteEvents/night-YYYY-MM-DD`, in the default database. The date in the id is the vote date, so there is one page per date. There is no delete. Closing a page sets `closed` to true. Deleting the document would leave its votes in the Apps Script sheet.

Guests read that one document by its exact id. They do not sign in and they do not load the Firebase client. Nobody else can list the pages. Only an approved allowlist entry with `owner` set to true can create or edit one.

- `eventId` is the vote date, `YYYY-MM-DD`. It matches the document id and does not change after the page is created.
- `title` is 1 to 40 characters. Letters, digits, spaces, and `. , ! & : ( ) ' -` are allowed. The form starts as "Game Night".
- `picksMax` is how many games one person can heart, from 1 to 8.
- `slugs` is the frozen list of games, from 1 to 400. Guests use this list. They do not rebuild it from the filters, so a later catalog change does not add games.
- `criteria`, `added`, and `removed` remember how the list was built. They are optional.
- `closed` is the manual close.
- `closesAt` is optional. It is an earlier Eastern Time close, `YYYY-MM-DDTHH:mm`.
- `createdAt` and `updatedAt` are server timestamps.

A page the repo already ships (the vacation picker, and the Sunday game night saved in `data/picker-vote.json`) is not stored here. Those stay in the repo.

What the builder can do without an Apps Script change:

| Wanted | What the builder does |
| --- | --- |
| Many pages | One page per date. A date already used by a Firestore page, a Game Day, the vacation date, or the Sunday game night is refused. |
| Two pages on one date | Refused. The form names the next free date. |
| Date range | Today through today plus 45 days, Eastern Time. |
| Hearts per person | 1 to 8. More than 8 would need a per-date line in `VOTE_PICK_CAPS` and a script deploy, so the form does not offer it. |
| Close time | The server closes the page at 2:00 PM ET on the date. The form can close it earlier. A later close would also move Game Day, so the form does not offer it. |
| Manual close | `closed: true` shows "Voting has closed." and blocks Save. Results stay readable. Reopen works only while the server window is still open. |
| Voter cap | 40 people per page. The form says so. The cap is fixed. |

An earlier close is enforced in the browser. Someone determined can still send a vote to the server until 2:00 PM ET.

Cody publishes the rules, then marks his own allowlist document as the owner. The Apps Script does not change.

1. Firebase console, Firestore Database, Rules. Paste the full text of `docs/accounts/firestore.rules` and press Publish. Do not use Test mode. This only adds `voteEvents`. Every existing rule is unchanged. It is safe to publish before or after the site update.
2. Firebase console, Firestore Database, Data, `allowlist`, the document whose id is the sign-in email in lowercase. Add field `owner`, type boolean, value true. The account must already be approved.
3. Nothing to paste or redeploy in Apps Script.
4. Open `https://bgquick.com/#/vote-builder`, sign in from the account button, and build a page.

## Admin tasks

`docs/accounts/firestore.rules` is a copy. The Firebase console is the source of truth. Paste that file into Firestore rules and publish it before sign-in can succeed. Until those rules are published, the dialog says sign-in isn't switched on yet. The rest of the site is unchanged.

1. Paste `docs/accounts/firestore.rules` into Firestore, then Rules, then Publish.
2. Add a person by creating an allowlist document. The document id is their email in lowercase. Set `approved` to true. `firstName` is optional.
3. Open Authentication, then Users, to see who has signed in and may be waiting.
4. To revoke access, set `approved` to false, or disable the account in Authentication.
5. To allow vote pages, set `owner` to true on the owner's own allowlist document. Only the console can write that flag. The website cannot grant it.

Shelves uses the same rules file. Until it is published, Shelves says it isn't switched on yet.

1. Paste `docs/accounts/firestore.rules` into Firestore, then Rules, then Publish, before friends open Shelves.
2. On each friend's allowlist document, set `firstName` to the name that should appear on their shelf.
3. Open Shelves and use "Start from my Whose games list" to copy the static list onto your own shelf. Remove any game that should not stay.
4. Ask friends to sign in and fill in their shelves.

## Group play log

Approved friends can open Your plays at `#/plays`. Anyone else sees a short note instead of the log. The menu bar does not gain a new item while `BGQ_HIDE_ACCOUNT_NAV` is set. Game Day shows the plays whose `eventId` matches that night, and the account dialog links to the log after approval.

A play is one Firestore document, `groupPlays/{playId}`. Any approved friend can read the log. Only the author can create, update, or delete a play. The website reads at most 100 documents. There is no live listener, and play data is not stored in the browser or shipped as a file. `stats/{uid}` stays private to its owner and is not used for this log.

- `name` is the game, from the catalog or a short custom name
- `playedOn` is the date, `YYYY-MM-DD`
- `players` is a list of at most 12 people. Each `name` is a first name, checked with the same rules as a shelf. An optional `score` is an integer. An optional `winner` flag marks who won
- `slug` and `bggId` are set when the game is in the catalog. The cover is catalog art already on the site
- `durationMinutes` is optional
- `eventId` is optional. When it matches a date in `data/game-days.json`, Game Day shows the card under that night
- `createdBy` is the author's own account id. The page does not show it
- `createdAt` and `updatedAt` are server timestamps

The document stores no email, no guest name, and no BoardGameGeek username.

Cody pastes `docs/accounts/firestore.rules` into the Firebase console for project `bgquick-5b632` before plays will save. The website cannot publish rules.

## Spark plan

Use only Authentication and Firestore. Do not enable Cloud Functions, Storage, Phone auth, Blaze billing, App Check, Analytics, or any other Firebase product. This project stays on the free Spark plan.

## Web config

The values in `auth-config.mjs` are the public Firebase web config. They are not secrets. Do not add a service account, a private key, or an admin token to this repository.

Firebase docs: [Get started with Firebase Authentication on Websites](https://firebase.google.com/docs/auth/web/start) and [Get started with Cloud Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started).
