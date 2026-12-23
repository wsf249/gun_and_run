# The game on GitHub Pages

Every push to `main` builds the game and puts it on `https://<user>.github.io/<repository>/` ([`github-pages.yml`](.github/workflows/github-pages.yml)). Nothing has to be configured for another repository name: the workflow asks Pages for the address and passes it to the build (`--base`, and `SITE_URL` for the picture of shared links). A plain `npm run build` uses relative paths and works in any folder of any static host.

## Set up once

1. **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**.
2. Push to `main`, or start **Actions → Deploy GitHub Pages → Run workflow**.
3. When it is green, **Settings → Pages** shows the address.

If the default branch isn't called `main`, change it in the workflow.

## How players get a new version

The game keeps itself on the player's device with a service worker ([`offline/sw.js`](offline/sw.js)), so it starts without a connection and doesn't change under anyone's thumb:

- **First visit:** plays from the network. A few seconds in, all files are fetched in the background (1.5 MB in all).
- **After a deployment:** the next launch still starts the version it has and fetches the new one in the background. The launch after that switches to it before anything is drawn. So **a player sees a new version at the second launch after it went online**; to see it yourself, open the page, wait ten seconds and reload.
- **All or nothing:** every file is checked against the build's checksums. Half a deployment, or a lost connection, leaves the old version in place, and the next launch tries again.
- **Another tab** in the middle of a run finishes the run first and changes over at the next screen.
- Only the caches of this game in this folder are ever deleted. A visitor who still knows the site from before it had a service worker simply gets the new page.

**Never delete `sw.js` from the site** or move the game away without a replacement: players who have the old one would keep it. To take the game offline for good, publish an `sw.js` that deletes its caches and unregisters itself.

## Try it before pushing

```bash
npm run build && npm run preview   # the build, at the address it prints
npm run smoke                      # includes: offline, a new version, a failed download
```

The service worker needs `https` or `localhost`, and stays away inside frames.

## If something fails

- **404, or an empty page:** the address must include `/<repository>/`; look at the last run under **Actions**.
- **Deploy fails with `Failed to create deployment (status: 404)`:** the source isn't set to GitHub Actions (step 1); or the repository is private on a free account, where Pages needs a public one; or an organization forbids it.
- **Asked for permissions the first time:** **Settings → Actions → General → Workflow permissions**.
