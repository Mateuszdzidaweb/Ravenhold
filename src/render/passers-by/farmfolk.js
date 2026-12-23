// The farm's people: five at Haldane Farm and the woodcutter's camp outside the town, each with a round of jobs
// (farmfolk/jobs.js). At night they go indoors and stay in.
import { randomBetween } from '../random.js';
import { createCrowd, goInside } from './crowd.js';
import { addCarriedThings } from './farmfolk/carried-things.js';
import { createWorkers } from './farmfolk/jobs.js';

const isWorkTime = hour => hour >= 5.5 && hour < 20.5;

// `make(model)` gives a figure, or null if there is no such model.
export function createFarmfolk({ parent, make }) {
  const crowd = createCrowd({ name: 'farmfolk', parent, planNext, arrive, stayInside });
  for (const worker of createWorkers(crowd.isFree)) {
    const figure = worker.home && make(worker.model);
    if (figure) crowd.add(createPerson(figure, worker));
  }

  function planNext(person, hour) {
    const { figure, jobs, walkingSpeed } = person;
    figure.setIdle(null);
    figure.setWalk(null);
    person.speed = walkingSpeed;
    if (!isWorkTime(hour)) {
      person.job = null;
      person.show(null);
      crowd.setOff(person, { ...person.home, then: 'enter' });
      return;
    }
    const job = jobs[person.nextJob];
    person.nextJob = (person.nextJob + 1) % jobs.length;
    person.job = job;
    if (job.isHeavy) {
      figure.setWalk('carry');
      person.speed = randomBetween(0.55, 0.65);
    }
    person.show(job.carry);
    const place = job.findPlace();
    if (crowd.setOff(person, place && { ...place, then: 'work' })) return;
    figure.setWalk(null);
    person.show(null);
  }

  return crowd;
}

function createPerson(figure, { home, jobs }) {
  const person = {
    figure,
    home,
    jobs,
    show: addCarriedThings(figure),
    x: home.x,
    z: home.z,
    rotation: Math.PI,
    walkingSpeed: randomBetween(1, 1.25), // metres a second
    timeLeft: randomBetween(0, 4), // seconds until they do something else
    nextJob: Math.floor(randomBetween(0, jobs.length)),
    job: null,
  };
  const place = jobs[person.nextJob].findPlace(); // they start somewhere about their work
  if (place) Object.assign(person, { x: place.x, z: place.z });
  return person;
}

// What was carried is put down.
function arrive(person) {
  const { goal, job, figure } = person;
  if (goal.then === 'enter') {
    goInside(person, randomBetween(40, 120));
    return;
  }
  figure.setWalk(null);
  figure.setIdle(job.clip || null);
  person.show(job.hold);
  person.state = 'work';
  person.timeLeft = randomBetween(...job.seconds);
}

function stayInside(person, dt, hour) {
  person.timeLeft -= dt;
  if (person.timeLeft > 0) return false;
  if (isWorkTime(hour)) return true;
  person.timeLeft = randomBetween(20, 60);
  return false;
}
