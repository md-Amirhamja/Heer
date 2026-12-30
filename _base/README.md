<img src="public/icon.png" width="96" alt="">

# Heer

A private AI assistant that lives on your own computer. You talk to her in Bangla or English, and she talks back, opens apps and websites, works with your files, remembers what matters to you, and helps you study. She works without internet.

**Created by Amir.**

## Download
Go to **Releases** on this page and take the file for your computer.

| Computer | File | First start |
|---|---|---|
| Windows 10 or 11 (64-bit) | `Heer-…-win-x64.exe` | If Windows shows a blue warning: **More info**, then **Run anyway** |
| Mac with an Apple chip (M1 or newer) | `Heer-…-mac-arm64.dmg` | Open it once, then System Settings > Privacy & Security > **Open Anyway** |
| Linux (64-bit) | `Heer-…-linux-x86_64.AppImage` | Right-click > Properties > allow it to run as a program |

The warnings appear because the app is not signed with a paid developer certificate.

The first time, Heer asks four short questions in English or Bangla: your **gender**, **religion**, **age**, and **what she may do on your computer**. You can skip the first three. The answers are saved only on your computer, and **About me** changes them later. Prayer times appear only for Muslims, for the city you choose.

Then comes the **Set up** window. It downloads her hearing and voice (about 1 GB) and an offline brain that fits your computer. The offline brain needs [Ollama](https://ollama.com/download), a free program; the window links to it.

**What you need:** 8 GB of memory for a small offline brain, 16 GB for a good one, 32 GB for a very good one. On a weaker computer, use an online brain instead. Phones cannot run her, but can use her through your computer (see below).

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
On your computer. There is no Heer server, and each person who installs her has their own data.

| Feature | What leaves your computer |
|---|---|
| Hearing you, offline brain, offline English voices | Nothing |
| Online voices (always used for Bangla on Windows and Linux) | The words she speaks go to Microsoft |
| Web tools | Search words, and requests to the sites she reads |
| Online brain | Your messages, what she remembers, and files she reads for you go to that company |

Data folder: Windows `%APPDATA%\Heer`, Mac `~/Library/Application Support/Heer`, Linux `~/.config/Heer`.

## On your phone
Install Tailscale on the computer and the phone, set `HOST=0.0.0.0` in the `.env` file in the data folder, restart Heer, and open `http://<computer-name>:43117`. The password is `HEER_TOKEN` in the same file. From a phone she can chat but cannot control the computer. Never open this port to the public internet.

## For developers
`npm install`, then `npm start` (app) or `npm run web` (browser only). `npm test` runs the tests. On a Mac, `Install on Mac.command` builds and installs from source. GitHub builds all three systems from `.github/workflows/build.yml`.

Heer stands on other people's work: see [CREDITS.txt](CREDITS.txt).
