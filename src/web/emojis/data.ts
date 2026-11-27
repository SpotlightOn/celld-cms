/** Static emoji catalogue rendered on the `/hi` route. */

export interface Emoji {
  char: string;
  name: string;
}

export interface EmojiGroup {
  name: string;
  emojis: readonly Emoji[];
}

export const emojiGroups: readonly EmojiGroup[] = [
  {
    name: "Smileys & Emotion",
    emojis: [
      { char: "😀", name: "grinning face" },
      { char: "😄", name: "grinning face with smiling eyes" },
      { char: "😂", name: "face with tears of joy" },
      { char: "🤣", name: "rolling on the floor laughing" },
      { char: "😊", name: "smiling face with smiling eyes" },
      { char: "🙂", name: "slightly smiling face" },
      { char: "😉", name: "winking face" },
      { char: "😍", name: "smiling face with heart-eyes" },
      { char: "🤩", name: "star-struck" },
      { char: "😎", name: "smiling face with sunglasses" },
      { char: "🤔", name: "thinking face" },
      { char: "😴", name: "sleeping face" },
      { char: "😭", name: "loudly crying face" },
      { char: "😱", name: "face screaming in fear" },
      { char: "🤯", name: "exploding head" },
      { char: "🥳", name: "partying face" },
    ],
  },
  {
    name: "People & Body",
    emojis: [
      { char: "👍", name: "thumbs up" },
      { char: "👎", name: "thumbs down" },
      { char: "👌", name: "OK hand" },
      { char: "✌️", name: "victory hand" },
      { char: "🤞", name: "crossed fingers" },
      { char: "👏", name: "clapping hands" },
      { char: "🙌", name: "raising hands" },
      { char: "🤝", name: "handshake" },
      { char: "🙏", name: "folded hands" },
      { char: "💪", name: "flexed biceps" },
      { char: "👋", name: "waving hand" },
      { char: "🧑‍💻", name: "technologist" },
    ],
  },
  {
    name: "Animals & Nature",
    emojis: [
      { char: "🐶", name: "dog face" },
      { char: "🐱", name: "cat face" },
      { char: "🦊", name: "fox" },
      { char: "🐼", name: "panda" },
      { char: "🦁", name: "lion" },
      { char: "🐸", name: "frog" },
      { char: "🐙", name: "octopus" },
      { char: "🦋", name: "butterfly" },
      { char: "🌸", name: "cherry blossom" },
      { char: "🌿", name: "herb" },
      { char: "🌳", name: "deciduous tree" },
      { char: "🌙", name: "crescent moon" },
      { char: "⭐", name: "star" },
      { char: "🌈", name: "rainbow" },
      { char: "🔥", name: "fire" },
      { char: "🌊", name: "water wave" },
    ],
  },
  {
    name: "Food & Drink",
    emojis: [
      { char: "🍎", name: "red apple" },
      { char: "🍕", name: "pizza" },
      { char: "🍔", name: "hamburger" },
      { char: "🌮", name: "taco" },
      { char: "🍣", name: "sushi" },
      { char: "🍪", name: "cookie" },
      { char: "🎂", name: "birthday cake" },
      { char: "☕", name: "hot beverage" },
      { char: "🍺", name: "beer mug" },
      { char: "🥂", name: "clinking glasses" },
    ],
  },
  {
    name: "Activities",
    emojis: [
      { char: "⚽", name: "soccer ball" },
      { char: "🏀", name: "basketball" },
      { char: "🎮", name: "video game" },
      { char: "🎯", name: "direct hit" },
      { char: "🎲", name: "game die" },
      { char: "🎨", name: "artist palette" },
      { char: "🎸", name: "guitar" },
      { char: "🏆", name: "trophy" },
      { char: "🥇", name: "gold medal" },
      { char: "🎉", name: "party popper" },
    ],
  },
  {
    name: "Travel & Places",
    emojis: [
      { char: "🚗", name: "automobile" },
      { char: "🚌", name: "bus" },
      { char: "✈️", name: "airplane" },
      { char: "🚀", name: "rocket" },
      { char: "🛸", name: "flying saucer" },
      { char: "🏠", name: "house" },
      { char: "🏖️", name: "beach with umbrella" },
      { char: "🌍", name: "globe showing Europe-Africa" },
      { char: "🗺️", name: "world map" },
      { char: "⏱️", name: "stopwatch" },
    ],
  },
  {
    name: "Objects",
    emojis: [
      { char: "💻", name: "laptop" },
      { char: "🖥️", name: "desktop computer" },
      { char: "📱", name: "mobile phone" },
      { char: "⌨️", name: "keyboard" },
      { char: "💾", name: "floppy disk" },
      { char: "🔧", name: "wrench" },
      { char: "⚙️", name: "gear" },
      { char: "💡", name: "light bulb" },
      { char: "📦", name: "package" },
      { char: "📚", name: "books" },
      { char: "✉️", name: "envelope" },
      { char: "🔍", name: "magnifying glass tilted left" },
    ],
  },
  {
    name: "Symbols",
    emojis: [
      { char: "❤️", name: "red heart" },
      { char: "✨", name: "sparkles" },
      { char: "💯", name: "hundred points" },
      { char: "❌", name: "cross mark" },
      { char: "⚠️", name: "warning" },
      { char: "❓", name: "question mark" },
      { char: "❗", name: "exclamation mark" },
      { char: "♻️", name: "recycling symbol" },
      { char: "🔢", name: "input numbers" },
      { char: "➕", name: "plus" },
      { char: "➖", name: "minus" },
    ],
  },
];
