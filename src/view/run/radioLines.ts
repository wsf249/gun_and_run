import type { BossId } from '../../sim/content/enemies';
import type { ModeId } from '../../sim/modes/types';

/** What the radio has something to say about. `cells` is a big gate for a car without a squad. */
export type RadioMoment = ModeId | BossId | 'soldiers' | 'cells' | 'danger';

/** One line each, short enough to read at a glance. */
export const RADIO_LINES: Readonly<Record<RadioMoment, readonly string[]>> = {
  campaign: [
    'Road is open. Mostly.',
    'Radio check. You sound small from here.',
    'Try to bring everyone back this time.',
    'I packed lunch. You packed bullets. Good team.',
    'Map says turn left. There is no left.',
  ],
  endless: ['No finish line today. Sorry.', 'Drive until something falls off.', 'I count the metres. You do the rest.', 'Told the kitchen you might be late.'],
  sprint: ['One minute. Make it loud.', 'Sixty seconds. No sightseeing.', 'Stopwatch is running. So should you.', 'Quick one, then dinner.'],
  plow: ['That is a lot of shovel.', 'Big blade, soft engine. Wait for it.', 'He brought his own wall.', 'Someone clears roads for a living.'],
  fangs: ['Two of them. Rude.', 'They take turns. Very polite.', 'Pick one. The other gets jealous.', 'Matching cars. Adorable. Shoot them.'],
  hive: ['Shoot the doors. Knocking won’t help.', 'That truck is full of people. Angry ones.', 'How many can fit in there?', 'Worst bus service on this road.'],
  overlord: ['That’s no truck. That’s a postcode.', 'One section at a time. Like cake.', 'So that is what was eating the road.', 'I’ll just turn my radio down a bit.'],
  soldiers: ['Where did they all come from?', 'I’ll need a bigger lunch order.', 'That’s not a squad, that’s a parade.', 'Twice the boots, twice the snoring.'],
  cells: ['That gun is humming. I like it.', 'It glows now. Should it glow?', 'More cells. Mind your eyebrows.'],
  danger: ['Smoke is bad. I checked the manual.', 'That light isn’t decoration.', 'Hold together. I just washed it.', 'Less crashing, please.', 'Try the parts of the road without things.'],
};
