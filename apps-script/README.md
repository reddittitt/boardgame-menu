# Game Day sheet

The Game Day page on bgquick.com is a static page. RSVPs and food sign-ups are saved in a Google Sheet that belongs to you. A short script in that sheet is the only backend. You do not need Cloudflare or a server. You do not need a token for RSVPs, food, tables, or votes. Importing a shelf from BoardGameGeek is the one exception. That token stays in the script's properties, not in this repository.

The page does not show a street address. Before someone RSVPs it says “Location shared after you RSVP”. After they RSVP on their own phone or computer it says “CRPC”.

Anyone with the page can see family names and how many adults and kids are coming. The page has no phone or email fields, and the script rejects those if someone tries to send them.

## 1. Make the spreadsheet

1. Open [Google Sheets](https://sheets.google.com) while you are signed in to the Google account that should own the RSVPs.
2. Create a blank spreadsheet.
3. Name it `BGQuick Game Day`.
4. Leave the grid empty. The script adds four tabs, `RSVPs`, `Food`, `Tables`, and `Votes`, the first time someone uses the page. You can ignore or delete the original `Sheet1` tab. Do not rename `RSVPs`, `Food`, `Tables`, or `Votes`, and do not edit the header row the script writes.

Keep this spreadsheet private. Do not turn on link sharing. People RSVP through the website, not by opening the spreadsheet.

## 2. Add the script

1. In the spreadsheet, choose **Extensions → Apps Script**.
2. If the editor shows a sample function, select all of that text and delete it.
3. Open `apps-script/gameday.gs` from the bgquick.com project and copy the whole file.
4. Paste it into the Apps Script editor.
5. Click the save icon (or Ctrl+S / Command+S). The project name can stay as “Untitled project” or you can name it `BGQuick Game Day`.

## 3. Deploy the web app

1. Click **Deploy → New deployment**.
2. Next to “Select type”, click the gear and choose **Web app**.
3. Description: `Game Day`.
4. **Execute as:** Me (your Google account).
5. **Who has access:** Anyone.
   Choose **Anyone**, not “Anyone with a Google account”. If people have to sign in, the website cannot save an RSVP.
6. Click **Deploy**.
7. Google asks you to authorize the script. Choose your account, then **Allow**. If you see “Google hasn’t verified this app”, choose **Advanced**, then the link that says continue to the script. The script only reads and writes this spreadsheet.
8. Copy the **Web app URL**. It ends in `/exec`. The URL that ends in `/dev` is the wrong one.

That `/exec` URL is not a secret. It is fine that it is visible in the website’s data file. It does not let people open the spreadsheet.

## 4. Check the deployment

Paste the `/exec` URL into a browser and add `?event=2026-11-21` on the end. You should see text like:

`{"ok":true,"eventId":"2026-11-21","rsvps":[],"food":[],"tables":[]}`

If you see a Google sign-in page, the access was not set to **Anyone**. Deploy a new version (step 6) and set **Who has access** to **Anyone**.

## 5. Turn RSVPs on

The website reads the URL from `data/game-days.json`. Until `endpoint` is filled in, the page says “RSVPs aren't open yet.”

1. Open `data/game-days.json`.
2. Replace the empty endpoint with your URL, including the quotes:

   `"endpoint": "https://script.google.com/macros/s/PASTE_THE_LONG_ID/exec"`

3. Save the file and publish it to the `main` branch of the website (GitHub Pages serves that branch).

Reload the Game Day page. The RSVP form should replace “RSVPs aren't open yet.”

## 6. When you change the script later

1. Edit the script in Apps Script and save.
2. Click **Deploy → Manage deployments**.
3. Click the pencil on the Game Day deployment.
4. Under Version, choose **New version**.
5. Click **Deploy**.

The `/exec` URL stays the same. You do not need to change `data/game-days.json` again.

To put the Game Day votes script live, use these clicks. Do this once, after the change is on the `main` branch. It takes about 5 minutes. The `/exec` URL stays the same, and `data/game-days.json` needs no change.

1. On GitHub, open `apps-script/gameday.gs` on the `main` branch of `reddittitt/boardgame-menu`, click **Raw** (or the copy icon), and copy the entire file.
2. Open the private **BGQuick Game Day** spreadsheet while signed in to the Google account that owns it. Choose **Extensions → Apps Script**.
3. In the editor's left sidebar, click the existing script file (usually `Code.gs`). Select all (Ctrl+A or Cmd+A), delete, paste the copied file, and click the save icon (or Ctrl+S / Cmd+S). Do **not** add a second file; two copies of the same functions would break the script.
4. Click **Deploy → Manage deployments**. Click the **pencil (Edit)** icon next to the existing **Web app** deployment. Do **not** choose **New deployment**; that makes a new URL.
5. In the dialog, open the **Version** dropdown and choose **New version**. Add the description `Game Day votes`. Keep **Execute as: Me** and **Who has access: Anyone** as they are. Click **Deploy**, then **Done**.
6. If Google shows an authorization screen, choose the account, then **Advanced**, **Go to … (unsafe)**, **Allow**. This version adds no new permissions, so this usually doesn't appear.
7. Check the deployment is the same: in **Manage deployments** the Web app URL should still end in the same characters as the `endpoint` in `data/game-days.json`. Then open `<that URL>?event=2026-12-19&view=votes` in a browser. Expect `{"ok":true,"eventId":"2026-12-19","votes":[],"open":true,"closesAt":"2026-12-19T14:00","closesLabel":"2:00 PM ET"}`. If it shows no `votes` field, the new version wasn't deployed: repeat from step 4. Also open `<that URL>?event=2026-12-19` and expect the usual RSVP data with no `votes`.
8. Don't edit the new `Votes` tab or its header row. Keep the spreadsheet private (no link sharing). Cody should **not** vote for testing. The first real vote comes after the voting page is live.

## Dates, time, and food quantities

Those live in `data/game-days.json`, not in the spreadsheet.

- `dates` is the list of Saturdays. It is usually the 4th Saturday. Change a date when that Saturday is a bad fit. Add 2027 dates the same way: `id` and `date` are both `YYYY-MM-DD`.
- `timeLabel` is the hours. Game Day is 3:00–9:00 PM.
- Food suggestions grow with the RSVPs. Each child counts as `kidWeight` of an adult (`0.5` is half). A Maybe counts as `maybeWeight` (`0.5`). The suggestion is the headcount divided by that item’s `every`, times `amount`, rounded up. Drinks use `every: 1` and `amount: 2`, so the page can say “about 2 per person, so ~30 cans”. Snacks use `every: 15` and `amount: 4`, so 15 people means “4 bags for 15 people”.
- To preview which date the page would pick, open the Game Day page with `?on=YYYY-MM-DD` on the end.

The script stores at most 40 RSVP, food, and table updates per date every 10 minutes, so a stuck button cannot fill the sheet. Votes use a separate limit, described below. A family can change their own RSVP from the same phone or computer. That device keeps a private edit key in its browser. The public list never includes that key.

## Tables

People can nominate a table (game, start time, seat count, host name, and experience), join an open table until it is full, or leave a table they joined. Experience is one of `new`, `played`, or `teach`. Seat limits are checked inside the script lock so two people cannot take the last seat. Post bodies use `op` values `nominate`, `join`, and `leave`. After you change the script, deploy a new web app version (step 6).

## Votes

Anyone with the link can vote. There are no accounts and no code word. The script adds a `Votes` tab the first time someone votes or the votes view is read. Do not rename `Votes` or edit its header row. Sheets turns a `YYYY-MM-DD` event id into a date under the automatic number format, so ids, edit keys, and the vote timestamp are read back through `cellText` and `cellStamp` instead of `String(cell)`.

A vote is a first name (up to 24 characters) and a list of game slugs, in the order the voter tapped them. Game Day allows 1 to 8 slugs. The vacation picker date `2027-01-18` allows 1 to 100. Every other date stays at 8. The same phone or computer has one row per event, using the same private edit key as RSVPs. That key is never returned. Two people cannot use the same first name for one event (capitalization does not matter); the second person is asked to add a last initial. The same device can change its own name. An event holds at most 40 voters. A later update from someone who already voted still works when the list is full.

Reads use `GET ?event=YYYY-MM-DD&view=votes`. That response is votes only. The normal `?event=` snapshot does not include votes, so older pages keep working. Writes use `op` values `vote` and `unvote`.

Voting closes at 2:00 PM ET on the game day, one hour before the 3:00 PM start. After that, votes cannot be saved or cleared, and the votes view reports that voting is closed. The close time is computed in America/New_York inside the script. It does not depend on the Apps Script project's time zone. If the start time ever changes, update `VOTE_START_HOUR_ET` in `apps-script/gameday.gs` and `timeLabel` in `data/game-days.json` together.

The script does not know which dates are real game days. That list is in `data/game-days.json`. It rejects a vote for a date more than 45 days after today in Eastern Time, and it caps each event at 40 voters. Those two checks are what stop junk rows under invented dates. `2027-01-18` is the vacation picker, not a Game Day. On December 4, 2026 that date is exactly 45 days out, and the script allows the horizon day, so votes for it are open. Voting still closes at 2:00 PM ET on January 18, 2027.

Votes have their own limit of 120 writes per 10 minutes per game day. They do not use the 40-update RSVP limit, and RSVPs do not use the vote limit.

Keep the spreadsheet private. Do not turn on link sharing. Nothing about the sheet's address belongs in the website.

## BGG import

My shelf can read a public BoardGameGeek collection of owned base games. The website sends only the username, and only for that request. The script returns game ids and names. It does not store the username.

This is optional. Until the steps below are done, My shelf says importing from BoardGameGeek isn't switched on yet. RSVPs, food, tables, and votes keep working either way.

1. Open the Apps Script project for the Game Day sheet. Go to **Project Settings** (the gear) and open **Script properties**. Add a property named `BGG_API_TOKEN`. Paste the BoardGameGeek application token as the value. Do not put that value in the website, this repository, or a screenshot.
2. Copy `apps-script/gameday.gs` from the `main` branch and paste it over the script, the same way as a Game Day update. Save.
3. In the editor, choose the function `authorizeExternalRequests` and click **Run**. Google asks for permission to connect to an external service. Allow it. The function only returns `ok`. It does not call BoardGameGeek. You only need to run it once, the first time this version is saved.
4. Click **Deploy → Manage deployments**, edit the existing web app, choose **New version**, and deploy. Do not create a new deployment. The `/exec` URL stays the same.
5. Paste `docs/accounts/firestore.rules` into Firestore rules and publish it. That raises the shelf's extra-game cap from 40 to 200. Until you publish it, a large import cannot be saved.

BoardGameGeek asks for about 5 seconds between requests. The script keeps a result for 15 minutes, limits each username to 12 lookups per 10 minutes, and limits everyone together to 40 per 10 minutes and 200 per 6 hours. Apps Script's free UrlFetch quota is 20,000 calls a day, which is far above 200 calls per 6 hours.

Collection data is from BoardGameGeek. The page says so next to the import. The script reads ids and names only and does not change them, aside from trimming a name that is too long to show.
