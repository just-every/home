import { preparePacket } from './packet.js';

export const firstMinute = 8 * 60;
export const dayMinutes = 10 * 60;
const approachMinutes = 100;
const approachDistance = 58;

export function formatTime(minute) {
  const hour = Math.floor(minute / 60);
  return `${String(hour).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

function cardTravel(minutesAway) {
  const approach = Math.max(0, Math.min(1, minutesAway / approachMinutes));
  return -approachDistance * approach ** 2;
}

export function prepareTimeline(map, cards) {
  const now = map.querySelector('[data-workday-now-label]');
  const ownerCard = cards.find(({ button }) => button.dataset.workdayStatus === 'owner');
  const deskState = ownerCard.button.querySelector('[data-workday-desk-state]');
  const deskArrival = `Arrives at ${formatTime(ownerCard.minute)}`;
  const paintPacket = preparePacket(map, ownerCard.minute, ownerCard.mark);
  let clockMinute;

  return function paintTime(minute, reducedMotion, activeRoute) {
    const wholeMinute = Math.floor(minute);
    if (wholeMinute !== clockMinute) {
      clockMinute = wholeMinute;
      now.textContent = formatTime(wholeMinute);
      if (now.matches('time')) now.dateTime = now.textContent;
    }

    const dayPercent = 100 * (minute - firstMinute) / dayMinutes;
    map.style.setProperty('--workday-now', `${Math.min(100, dayPercent)}%`);

    for (const card of cards) {
      const minutesAway = card.minute - minute;
      const arrived = minutesAway <= 0;
      const arrivedValue = String(arrived);
      if (card.button.dataset.workdayArrived !== arrivedValue) {
        card.button.dataset.workdayArrived = arrivedValue;
        if (card === ownerCard && deskState) {
          deskState.textContent = arrived ? 'On your desk' : deskArrival;
        }
      }

      if (card === ownerCard) continue;
      const distance = reducedMotion ? 0 : cardTravel(minutesAway);
      if (distance === card.travel) continue;
      card.button.style.setProperty('--workday-travel', `${distance}px`);
      card.travel = distance;
    }

    if (activeRoute) paintPacket(activeRoute, minute, reducedMotion);
  };
}
