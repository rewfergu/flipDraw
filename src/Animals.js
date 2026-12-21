import animals from 'animals';
import { consecutiveUniqueRandom } from 'unique-random';

const a = animals.words.filter(function(item) {
  return item.length < 8;
});
const random = consecutiveUniqueRandom(0, a.length - 1);

export default function() {
  return a[random()];
}

// Same letters, different order — everything the guesser is allowed to see.
export function scramble(word) {
  const letters = String(word).split('');
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters.join('');
}
