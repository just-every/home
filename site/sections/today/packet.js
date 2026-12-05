const travelMinutes = 96;

export function preparePacket(map, arrivalMinute, mark) {
  const routes = new Map([...map.querySelectorAll('[data-workday-route]')].map(path => [
    path.dataset.workdayRoute,
    { path, packet: path.ownerSVGElement.querySelector('.workday-packet'), length: null, progress: null },
  ]));

  return function paintPacket(activeRoute, minute, reducedMotion) {
    const route = routes.get(activeRoute);
    const timeToArrival = arrivalMinute - minute;
    const progress = !reducedMotion && timeToArrival > 0 && timeToArrival <= travelMinutes
      ? 1 - timeToArrival / travelMinutes
      : null;
    if (route.progress === progress) return;

    if (progress === null) {
      route.packet.setAttribute('visibility', 'hidden');
    } else {
      if (route.length === null) {
        route.length = route.path.getTotalLength();
        route.packet.querySelector('image').setAttribute('href', mark);
      }
      const point = route.path.getPointAtLength(progress * route.length);
      route.packet.setAttribute('transform', `translate(${point.x} ${point.y})`);
      if (route.progress === null) route.packet.setAttribute('visibility', 'visible');
    }

    route.progress = progress;
  };
}
