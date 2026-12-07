# Trading Hub setup guide

## 1. Upload the files to GitHub

Put these in the **root** of your repository, keeping the same folder layout:

```
index.html
manifest.json
sw.js
icon-192.png
icon-512.png
scripts/check-signals.mjs
.github/workflows/signal-alerts.yml
```

`app.js` and `style.css` are not used by `index.html` (everything is inside it), so you can delete them.
On github.com choose **Add file > Upload files**. For the two folders, use **Add file > Create new file** and type the
path (for example `.github/workflows/signal-alerts.yml`) in the name box, then paste the file's contents.

## 2. Alerts while the site is open (nothing to install)

Log in, open **Signal AI**, set the level (default 54), tap **Turn on alerts** and allow notifications.
You get a notification, sound and vibration when Over 4 or Under 5 reaches the level on any market.
This works while the site stays open in your browser, even if you switch to another app.
Phones can freeze a background tab after a while, so for reliable alerts use step 3 as well.

## 3. Alerts when the site is closed (GitHub + ntfy)

GitHub checks all markets every 5 minutes and sends the alert to your phone through the free ntfy app.

1. Install the **ntfy** app (Android or iPhone) and subscribe to a topic name that is long and random,
   for example `trading-hub-k8f2x9q7wz41` (anyone who knows the name can read it, so make it hard to guess).
2. In your repository open **Settings > Secrets and variables > Actions > New repository secret**.
   Name: `NTFY_TOPIC`. Value: your topic name.
3. Optional: under the **Variables** tab add `SITE_URL` with your site address, so tapping the alert opens it.
4. Open the **Actions** tab, choose **Signal alerts**, press **Run workflow** and tick **test**.
   Your phone should buzz within a few seconds.

To change the level, edit `THRESHOLD: "54"` in `signal-alerts.yml`.

Good to know:
- GitHub can delay scheduled runs by a few minutes at busy times.
- GitHub pauses scheduled workflows after 60 days with no activity in the repository. Re-enable it in the Actions tab if that happens.
- Public repositories run Actions for free. Private ones have a monthly limit that this schedule would use up.
- You are only alerted again for the same market after it drops 1 point below your level.

## 4. Install as an app

Open the site's menu and tap **Install as an app** (iPhone: Share in Safari, then Add to Home Screen).
