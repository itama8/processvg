# Measure the gallery on a phone

`scripts/bench-gallery.mjs` drags section lines and sliders in a browser and says how much work each step is. It is one file
with no dependencies, so the same test runs on a laptop and, in Termux, on a phone.

## Once, on the phone

```sh
pkg update
pkg install nodejs x11-repo
pkg install chromium
```

Chromium is large. It does not run on 32-bit x86, and the script needs Node 22 or later.

## Each time

On the laptop, lend the working copy to the Wi-Fi. This prints the two commands to give on the phone:

```sh
npm run bench:serve
```

On the phone, with the address it printed:

```sh
curl -fO http://<laptop>:8000/scripts/bench-gallery.mjs
node bench-gallery.mjs live=https://itama8.github.io/processvg/ laptop=http://<laptop>:8000/
```

It compares the public gallery with the working copy, in turns. Only files that git tracks are lent, never `private/`, but
anyone on the network can read them until you press Ctrl+C. If the phone cannot connect, the laptop's firewall may be closed.
With ufw, use your own network's range, and take the rule away afterwards:

```sh
sudo ufw allow from 192.168.1.0/24 to any port 8000 proto tcp
sudo ufw delete allow from 192.168.1.0/24 to any port 8000 proto tcp
```

If Android stops Termux while the screen is off, run `termux-wake-lock` first.

## On the laptop alone

```sh
npm run bench -- --throttle 6
npm run bench -- before=../processvg-before after=. --throttle 6
```

## In the phone's own Chrome

Headless Chromium in Termux uses the phone's processor but not its graphics chip, so it measures the work of the page and not
all of what you see. To measure in Chrome itself, install `android-tools` in Termux, turn on Wireless debugging in Android's
developer options, and connect with `adb pair` and `adb connect` to the addresses it shows. Then open Chrome and:

```sh
adb forward tcp:9222 localabstract:chrome_devtools_remote
node bench-gallery.mjs --port 9222 live=https://itama8.github.io/processvg/ laptop=http://<laptop>:8000/
```

Keep Chrome in front while it runs, for instance beside Termux in split screen. A page that is hidden draws nothing.
