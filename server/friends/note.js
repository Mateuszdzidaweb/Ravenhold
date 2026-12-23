// A line about friends in a player's log.
import { sendTo } from '../players/people.js';

export const sendNote = (ws, msg) => sendTo(ws, { t: 'fnote', msg });
