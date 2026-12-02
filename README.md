# 🌍 CountryQuest

**How well do you know the world?**

CountryQuest is a daily geography guessing game built for Reddit. Every day, you get a mystery country to discover. You have six attempts, a few clues, and your knowledge of the world to find the answer.

Built for Reddit's Game of the Day Hackathon.

🔗 **[Play CountryQuest](https://www.reddit.com/r/countryquest_game/s/gGwt7MZtv4)**
📦 **[App page on developers.reddit.com](https://developers.reddit.com/apps/countryquest8)**

---

## 🎮 How to Play

1. Start with the mystery country of the day.
2. Type a country name and submit your guess.
3. If you're wrong, you'll get clues showing how far your guess is from the answer and which direction to look.
4. Each guess unlocks another hint.
5. Find the correct country within six attempts to win!

Everyone gets the same daily puzzle, so you can compare your results with friends.

## ✨ Features

- **195 countries** – Search through countries using their names and common aliases.
- **Distance and direction clues** – See how far your guess is from the answer, with a directional indicator.
- **Progressive hints** – Unlock up to six hints as you play.
- **Daily puzzles** – A new mystery country every day.
- **Player statistics** – Keep track of your games, win rate, streaks, and guess distribution.
- **Shareable results** – Share your result, with a link back to the game, without revealing the answer.
- **Mobile-friendly design** – Made to work comfortably on phones and desktops.

## 🛠️ Built With

- React
- JavaScript
- CSS
- Reddit Devvit Web
- Express
- Redis

## 🔍 A Little About How It Works

I wanted the game to be simple to play, but I also wanted the daily answer to remain a mystery.

The game logic runs on the server, while the client handles the interface and player interactions. Redis stores player progress, so refreshing the page doesn't reset your attempts.

The daily puzzle is shared by everyone and changes according to the UTC date.

## 🚀 Run It Locally

You'll need Node.js and a Reddit account with access to a subreddit you moderate.

```bash
# Install dependencies
npm install

# Log in to Devvit (first time only)
npx devvit login

# Set dev.subreddit in devvit.json
# to a small subreddit you moderate

# Start the development environment
npm run dev
```

Then open your subreddit in Reddit, use the moderation menu to create a CountryQuest post, and open it to play.

### Available Scripts

| Command               | Description                 |
| --------------------- | --------------------------- |
| npm run dev           | Start the Devvit playtest   |
| npm run build         | Build the client and server |
| npm test              | Run the test suites         |
| npm run upload        | Upload the app to Devvit    |
| npm run gen:countries | Regenerate country data     |

### 📁 Project Structure

```text
src/
├── client/          # React interface and styles
├── server/          # API routes and game logic
│   └── data/        # Country data (server-side)
└── shared/          # Shared game engine

tests/               # Automated tests
scripts/             # Country data generation
```

### 🔒 Keeping the Answer Secret

The correct answer is calculated and checked on the server. Country coordinates, hints, and facts stay server-side until they are needed.

Player attempts are stored in Redis, so refreshing the game won't give you extra guesses.

### 📝 Notes

* Players need to be logged in to play.
* A new puzzle begins each day at 00:00 UTC.
* Some geographical values and hint categories are approximate.
* The first puzzle was released on November 18, 2026.
* On Android (Termux), keep `cssMinify: false` in `vite.config.js`, because the CSS minifier has no Android binary.

### 👋 Thanks for Playing!

CountryQuest started as a small idea: making geography a little more fun through a daily guessing game.

If you give it a try, I'd love to hear how you did!

Happy guessing! 🌎
