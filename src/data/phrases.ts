// Every line Little Lukas says (§5.5). One array per trigger; add as many as you like.
// Tokens: {name} = the player's name (PLAYER_NAME), {color} = the drink colour's flavour name.
// Keep each line short (60 characters at most, ideally under 30 so it fits on two lines).
// Chances, faces and cooldowns are in config.ts (SPEECH_TRIGGERS, SPEECH).

export type Trigger =
  | 'menuGreet'
  | 'levelStart'
  | 'drink'
  | 'wrongColor'
  | 'bottleDone'
  | 'almostFull'
  | 'full'
  | 'stuck'
  | 'idle'
  | 'sleepy'
  | 'poke'
  | 'pokeFull'
  | 'pokeSpam'
  | 'win'
  | 'storeOpen'
  | 'storeBuy'
  | 'storeBroke';

export const PHRASES: Record<Trigger, string[]> = {
  menuGreet: ['Hi {name}! Ready to sort?', "I'm so thirsty today."],
  levelStart: ["I'm thirsty for {color}!", '{color}, please!'],
  drink: ['Glug glug!', 'Mmm, more please!', 'So refreshing!'],
  wrongColor: ['Not that one, silly!', 'Only {color} today!'],
  bottleDone: ['Nice one!', 'Look at you go!'],
  almostFull: ['Room for a little more!', 'Getting so round...'],
  full: ["I'm full! Sort the rest!", 'So round. So happy.'],
  stuck: ['Hmm... maybe try undo?'],
  idle: ['Take your time, {name}.', "I'll just be here. Being round."],
  sleepy: ["Zzz... huh? I'm awake!"],
  poke: ['Hey! That tickles!', 'Boop!', 'Hee hee!'],
  pokeFull: ["Careful, I'm full!", 'Wobble wobble.'],
  pokeSpam: ['Okay okay okay!'],
  win: ['You did it, {name}!', 'Best drink ever!'],
  storeOpen: ['Ooh, shopping!'],
  storeBuy: ['For me? I love it!'],
  storeBroke: ['We need more kisses!'],
};
