# Arbor

> **A small thought. Endless directions.**

Arbor is a local-first branching AI chat app. Instead of derailing your main thread every time you have a quick follow-up question, you can branch directly from any paragraph while keeping your original conversation clean.

---

## Features

- **Inline Ask & Side Branches:** Highlight any text to ask a quick inline question under a paragraph, or open a resizable Side Branch panel with an independent model and a **Main context: On / Quote only** toggle.
- **OpenRouter BYOK + Dynamic Model Picker:** Uses a single OpenRouter API key (`sk-or-v1-...`) for **Free** (`openrouter/free`), **ChatGPT**, **Claude**, **Gemini**, and live search across 300+ OpenRouter models—with streaming replies, reasoning effort controls, and a Stop button.
- **Notebooks:** Organize chats into Notebooks and save project notes/instructions that guide the AI automatically across main chats and branches.
- **Pictures, PDFs & Documents:** Attach images, PDFs, and text/code files via upload, drag-and-drop, or `Ctrl+V` screenshot paste in both main chats and branches.
- **Fast Navigation & Export:** Jump between prompts with the right-edge dot rail, search across chats and branches, switch between light/dark themes, and export any conversation (with branches) as Markdown (`.md`).
- **Local & Private:** Accounts, chats, and AES-256-GCM encrypted API keys stay on your own machine in SQLite (`node:sqlite`).

---

## Tech Stack

React, TypeScript, Tailwind CSS, Express, Node.js (`node:sqlite` + `node:crypto`), OpenRouter API.

---

