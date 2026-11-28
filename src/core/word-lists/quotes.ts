export type QuoteLength = "short" | "medium" | "long";

export interface QuoteRecord {
  id: string;
  length: QuoteLength;
  text: string;
}

const quoteTexts: Record<QuoteLength, readonly string[]> = {
  short: [
    "Small steps make loud progress.",
    "Speed grows where tension leaves.",
    "Quiet hands can move quickly.",
    "Accuracy teaches speed to stay.",
    "Every key rewards calm attention.",
    "Practice turns effort into rhythm.",
    "A clean start beats a rushed finish.",
    "Focus lives inside the next letter.",
    "Strong habits begin almost invisibly.",
    "Rested hands remember the way.",
    "Mistakes are maps drawn in motion.",
    "The cursor follows patient thinking.",
    "Good rhythm makes hard words lighter.",
    "Breathe first, then find the flow.",
    "One honest minute can reset a day.",
    "Smooth typing sounds like gentle rain.",
    "Confidence arrives after careful repeats.",
    "Today is enough room to improve.",
    "The next word is a fresh beginning.",
    "Fast fingers still need a clear mind.",
  ],
  medium: [
    "A steady pace gives every letter enough time to land exactly where it belongs.",
    "When your shoulders relax, the keyboard stops feeling like a race and starts feeling like music.",
    "The useful lesson in a mistake is not that it happened, but what your hands do next.",
    "Practice becomes progress when you notice the small moments that used to slow you down.",
    "A good session leaves you curious about tomorrow instead of disappointed about yesterday.",
    "Speed is easier to keep when it grows from accuracy, comfort, and a rhythm you can trust.",
    "Each careful repetition builds a path that your fingers can follow without asking for directions.",
    "The screen may count every error, but it also records every quiet improvement you nearly missed.",
    "Typing well is less about chasing the clock and more about making the next choice cleanly.",
    "Some days the win is a personal best, and some days the win is simply showing up focused.",
    "Let difficult words slow you down long enough to learn them, then carry that lesson forward.",
    "A relaxed hand can change direction faster than a tense hand trying to force perfect speed.",
    "The best rhythm is not perfectly even; it is steady enough to recover without losing focus.",
    "Every test is a tiny workshop where attention, memory, and movement learn to cooperate.",
    "You do not need to defeat the keyboard; you only need to understand its familiar terrain.",
    "Leave room between ambition and frustration so that practice still has somewhere to breathe.",
    "A single clean line can teach more than a page typed too quickly to notice its rough edges.",
    "Progress often arrives disguised as the mistake you catch a little sooner than before.",
    "Watch the words, trust your hands, and let the timer become background instead of pressure.",
    "The goal is not to type without thinking, but to think clearly while your hands keep moving.",
  ],
  long: [
    "The first minute of practice is rarely the fastest, yet it may be the most valuable because it reveals where your attention has been waiting and gives your hands a patient place to begin.",
    "A difficult sequence can feel like a wall until you slow it down, notice its shape, and repeat it with enough care that the wall quietly becomes a doorway you know how to open.",
    "There is a special kind of confidence that comes from correcting an error without panic, returning to the rhythm, and discovering that one imperfect moment did not ruin the whole attempt.",
    "Speed can make a bright number on the screen, but control is what lets you repeat that number tomorrow, on a different sentence, with the same relaxed shoulders and steady breath.",
    "When practice feels ordinary, pay closer attention to the tiny changes: a cleaner reach, a softer key press, a quicker recovery, or one troublesome word that no longer interrupts the line.",
    "The keyboard does not ask for force. It responds best to clear intention, economical movement, and the kind of patience that allows useful habits to settle before the timer asks for more.",
    "Improvement is not always a staircase. Sometimes it is a wide trail with loops and quiet views, where the distance becomes visible only after you turn around and recognize the place you started.",
    "A personal best is exciting because it proves what happened once, while a comfortable average is powerful because it shows what your practice has taught you to do again and again.",
    "If a test begins badly, stay curious. The next few words can become a lesson in recovery, and recovery is one of the skills that makes every future session feel more dependable.",
    "Typing is a conversation between sight, thought, and movement. When those parts stop shouting over one another, the words begin to travel through you with surprising ease.",
    "The timer is useful when it measures your work, but less useful when it controls your mood. Let it report the session honestly, then decide what the session can teach you.",
    "A stubborn mistake often survives because it has been practiced at full speed. Give it a slower rhythm, a lighter touch, and enough correct repeats to replace the old route.",
    "On a focused day, the keyboard seems smaller because every key feels nearby. That feeling is not magic; it is the result of many modest choices becoming familiar movement.",
    "You can chase every error and lose the sentence, or you can correct what matters, recover your pace, and remember that fluent typing includes the ability to return calmly.",
    "The most useful practice has a clear edge: difficult enough to require attention, comfortable enough to repeat well, and short enough that you can finish with curiosity still intact.",
    "Words arrive one character at a time, and progress does too. Neither needs to be dramatic to become meaningful; it only needs enough consistency to keep moving in the right direction.",
    "Before trying to move faster, notice whether your hands are taking the shortest path. Saving one unnecessary movement can be worth more than forcing ten hurried keystrokes.",
    "A quiet room can help you focus, but the deeper skill is finding a quiet place inside your attention even when the day around you refuses to become simple.",
    "Results tell you what happened during a test. Reflection tells you why, and the next thoughtful attempt turns that explanation into a habit your hands can actually use.",
    "Finish the line you are typing before judging the session you are having. A steady ending may not erase a rough start, but it can teach you how much control remains available.",
  ],
};

export const quotes = Object.freeze(
  (Object.keys(quoteTexts) as QuoteLength[]).flatMap((length) =>
    quoteTexts[length].map((text, index) => ({
      id: `${length}-${String(index + 1).padStart(2, "0")}`,
      length,
      text,
    })),
  ),
);

export function getQuotes(length: QuoteLength) {
  return quotes.filter((quote) => quote.length === length);
}
