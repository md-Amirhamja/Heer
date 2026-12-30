<img src="public/icon.png" width="96" alt="">

# Heer

A private AI assistant that lives on your own computer and phone. You talk to her in Bangla or English, and she talks back, opens apps, works with your files, calls and writes messages, remembers what matters to you, and helps you study. She works without internet.

**Created by Amir.**

## Download
Go to **Releases** on this page and take the file for your device.

| Device | File | First start |
|---|---|---|
| Windows 10 or 11 (64-bit) | `Heer-…-win-x64.exe` | If Windows shows a blue warning: **More info**, then **Run anyway** |
| Mac with an Apple chip (M1 or newer) | `Heer-…-mac-arm64.dmg` | Open it once, then System Settings > Privacy & Security > **Open Anyway** |
| Linux (64-bit) | `Heer-…-linux-x86_64.AppImage` | Right-click > Properties > allow it to run as a program |
| **Android phone** (Android 8 or newer, 2 GB memory or more) | [**Heer-1.4.0-android.apk**](https://github.com/md-Amirhamja/Heer/raw/main/phone/Heer-1.4.0-android.apk) | Open the file and allow *Install unknown apps* for your browser. If Play Protect asks: **More details**, then **Install anyway** |

The warnings appear because the app is not signed with a paid developer certificate, and is not in the Play Store. There is no iPhone app.

## On the computer

The first time, Heer asks four short questions in English or Bangla: your **gender**, **religion**, **age**, and **what she may do on your computer**. You can skip the first three. The answers are saved only on your computer, and **About me** changes them later. Prayer times appear only for Muslims, for the city you choose.

Then comes the **Set up** window. It downloads her hearing and voice (about 1 GB) and an offline brain that fits your computer. The offline brain needs [Ollama](https://ollama.com/download), a free program; the window links to it.

**What you need:** 8 GB of memory for a small offline brain, 16 GB for a good one, 32 GB for a very good one. On a weaker computer, use an online brain instead.

## On the phone
The Android app is Heer herself, not a remote control: it works without your computer.

- **"Hey Heer"** wakes her, also when the app is closed. Turn it on in **Settings**. Her name is recognised on the phone by a small network trained only for it; no sound is kept or sent. Android needs three permissions for this: **Microphone**, **Appear on top** (so she can open by herself) and, on some phones, **Unrestricted battery**. After a restart, open her once
- **She can:** open apps, call people, write SMS, WhatsApp, Messenger and Telegram messages (you press send), set alarms, timers and reminders, play music, torch, volume, camera, show the way, weather, web search, prayer times, routine, focus timer, and remember things
- **Without any download** she already does all of that. For real conversation she needs a brain, once: **Settings > Her brain > Get** (2.5 GB, use Wi-Fi). It runs on the phone without internet and needs a 64-bit phone with 3 GB of memory or more and 3.2 GB of free space. She uses the processor and gives the memory back soon after you leave the app. The graphics chip can be turned on in **Settings**, but it can freeze some phones.
- **Private hearing** (46 MB English, 138 MB Bangla) turns your voice into text on the phone, without internet. She asks you to get it when your phone cannot hear offline by itself

- **Her cat** can sit on top of your apps: say *"show the cat"*. Tap her to open Heer, drag her to move her, hold her to send her home

**If Android says "App was denied access"** when you turn on *Display over other apps*: press Close, open **App info** of Heer (hold her icon), press the **three dots** at the top right, choose **Allow restricted settings**, and turn the switch on again. Android does this with every app that does not come from the Play Store. Only do it for apps you trust.

### Offline first
On the phone nothing goes online unless you say yes. For a search, the weather or a question to Wikipedia she asks first and shows exactly what would be sent. **Settings > Online, only if you want** has the switches: going online without asking, the speech service of the phone, and online brains with your own key. All are off at first. The only thing she reads by herself is the version number on GitHub, for the update notification; you can turn that off too.

### Small and older phones
The same app runs on phones with 2 GB of memory and on 32-bit phones. There Heer turns on **Light mode** by herself. The offline brain works on 64-bit phones from 3 GB; below 6 GB she gives shorter answers and uses about 300 MB. Orders, sums, reminders and small talk work without any brain.

What an app may not do on Android: switch Wi-Fi or Bluetooth, press send in another app, or read other apps. She opens the right page and you press the last button.

The phone and the computer do not share chats or memories. To use the Heer of your computer from any other device: install Tailscale on both, set `HOST=0.0.0.0` in the `.env` file in the data folder, restart Heer, and open `http://<computer-name>:43117`. The password is `HEER_TOKEN` in the same file. Never open this port to the public internet.

## New versions
Heer tells you when there is a new version, with a notification on the phone and on the computer. **One click updates her:** she downloads the new version, checks that it arrived whole, installs it and starts again. Your chats and memories stay. On a phone, Android may ask you to confirm. If something goes wrong on a computer, the old version stays and the download page opens.

She reads the version number on GitHub when you open her or once a day; nothing about you is sent. You can turn this off in **Settings** on the phone, or in the menu of the tray icon on the computer. The one-click update came with 1.2.1, so older versions have to be updated by hand once.

## Old chats
Every chat is kept on your computer. Open **Chats** on the left to read, search, continue or delete one. Nothing is uploaded.

## Talk to her
Press the microphone in the chat box, or turn on **Call by name** in **Settings** and say *"Hey Heer"* / *"হেই হীর"*.

- **Cut in whenever you like.** She goes quiet at once and answers what you just said.
- **Take your time.** If you stop in the middle of a sentence, she waits.
- **Bangla and English together.** She notices which one you speak.
- **Her voice** lets you hear and choose how she sounds. **Memory** lets you give her another name.

## What she can do
- **Your computer:** open apps and websites, find and read files (text, code, PDF, Word), write and edit them, make Word documents, run commands
- **Music and videos:** say *"play …"* or *"… গান চালাও"*, then *pause*, *next*, *louder*, *stop*. She plays from YouTube, or from your Music and Downloads folders without internet. Some songs may only play on YouTube itself; those open in your browser
- **A cat on your desktop:** say *"open the pet"* or *"পেট খোলো"*, or press **Cat**. She walks around, sleeps while Heer works, and jumps when the work is done. Tap her to open Heer, drag her where you like, right-click for her size or to hide her (*"make the cat bigger"*)
- **Drawing:** *"draw a red car"*, *"ইলাস্ট্রেটরে একটা বিড়াল আঁকো"*. Real vector art, placed in Adobe Illustrator (Mac and Windows) or shown in Heer, and saved in Documents/Heer drawings. More than 1500 things are ready-made; the rest is drawn by her brain, which works much better with an online brain
- **Facebook messages:** *"message Rahim on Facebook: hey bro"*. The first time she opens the search and you click the right person and say *"send"*. After that she knows that chat and does it alone
- **Typing in other apps:** *"type hello and send it"*, *undo*, *save it*. Never in a terminal
- **Controls:** volume, screenshot, dark mode, lock, close an app
- **The web:** search, read pages, weather
- **Your day:** prayer times, routines, reminders, focus timer, water and walks
- **Memory:** facts about you, and search through past chats

Try: *"ক্রোম খোলো আর একটা নতুন ট্যাব খোলো"*, *"Find my physics assignment, correct the mistakes, and save it as a new Word file."*

**Ask me each time** (the normal choice): every change to a file is shown to you first and waits for **Yes**.

**Full access**: she saves, changes and moves files without asking. She still asks before deleting, running commands, opening or changing programs, and opening unfamiliar links. Private and system folders stay closed. Full access is not available under 13.

## Her brain
- **Offline (normal):** private, free, works without internet. Good for everyday things, but it makes mistakes on hard questions.
- **Online (optional):** scroll to **Settings** on the left, press **Brain** and connect Gemini, Claude or OpenAI with your own key. Much smarter.

## Where your information lives
On your computer or phone. There is no Heer server, and each person who installs her has their own data.

| Feature | What leaves your computer |
|---|---|
| Hearing you, offline brain, offline English voices | Nothing |
| Online voices (always used for Bangla on Windows and Linux) | The words she speaks go to Microsoft |
| Questions on a phone, after you said yes | The question goes to Wikipedia or DuckDuckGo |
| The speech service of the phone, only if you turn it on | Your voice may go to Google |
| Web tools | Search words, and requests to the sites she reads |
| Online brain | Your messages, what she remembers, and files she reads for you go to that company |

Data folder: Windows `%APPDATA%\Heer`, Mac `~/Library/Application Support/Heer`, Linux `~/.config/Heer`. On Android: private app storage, never in a cloud backup; removing the app deletes it.

## For developers
`npm install`, then `npm start` (app) or `npm run web` (browser only). `npm test` runs the tests. On a Mac, `Install on Mac.command` builds and installs from source. GitHub builds and tests every system from `.github/workflows/build.yml`.

The Android app is in [`android`](android): `cd android && gradle assembleDebug`. What you see is in `app/src/main/assets/www`, what the phone can do in the Kotlin files next to it. `node test/quick.test.mjs` tests the simple commands.

Heer stands on other people's work: see [CREDITS.txt](CREDITS.txt).
