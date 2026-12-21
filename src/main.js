import './styles/tokens.css';
import './styles/app.css';
import { loadIndex } from './services/puzzles.js';
import { startApp } from './ui/app.js';

const REGION = 'europe'; // The only region at launch; the region picker comes later.

try {
  const index = await loadIndex();
  await startApp({ region: REGION, dates: index[REGION] || [] });
} catch (x) {
  document.getElementById('msg').textContent = 'Today’s puzzle couldn’t load. Check your connection and try again.';
  console.error(x);
}
