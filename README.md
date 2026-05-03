# HelaBot

HelaBot is a responsive React + Vite chatbot workspace built with OpenRouter. It supports markdown-rich answers, conversation history, image attachments, multiple assistant modes, and a polished dark/light interface.

![HelaBot Preview](UI/screenshots/helabot.jpeg)

![Design Showcase](UI/screenshots/_Design_an_Eye-Catching_Professional_Showcase__202605032352.jpeg)

## What It Does

HelaBot gives users a compact chat experience with:

- OpenRouter-powered conversations with model selection from the UI
- Markdown rendering with GitHub-flavored markdown support
- Conversation history saved locally in the browser
- Image attachments for analysis and image-related prompts
- Assistant controls for reading, pausing, resuming, and stopping audio output
- A responsive layout with sidebar navigation and a compact composer
- Theme switching between light and dark modes

## Tech Stack

- React 19
- Vite
- TypeScript
- Tailwind CSS
- `react-markdown`
- `remark-gfm`
- `lucide-react`

## Setup

1. Install dependencies: `npm install`
2. Create a `.env.local` file if you want local overrides
3. Add your OpenRouter API key
4. Start the dev server with `npm run dev`
5. Build the production bundle with `npm run build`

## Environment Variables

Use `.env.local` for local configuration:

```bash
VITE_OPENROUTER_API_KEY=your_openrouter_key_here
VITE_OPENROUTER_BASE_URL=https://openrouter.ai/api/v1/chat/completions
```

## UI Preview

- UI documentation: [UI/README.md](UI/README.md)
- Current preview screenshot: [UI/screenshots/UI-light-mode.png](UI/screenshots/UI-light-mode.png)

## Screenshot Gallery

![UI Light Mode](UI/screenshots/UI-light-mode.png)

![UI Dark Mode](UI/screenshots/UI-dark-mode.png)

![Chat Preview](UI/screenshots/chat.png)

![Technical Support Avatar](UI/screenshots/technical-support.png)

![Multiple Models](UI/screenshots/multiple%20models%20.png)

![AI Chatbot Development Showcase 1](UI/screenshots/AI_Chatbot_Development_Showcase_202605032353%20(1).jpeg)

![AI Chatbot Development Showcase](UI/screenshots/AI_Chatbot_Development_Showcase_202605032353.jpeg)

![Screenshot 2026-05-03 234919](UI/screenshots/Screenshot%202026-05-03%20234919.png)

![Screenshot 2026-05-03 234941](UI/screenshots/Screenshot%202026-05-03%20234941.png)

## Project Notes

- Settings and conversations are stored in browser `localStorage`.
- Image uploads are handled inside the chat composer.
- For production use, OpenRouter calls should go through a backend so API keys are not exposed in the browser.


