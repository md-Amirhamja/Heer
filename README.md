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

Heer then shows a **Set up** window. It downloads her hearing and voice (about 1 GB) and an offline brain that fits your computer. The offline brain needs [Ollama](https://ollama.com/download), a free program; the window links to it.

**What you need:** 8 GB of memory for a small offline brain, 16 GB for a good one, 32 GB for a very good one. On a weaker computer, use an online brain instead. Phones cannot run her, but can use her through your computer (see below).

## Talk to her
Press **Talk to her**, or turn on **Call by name** and say *"Hey Heer"* / *"হেই হীর"*.

- **Cut in whenever you like.** She goes quiet at once and answers what you just said.
- **Take your time.** If you stop in the middle of a sentence, she waits.
- **Bangla and English together.** She notices which one you speak.
- **Her voice** lets you hear and choose how she sounds. **Memory** lets you give her another name.

## What she can do
- **Your computer:** open apps and websites, find and read files (text, code, PDF, Word), write and edit them, make Word documents, run commands
- **The web:** search, read pages, weather
- **Your day:** prayer times, routines, reminders, focus timer, water and walks
- **Memory:** facts about you, and search through past chats

Try: *"ক্রোম খোলো আর একটা নতুন ট্যাব খোলো"*, *"Find my physics assignment, correct the mistakes, and save it as a new Word file."*

Changing or deleting files, running commands and opening unfamiliar links always show you exactly what will happen and wait for **Yes**.

## Her brain
- **Offline (normal):** private, free, works without internet. Good for everyday things, but it makes mistakes on hard questions.
- **Online (optional):** press **Brain** and connect Gemini, Claude or OpenAI with your own key. Much smarter.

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
