import type { Chat, Message } from '../types/chat'

export const INITIAL_CHATS = [
  'Building a better morning routine',
  'Ideas for a personal website',
  'Understanding compound interest',
  'A weekend in Copenhagen',
]

const NOW = Date.now()

export const STARTING_MESSAGES: Message[] = [
  {
    id: 1,
    role: 'user',
    text: 'How can I build a morning routine that actually sticks?',
    createdAt: NOW - 10 * 60_000,
  },
  {
    id: 2,
    role: 'assistant',
    text: "The best morning routine isn’t the most ambitious one. It’s the one you can repeat, even on an ordinary Tuesday.\n\nInstead of redesigning your entire morning, start with a few small, intentional habits.",
    createdAt: NOW - 9 * 60_000,
    branches: [
      {
        id: 1,
        quote: 'start with a few small, intentional habits',
        question: 'What does a really small habit look like?',
        answer:
          'Think smaller than you feel you need to: drink a glass of water, open the curtains, or stretch for one minute. Make the first step so easy that getting started feels natural.',
        open: false,
      },
    ],
  },
  {
    id: 3,
    role: 'assistant',
    text: '1. Anchor it to something you already do\nConnect a new habit to an existing one. After you brush your teeth, drink a glass of water. After you make coffee, write down your one priority for the day.\n\n2. Make the first version almost too easy\nStart with 5 minutes, not 50. A short walk, a page of reading, or a moment of quiet is enough to build momentum.\n\n3. Design for your real life\nYour routine should fit your energy, schedule, and responsibilities—not someone else’s highlight reel.',
    createdAt: NOW - 3 * 60_000,
  },
]

export function createInitialChatList(firstChatMessages: Message[] = STARTING_MESSAGES): Chat[] {
  return [
    {
      id: 'chat-1',
      title: INITIAL_CHATS[0],
      pinned: false,
      messages: firstChatMessages,
    },
    {
      id: 'chat-2',
      title: INITIAL_CHATS[1],
      pinned: false,
      messages: [
        { id: 201, role: 'user', text: INITIAL_CHATS[1], createdAt: NOW - 60 * 60_000 },
        {
          id: 202,
          role: 'assistant',
          text: demoAnswerFor(INITIAL_CHATS[1]),
          createdAt: NOW - 59 * 60_000,
        },
      ],
    },
    {
      id: 'chat-3',
      title: INITIAL_CHATS[2],
      pinned: false,
      messages: [
        { id: 301, role: 'user', text: INITIAL_CHATS[2], createdAt: NOW - 2 * 60 * 60_000 },
        {
          id: 302,
          role: 'assistant',
          text: demoAnswerFor(INITIAL_CHATS[2]),
          createdAt: NOW - 119 * 60_000,
        },
      ],
    },
    {
      id: 'chat-4',
      title: INITIAL_CHATS[3],
      pinned: false,
      messages: [
        { id: 401, role: 'user', text: INITIAL_CHATS[3], createdAt: NOW - 24 * 60 * 60_000 },
        {
          id: 402,
          role: 'assistant',
          text: demoAnswerFor(INITIAL_CHATS[3]),
          createdAt: NOW - 24 * 60 * 60_000,
        },
      ],
    },
  ]
}

export function demoAnswerFor(question: string): string {
  const q = question.toLowerCase()
  if (q.includes('habit') || q.includes('routine') || q.includes('morning')) {
    return 'Start with one small action you can repeat tomorrow. Attach it to something you already do, remove any friction the night before, and check in after a week. Consistency matters more than intensity—adjust the routine until it fits your life.'
  }
  if (q.includes('example')) {
    return 'Here’s a simple example: after making your morning coffee, take two minutes to write down your most important task. Keep a notebook next to your mug so the next step is obvious. Once that feels effortless, build from there.'
  }
  return `A useful way to explore “${question}” is to break it into one clear goal, the smallest practical next step, and a way to see what works. Start with a small experiment, reflect on the result, and adjust.\n\nThis is a local demo response. Next, we’ll connect your backend and BYOK keys for live AI answers.`
}
