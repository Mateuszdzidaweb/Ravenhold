// Short texts over the game that go away by themselves.
const NOTICE_TIME = 1400; // ms
const TOAST_TIME = 2400;

const hideTimers = new Map(); // element -> its timer

let noticeElement;

// After the game's windows are on the page, so a notice shows over them.
export function initMessages() {
  noticeElement = document.createElement('div');
  noticeElement.className = 'notice';
  document.body.append(noticeElement);
}

// A line about what you just tried, such as "Not enough mana".
export function notice(text) {
  noticeElement.textContent = text;
  showFor(noticeElement, NOTICE_TIME);
}

// Big news, such as a new objective. `html` may hold markup, so names in it must be escaped.
export function toast(html, time = TOAST_TIME) {
  const element = document.getElementById('toast');
  element.innerHTML = html;
  showFor(element, time);
}

function showFor(element, time) {
  element.style.opacity = 1;
  clearTimeout(hideTimers.get(element));
  const timer = setTimeout(() => {
    element.style.opacity = 0;
  }, time);
  hideTimers.set(element, timer);
}
