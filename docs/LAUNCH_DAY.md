# Launch day: deploying pnllens.com on a DigitalOcean Linux server

This is the complete, step-by-step guide to putting PnL Lens live on one DigitalOcean Droplet (an Ubuntu 24.04 Linux
server), behind Cloudflare, for the **waitlist launch**:

- The whole site is live, but **sign-in and payments are not open yet.**
- Visitors see **"Login coming soon"** (on `/login`, where "Sign in", "Get started" and "Analyse my trades" lead) and
  **"Payments coming soon"** on every plan card. Each has an **I'm interested** button and an optional "email me when it
  opens" box. Counts and emails are in **Admin → Product → Launch interest**.
- The owner and testers on an allow-list can still sign in at `https://pnllens.com/login?invite=1` and use everything.

Background detail: `docs/DEPLOYMENT_VM.md` (server design), `docs/RUNBOOK.md` (day-to-day operations),
`docs/ENVIRONMENT.md` (every setting), `docs/GO_LIVE_CHECKLIST.md` (the longer list).

**How to read the commands.** Lines in boxes are typed into a terminal. `you@mac$` = the Terminal app on your Mac.
`root@server#` = the server, logged in as root. `deploy@server$` = the server, logged in as the `deploy` user.
Replace anything in `<angle brackets>` (for example `<droplet-ip>`) with your own value, without the brackets.

**Time needed:** about 2 hours tonight (Part A), about 2 hours on launch day (Part B). DNS can take a few hours to
switch, which is why it is the very first step.

**Have a password manager open** (1Password, Bitwarden, Apple Passwords). You will save about 10 secrets in it. Losing
some of them (the `.env` file in particular) means stored files and backups can never be read again.

---

## Part A: tonight

### A1. Cloudflare: put the domain on Cloudflare (10 min + waiting)

1. Go to https://dash.cloudflare.com and create a free account (or sign in).
2. Click **Add a domain** → type `pnllens.com` → **Continue** → choose the **Free** plan → **Continue**.
3. Cloudflare scans the existing DNS records. If it lists old records pointing at an old host, delete them for now
   (you add the right ones in B4). Click **Continue**.
4. Cloudflare shows **two nameservers**, for example `ada.ns.cloudflare.com` and `bob.ns.cloudflare.com`.
5. In another tab, sign in at the company where you bought `pnllens.com` (GoDaddy, Namecheap, Hostinger, …). Open the
   domain's **Nameservers** setting → choose **Custom nameservers** → enter the two Cloudflare nameservers → save.
6. Back in Cloudflare click **Done, check nameservers**. Cloudflare emails you when the domain is **Active**. This takes
   from a few minutes to a few hours. Carry on with the next steps meanwhile.
7. Still in Cloudflare (it works before the domain is active), open the domain and set:
   - **SSL/TLS → Overview → Configure** → **Full (strict)** → Save.
   - **SSL/TLS → Edge Certificates**: **Always Use HTTPS** = On; **Minimum TLS Version** = TLS 1.2.
8. Create the certificate the server will use: **SSL/TLS → Origin Server → Create Certificate**.
   - Private key type: **RSA (2048)**. Hostnames: `pnllens.com` and `*.pnllens.com` (the default). Validity: **15 years**.
   - Click **Create**. You see two text boxes: **Origin Certificate** and **Private Key**.
   - Copy each box completely, from `-----BEGIN …-----` to `-----END …-----`, into your password manager as two
     notes: "pnllens origin.pem" (the certificate) and "pnllens origin.key" (the private key).
   - **The private key is shown only once.** If you lose it, revoke this certificate and create a new one.

### A2. Email sender: Resend (20 min)

You need email even with sign-in closed. An invited person's **first** sign-in is confirmed with an emailed code, and
the server's downtime alerts go out through Resend.

1. Go to https://resend.com and sign up.
2. **Domains → Add Domain** → `pnllens.com` → region **Tokyo (ap-northeast-1)** or the closest offered → **Add**.
3. Resend lists 3–4 DNS records (TXT for SPF, TXT for DKIM, MX for bounces). For each one, in Cloudflare:
   **DNS → Records → Add record** → copy the **Type**, **Name** and **Value** exactly → set **Proxy status = DNS only**
   (grey cloud) → **Save**.
4. In Resend click **Verify DNS Records**. It turns green within minutes once Cloudflare is active.
5. **API Keys → Create API Key** → name `pnl-lens-prod`, permission **Sending access**, domain `pnllens.com` → **Add**.
   Copy the key (starts with `re_`) into your password manager as "Resend API key". It is shown only once.

Google sign-in is optional. Leave it out for launch and the Google button stays hidden.

### A3. Your Mac's SSH key (5 min)

The server accepts only SSH keys, never passwords. Check whether you already have a key:

```
you@mac$ ls ~/.ssh/id_ed25519.pub
```

If it says "No such file", create one (press Enter at every question; you may set a passphrase if you like):

```
you@mac$ ssh-keygen -t ed25519 -C "vsvrpranav9999@gmail.com"
```

Show the public half and copy the whole line (it starts with `ssh-ed25519`):

```
you@mac$ cat ~/.ssh/id_ed25519.pub
```

### A4. DigitalOcean: create the Droplet (15 min)

1. Sign in at https://cloud.digitalocean.com → top right **Create → Droplets**.
2. **Region:** Bangalore (**BLR1**). This keeps Indian traders' data in India.
3. **Image:** OS → **Ubuntu** → **24.04 (LTS) x64**.
4. **Size:** Shared CPU → **Basic** → **Regular** → **4 GB RAM / 2 vCPUs / 80 GB disk** (about $24/month).
   This is enough for the waitlist launch. Resize to 8 GB / 4 vCPUs later, when uploads open to everyone.
5. **Authentication method:** **SSH Key** → **New SSH Key** → paste the line from A3 → name it "my mac" → **Add SSH Key**.
   Make sure it is ticked.
6. Tick **Add improved metrics monitoring and alerting** (free) and **Enable backups** (weekly, about $5/month).
7. **Hostname:** `pnl-lens-prod`. Click **Create Droplet**.
8. After about a minute the Droplet shows an **IPv4 address** such as `139.59.12.34`. Write it down: this is
   `<droplet-ip>` everywhere below.

Test that you can log in (type `yes` when asked about the fingerprint the first time):

```
you@mac$ ssh root@<droplet-ip>
root@server# cat /etc/os-release | head -2       # should say Ubuntu 24.04
root@server# exit
```

### A5. DigitalOcean: firewall (10 min)

DigitalOcean's cloud firewall is the one that counts, because Docker bypasses the server's own firewall.

1. **Networking → Firewalls → Create Firewall**, name `pnl-lens-prod`.
2. **Inbound rules** (delete the default ones first):

   | Type | Protocol | Port | Sources |
   |---|---|---|---|
   | SSH | TCP | 22 | **your own IP only**: open https://ifconfig.me on your Mac and paste the address |
   | HTTP | TCP | 80 | Cloudflare's IPv4 and IPv6 ranges (below) |
   | HTTPS | TCP | 443 | the same Cloudflare ranges |
   | Custom | UDP | 443 | the same Cloudflare ranges |

   Cloudflare's ranges are listed at https://www.cloudflare.com/ips-v4 and https://www.cloudflare.com/ips-v6. Paste
   each line into the **Sources** box (it accepts one per entry).
3. **Outbound rules:** keep the defaults (all TCP, all UDP, ICMP to anywhere).
4. **Apply to Droplets:** `pnl-lens-prod` → **Create Firewall**.

If your home IP changes later (most home connections change now and then) and SSH stops answering, edit the SSH rule
with your new IP.

### A6. DigitalOcean: Spaces bucket for backups (10 min)

1. **Spaces Object Storage → Create a Spaces Bucket** → region **BLR1** → name `pnl-lens-backups` →
   **File listing: Restricted** → **Create**. (Spaces costs about $5/month.)
2. **Spaces Object Storage → Access Keys → Create Access Key** → **Limited access** → bucket `pnl-lens-backups`,
   permission **Read/Write/Delete** → name `pnl-lens-backups` → **Create**.
3. Copy the **Access Key ID** and **Secret Key** into your password manager ("Spaces key"). The secret is shown once.
4. Check that DigitalOcean encrypts Droplet disks at rest (their security documentation). The privacy policy may only
   say "encrypted disk" if this is true.

### A7. Code: Pranav merges the launch PR (Pranav, 10 min)

PRs #1–#48 on `pranav7989/pnl-lens` are stacked on top of each other, and `main` is an ancestor of all of them. One
PR, **the launch PR** (branch `launch` on `voleti-surya/pnl-lens`), contains every one of them plus the launch work.

Pranav:
1. Opens the launch PR, https://github.com/pranav7989/pnl-lens/pull/49, and checks that CI is green. CI runs on the
   fork: https://github.com/voleti-surya/pnl-lens/actions → the newest **ci** run on branch `launch`.
2. Clicks the arrow next to the merge button → **Create a merge commit** → **Confirm merge**. Do not squash: squashing
   would rewrite all the earlier commits.
3. Closes PRs #1–#48 with the comment "Included in the launch PR".

---

## Part B: launch day

### B1. Prepare the server (as root, 10 min)

From your Mac, copy the setup script to the server and run it. You need a copy of the repo on your Mac for this; the
script is `infra/scripts/provision.sh`.

```
you@mac$ cd ~/Desktop/StartUp/pnl-lens        # or wherever your copy of the repo is
you@mac$ scp infra/scripts/provision.sh root@<droplet-ip>:/root/
you@mac$ ssh root@<droplet-ip> 'SWAP_GB=4 bash /root/provision.sh'
```

It prints lines starting with `==>` (packages, docker, deploy user, ssh, firewall, fail2ban, updates, swap, cron) and
ends with `==> done.` It takes about 5 minutes. What it does:
- updates Ubuntu and turns on automatic security updates
- sets the clock to India time (Asia/Kolkata)
- installs Docker and Docker Compose
- creates the user **`deploy`** with your SSH key, and turns off root login and password login
- adds a 4 GB swap file, fail2ban (blocks repeated SSH guessing) and a local firewall
- installs two scheduled jobs: a backup at 03:00 every night and a health check every 5 minutes

**From now on you log in as `deploy`, not root.** Check it:

```
you@mac$ ssh deploy@<droplet-ip>
deploy@server$ docker version --format '{{.Server.Version}}'     # prints a version number such as 29.x
deploy@server$ timedatectl | grep "Time zone"                       # Asia/Kolkata
```

If `docker version` says "permission denied", log out (`exit`) and back in once. The `docker` group only applies to
new logins.

Add a short command `dc` for Docker Compose (used below and in the runbook):

```
deploy@server$ echo "alias dc='docker compose -p pnl-lens --env-file .env -f infra/compose.prod.yml'" >> ~/.bashrc
deploy@server$ source ~/.bashrc
```

### B2. Get the code onto the server (5 min)

The repository is public, so no key is needed to download it.

```
deploy@server$ git clone https://github.com/pranav7989/pnl-lens.git /srv/pnl-lens
deploy@server$ cd /srv/pnl-lens
deploy@server$ git log --oneline -1       # should show the launch PR's merge commit
deploy@server$ ls docs/LAUNCH_DAY.md      # this file must exist; if not, the launch PR is not merged yet
```

### B3. Create the settings file `.env` (20 min)

Every secret is in one file, `/srv/pnl-lens/.env`, readable only by `deploy`. It is never committed to git.

1. Start from the template and let the generator fill in random secrets. Node is not installed on the server, so it
   runs inside Docker:

   ```
   deploy@server$ cd /srv/pnl-lens
   deploy@server$ cp .env.example .env && chmod 600 .env
   deploy@server$ docker run --rm -u "$(id -u):$(id -g)" -v "$PWD:/app" -w /app node:22.23.2-bookworm-slim node infra/scripts/gen-env.mjs
   ```

   It prints `.env: added 17 value(s): POSTGRES_PASSWORD, LENS_APP_PASSWORD, …`. These are the database passwords, the
   session key, the file-encryption key and so on. **Leave them as they are.**

2. Open the file in the `nano` editor:

   ```
   deploy@server$ nano .env
   ```

   Move with the arrow keys. Find each line in the table below and change the value after `=`. Don't put spaces around
   `=`, and don't add quotes. To search in nano: `Ctrl+W`, type the name, Enter.

   | Line | Set it to |
   |---|---|
   | `APP_URL=` | `https://pnllens.com` |
   | `DOMAIN=` | `pnllens.com` |
   | `TLS_MODE=` | `cloudflare` (already set) |
   | `MAIL_DRIVER=` | `resend` (already set) |
   | `MAIL_FROM=` | `PnL Lens <no-reply@pnllens.com>` |
   | `RESEND_API_KEY=` | the `re_…` key from A2 |
   | `SIGNIN_MODE=` | `invite` |
   | `SIGNIN_ALLOWLIST=` | the owner's and testers' emails, comma-separated, no spaces: `owner@gmail.com,tester1@gmail.com,tester2@gmail.com` |
   | `PAYMENTS_MODE=` | `off` |
   | `MARKET_IQ_ACCESS=` | `off` |
   | `PRICING_DEFAULT_COUNTRY=` | `IN` (visitors whose country is unknown see India prices; leave `US` for USD) |
   | `RESTIC_REPOSITORY=` | `s3:https://blr1.digitaloceanspaces.com/pnl-lens-backups/restic` |
   | `RESTIC_PASSWORD=` | a new random value; generate it in a second terminal with `openssl rand -hex 32` |
   | `AWS_ACCESS_KEY_ID=` | the Spaces **Access Key ID** from A6 |
   | `AWS_SECRET_ACCESS_KEY=` | the Spaces **Secret Key** from A6 |
   | `ALERT_EMAIL=` | your email (downtime and full-disk alerts) |

   Then add these two lines at the end of the file, needed on the 4 GB size (they keep the analysis worker small):

   ```
   WORKER_CONCURRENCY=1
   WORKER_MEM_LIMIT=1g
   ```

   Leave `GOOGLE_*`, `RAZORPAY_*` and `DHAN_*` empty. Leave `IMAGE_REGISTRY` out (images are built on the server, see B6).

   Save and quit nano: `Ctrl+O`, Enter, `Ctrl+X`.

3. Check that nothing important is empty:

   ```
   deploy@server$ grep -E '^(APP_URL|DOMAIN|RESEND_API_KEY|SIGNIN_MODE|SIGNIN_ALLOWLIST|RESTIC_REPOSITORY|RESTIC_PASSWORD|AWS_ACCESS_KEY_ID|ALERT_EMAIL|FILE_KEK_K1)=' .env | sed 's/=.\{6\}.*/=******/'
   ```

   You should see 10 lines, each ending in `=******`. A line ending in `=` alone means that value is still empty.

4. **Save the whole `.env` in your password manager now.** On your Mac:

   ```
   you@mac$ ssh deploy@<droplet-ip> 'cat /srv/pnl-lens/.env'
   ```

   Copy everything it prints into a secure note "pnllens production .env". It holds `FILE_KEK_K1` (the key that
   unlocks every stored statement) and `RESTIC_PASSWORD` (the key to the backups). If the server dies and these are
   lost, neither the files nor the backups can ever be decrypted.

### B4. Cloudflare certificate on the server, and DNS (10 min)

1. Put the origin certificate from A1.8 on the server:

   ```
   deploy@server$ cd /srv/pnl-lens && mkdir -p infra/certs
   deploy@server$ nano infra/certs/origin.pem      # paste the Origin Certificate, Ctrl+O, Enter, Ctrl+X
   deploy@server$ nano infra/certs/origin.key      # paste the Private Key, Ctrl+O, Enter, Ctrl+X
   deploy@server$ chmod 644 infra/certs/origin.pem && chmod 600 infra/certs/origin.key
   deploy@server$ head -1 infra/certs/origin.pem infra/certs/origin.key
   ```

   The last command must show `-----BEGIN CERTIFICATE-----` and `-----BEGIN PRIVATE KEY-----`.

2. Once Cloudflare shows the domain as **Active** (A1.6): **DNS → Records → Add record**:
   - Type **A**, Name `@`, IPv4 address `<droplet-ip>`, Proxy status **Proxied** (orange cloud) → Save.
   - Type **A**, Name `www`, IPv4 address `<droplet-ip>`, **Proxied** → Save.

   Leave the Resend records from A2 grey (DNS only).

### B5. Tag the version to deploy (2 min)

The deploy script always deploys a named version (a git tag), so a bad version can be rolled back by name. Tag on the
server; you don't need write access to GitHub for this:

```
deploy@server$ cd /srv/pnl-lens
deploy@server$ git pull
deploy@server$ git tag v1.0.0
```

(If Pranav pushes tags to GitHub later, `git fetch --tags` brings them in, and you use his tag names instead.)

### B6. Build the images (30–45 min, one at a time)

The server builds the five application images itself (`migrate` builds the `tools` image used for migrations and storage setup). Build them one after another. Building them all at once can run
out of memory on 4 GB.

```
deploy@server$ cd /srv/pnl-lens && git checkout v1.0.0
deploy@server$ for s in migrate api worker marketiq web; do IMAGE_TAG=v1.0.0 dc build $s || break; done
```

Each build prints a lot and ends with `Built` or `naming to docker.io/library/pnl-lens/<name>:v1.0.0 done`. `web`
(the Next.js site) is the slowest, at about 10–20 minutes. If one fails, re-run the same line; finished images come
from the cache straight away. If the build is "Killed", the server ran out of memory: check the swap with `free -h`
(4 GB swap should be listed).

Tip: run long steps inside `tmux` so a dropped connection doesn't stop them: `tmux` to start, then the command. If you
get disconnected, `ssh` back in and type `tmux attach`.

### B7. Deploy (5 min)

```
deploy@server$ cd /srv/pnl-lens && infra/scripts/deploy.sh v1.0.0
```

The script:
1. checks out `v1.0.0`
2. starts PostgreSQL, Redis and the file store
3. runs the database migrations and sets up the database roles
4. starts the API, worker, website and Caddy
5. waits until `https://pnllens.com/api/v1/ready` answers through Caddy

It prints JSON lines. The last one must be `{"…","event":"deploy_ok","version":"v1.0.0"}`. If it prints
`deploy_failed`, it shows the last log lines of each service; see "If something goes wrong" below.

Check from your Mac (through Cloudflare):

```
you@mac$ curl -s https://pnllens.com/api/v1/ready
```

It must print `{"ok":true,…}`. Then open https://pnllens.com in a browser. You should see the padlock, the landing
page and the line **"Login and payments coming soon"**.

### B8. Owner account and testers (10 min)

1. Open **https://pnllens.com/login?invite=1** and enter the owner email (it must be in `SIGNIN_ALLOWLIST`). Enter
   the 6-digit code from the email, then choose a password.
2. Make that account the owner. On the server:

   ```
   deploy@server$ cd /srv/pnl-lens
   deploy@server$ dc exec -T -e PGPASSWORD="$(grep ^POSTGRES_PASSWORD= .env | cut -d= -f2-)" postgres \
       psql -U lens_admin -d lens -c "update users set role = 'owner' where email = '<owner-email>'"
   ```

   It prints `UPDATE 1`. (`UPDATE 0` = no account with that email yet: sign in first, step 1.)
3. Reload https://pnllens.com/admin. You see the admin console with **Signed in as owner**.
4. Testers: each tester signs in once at `/login?invite=1`. Then, in the admin console: **Support** → type the
   tester's email → **Look up** → tick **Test account** (so they never get a founding trader number) → **Grant plan**:
   choose a plan, type a reason ("tester"), confirm. The reports appear in their dashboard straight away.
5. To add more testers later: add the email to `SIGNIN_ALLOWLIST` in `.env`, then `dc up -d api`.

### B9. Smoke test (20 min)

On your phone, **not signed in** (use a private tab):
- [ ] https://pnllens.com opens with the padlock. The hero says **"Login and payments coming soon"**.
- [ ] Every plan card says **Payments coming soon** with **I'm interested**. Tap it on one plan, type an email, tick the
      box, tap **Email me**. You see "Thanks. We'll email you when it opens."
- [ ] Tap **Sign in**. You see **Login coming soon**. Tap **I'm interested**.
- [ ] Open `https://pnllens.com/login?invite=1` and try an email that is **not** on the list. It says "Sign-in opens
      soon…" and no email arrives.
- [ ] `https://www.pnllens.com` also works.

As the owner, on a computer:
- [ ] **Admin → Product**: "Interested in login" and "Interested in payments" show your taps, and **Download emails
      (CSV)** contains your email.
- [ ] Upload a real broker statement → the report appears → save it → open it on your phone → delete it.
- [ ] Dashboard → **Export my data** → a ZIP downloads.

### B10. Backups and alerts (15 min)

1. Run the first backup by hand and check it:

   ```
   deploy@server$ cd /srv/pnl-lens && infra/scripts/backup.sh && tail -3 /var/log/pnl-lens-backup.log
   ```

   The last line contains `backup_ok`. In DigitalOcean → Spaces → `pnl-lens-backups` you now see a `restic` folder.
   From now on it runs every night at 03:00.
2. Test the downtime alert:

   ```
   deploy@server$ dc stop api
   ```

   Within about 6 minutes an email "PnL Lens alert: pnllens.com" reaches `ALERT_EMAIL` (the health check runs every 5 minutes).
   Then:

   ```
   deploy@server$ dc start api
   ```

   About 5 minutes later a "PnL Lens recovered: pnllens.com" email arrives.
3. The next morning: `tail /var/log/pnl-lens-backup.log` shows `backup_ok`, and `tail /var/log/pnl-lens-health.log`
   shows no alerts.

**You are live.**

---

## Everyday commands (on the server, in `/srv/pnl-lens`)

| Task | Command |
|---|---|
| What is running | `dc ps` |
| Logs of one service | `dc logs --tail=100 -f api` (or `web`, `worker`, `caddy`, `postgres`); `Ctrl+C` to stop |
| Restart after changing `.env` | `dc up -d api web worker` |
| Disk space | `df -h /` |
| Memory | `free -h` |
| Current version | `cat .deploy/current` |

## Deploying a new version later

```
deploy@server$ cd /srv/pnl-lens && git fetch && git checkout main && git pull
deploy@server$ git tag v1.0.1 && git checkout v1.0.1
deploy@server$ for s in migrate api worker marketiq web; do IMAGE_TAG=v1.0.1 dc build $s || break; done
deploy@server$ infra/scripts/deploy.sh v1.0.1
```

The site stays up while the images build; only the final switch takes a few seconds. If `v1.0.1` doesn't become
ready, the script switches back to the previous version by itself.

**Faster deploys later (optional):** Pranav can let GitHub build the images and deploy on every `v*` tag instead
(`docs/DEPLOYMENT_VM.md` §7). He adds the Actions secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` and
`DEPLOY_KNOWN_HOSTS`, and on the server you set `IMAGE_REGISTRY=ghcr.io/pranav7989/pnl-lens` and run
`docker login ghcr.io` with a token that has `read:packages`.

## If something goes wrong

| What you see | What to do |
|---|---|
| `ssh: connect … timed out` | Your IP changed: update the SSH rule in the DigitalOcean firewall (A5). Or use the Droplet's **Console** button in DigitalOcean |
| `deploy_failed` | Read the log lines it printed. `dc logs --tail=100 api` usually says which setting is wrong (for example "IP_HASH_SECRET must be 32+ chars" or a missing value). Fix `.env`, then run `infra/scripts/deploy.sh v1.0.0` again |
| `variable is not set` / `set in .env` when starting | A required line in `.env` is empty. Run the check in B3.3 |
| Cloudflare **error 521** (web server is down) | `dc ps`: is `caddy` running? Is the firewall allowing 80/443 from Cloudflare (A5)? |
| Cloudflare **error 525/526** (SSL) | The certificate files in `infra/certs/` are wrong or incomplete (B4.1), or SSL is not "Full (strict)" (A1.7). After fixing: `dc restart caddy` |
| Page loads but "Sign-in opens soon" for the owner | The owner email is not in `SIGNIN_ALLOWLIST`, or has a typo. Fix it, then `dc up -d api` |
| No sign-in email arrives | Resend → **Logs** shows whether it was sent. Is the domain verified (A2.4)? Check `MAIL_FROM` uses `@pnllens.com` and `RESEND_API_KEY` is right, then `dc up -d api` |
| Roll back to an older version | `infra/scripts/deploy.sh v1.0.0` (any earlier tag) |
| Server completely broken | `docs/RUNBOOK.md` → restore from backup (needs the saved `.env`) |

## Later: opening up

| When | Do this |
|---|---|
| Open sign-in to everyone | `.env`: `SIGNIN_MODE=open` → `dc up -d api`. The landing and login pages switch by themselves |
| Open payments | Company + Razorpay live account → `RAZORPAY_*` keys and `PAYMENTS_MODE=razorpay` in `.env` → `dc up -d api`. Webhook: `docs/PAYMENTS_RAZORPAY.md` |
| Tell the waitlist | Admin → Product → **Download emails (CSV)** → send one email from your mail tool → delete those rows afterwards (the privacy policy promises to keep them only until we have told people) |
| More capacity | DigitalOcean → Droplet → **Resize** → 8 GB / 4 vCPUs (a minute of downtime). Then remove `WORKER_CONCURRENCY` and `WORKER_MEM_LIMIT` from `.env` and `dc up -d worker` |
