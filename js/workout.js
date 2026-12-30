// The real workout: what the player does in their own room or gym while the character shows the way.
// ex = animation, amt = reps (or seconds when time is set), t = [first half, second half] of a rep in seconds,
// from = 0 when a rep starts at the top (squat, push-up) and 1 when it starts at the bottom (curl, press)
const same = (list, o) => list.map(x => ({ ...o, ...x }));
export const HOME = {
  chest: same([
    { n: 'Wall push-up', ex: 'wallpush', prop: 'wall', floor: 0, side: 1.35, need: 'A clear wall', cue: ['Stand an arm\'s length from the wall, hands at chest height.', 'Bend your elbows until your nose is near the wall.', 'Keep one straight line from head to heels.'] },
    { n: 'Knee push-up', ex: 'kneepush', need: 'Floor space', cue: ['Knees on the floor, hands a little wider than your shoulders.', 'Lower your chest, elbows angled back, not straight out.', 'Do not let your hips sag.'] },
    { n: 'Push-up', ex: 'pushup', need: 'Floor space', cue: ['Hands a little wider than your shoulders, body in one line.', 'Lower until your elbows reach about 90 degrees.', 'Squeeze your stomach so your hips stay level.'] },
  ], { amt: 8, t: [1.7, 1.2], from: 0, floor: 1, side: 1.3 }),
  back: same([
    { n: 'Superman', ex: 'superman', floor: 1, amt: 8, t: [1.4, 1.6], need: 'Floor space', cue: ['Lie face down with your arms stretched forward.', 'Lift your chest, arms and legs a little off the floor.', 'Look at the floor so your neck stays long.'] },
    { n: 'Bottle row', ex: 'row', dbs: .7, need: 'Two full water bottles', cue: ['Soft knees, lean forward from the hips, back flat.', 'Pull both bottles to your waist.', 'Squeeze your shoulder blades, then lower slowly.'] },
    { n: 'Bag row', ex: 'row', dbs: 1.25, need: 'Two loaded bags', cue: ['Hold a bag in each hand, back flat, hips back.', 'Pull them to your waist and pause.', 'Lower slowly. Stop if your lower back rounds.'] },
  ], { amt: 10, t: [1.2, 1.5], from: 1, side: 1.25 }),
  shoulders: same([
    { n: 'Arm raise', ex: 'raise', need: 'Nothing', cue: ['Stand tall with your arms by your sides.', 'Raise both arms to shoulder height.', 'Keep your shoulders away from your ears.'] },
    { n: 'Bottle press', ex: 'press', dbs: .7, need: 'Two full water bottles', cue: ['Hold the bottles at your shoulders.', 'Press straight up until your arms are long.', 'Tighten your stomach. Do not lean back.'] },
    { n: 'Pike push-up', ex: 'pike', floor: 1, from: 0, amt: 6, side: 1.3, t: [1.7, 1.2], need: 'Floor space', cue: ['Hands and feet on the floor, hips high.', 'Bend your elbows and bring your head towards the floor.', 'Push the floor away. Skip this one if your shoulders hurt.'] },
  ], { amt: 10, t: [1.2, 1.5], from: 1, side: .5 }),
  arms: same([
    { n: 'Bottle curl', ex: 'curl', dbs: .7, need: 'Two full water bottles', cue: ['Stand tall, palms facing forward.', 'Curl up without moving your elbows.', 'Lower slowly. That half counts too.'] },
    { n: 'Bag curl', ex: 'curl', dbs: 1.25, need: 'Two loaded bags', cue: ['Hold a bag in each hand by the handle.', 'Curl up, elbows close to your body.', 'No swinging. Take weight out if you need to.'] },
    { n: 'Close push-up', ex: 'closepush', floor: 1, from: 0, amt: 6, side: 1.3, t: [1.7, 1.2], need: 'Floor space', cue: ['Hands right under your shoulders.', 'Lower with your elbows brushing your ribs.', 'Drop to your knees whenever your form slips.'] },
  ], { amt: 10, t: [1.2, 1.6], from: 1, side: .6 }),
  legs: same([
    { n: 'Chair squat', ex: 'chairsquat', prop: 'chair', need: 'A steady chair', cue: ['Stand in front of the chair, feet shoulder width.', 'Push your hips back and sit down lightly.', 'Stand up through your heels.'] },
    { n: 'Squat', ex: 'airsquat', need: 'Nothing', cue: ['Feet shoulder width, toes turned out a little.', 'Sit back and down, knees in line with your toes.', 'Keep your chest up and your heels down.'] },
    { n: 'Slow squat', ex: 'airsquat', amt: 8, t: [3.2, 1.4], need: 'Nothing', cue: ['Take a full three counts on the way down.', 'Go only as deep as you can with heels down.', 'Drive up strong, then start again.'] },
  ], { amt: 10, t: [1.6, 1.2], from: 0, side: .95 }),
  core: same([
    { n: 'Crunch', ex: 'crunch', need: 'Floor space', cue: ['Lie on your back, knees bent, hands by your ears.', 'Curl your shoulders off the floor.', 'Do not pull on your neck.'] },
    { n: 'Sit-up', ex: 'situp', t: [1.4, 1.6], need: 'Floor space', cue: ['Knees bent, feet flat.', 'Roll up one part of your back at a time.', 'Lower with control instead of dropping.'] },
    { n: 'Plank', ex: 'plank', time: 1, amt: 30, need: 'Floor space', cue: ['Elbows under your shoulders, toes on the floor.', 'One straight line from head to heels.', 'Keep breathing. Stop when your hips drop.'] },
  ], { amt: 10, t: [1.2, 1.4], from: 1, floor: 1, side: 1.3 }),
  stamina: same([
    { n: 'March in place', ex: 'march', need: 'Nothing', cue: ['Lift each knee towards hip height.', 'Swing your arms.', 'You should still be able to talk.'] },
    { n: 'Jumping jacks', ex: 'jacks', need: 'Room to swing your arms', cue: ['Jump your feet apart as your arms go up.', 'Land softly on bent knees.', 'No jumping? Step one foot out at a time.'] },
    { n: 'High knees', ex: 'highknees', need: 'Nothing', cue: ['Run on the spot with your knees high.', 'Stay on the balls of your feet.', 'Slow down whenever you need air.'] },
  ], { time: 1, amt: 30, side: .7 }),
};
// Outdoors: benches, bars, a box and the path round the pond. on = the piece of equipment, H = its height is in PARKH
export const PARK = {
  chest: same([
    { n: 'Bar push-up', ex: 'railpush', on: 'rail', need: 'A waist-high bar or a sturdy railing', cue: ['Hands on the bar, a little wider than your shoulders.', 'Lower your chest to the bar, body in one line.', 'Push away until your arms are long.'] },
    { n: 'Bench push-up', ex: 'benchpush', on: 'benchA', need: 'A steady park bench', cue: ['Hands on the edge of the bench, feet back.', 'Lower until your chest is close to the bench.', 'Keep your hips in line. Check the bench does not rock.'] },
    { n: 'Feet-up push-up', ex: 'feetpush', on: 'benchA', ry: Math.PI / 2, side: -1.3, dx: .22, need: 'A steady park bench', cue: ['Feet on the bench, hands on the ground.', 'Lower with your body straight as a board.', 'If your hips sag, go back to hands on the bench.'] },
  ], { amt: 8, t: [1.7, 1.2], from: 0, ry: -Math.PI / 2, side: 1.3 }),
  back: same([
    { n: 'Bar row', ex: 'barrow', on: 'low', ry: -Math.PI / 2, side: 1.3, amt: 8, fist: 1, need: 'A low bar at waist height', cue: ['Hang under the bar, heels on the ground, body straight.', 'Pull your chest up to the bar.', 'Too hard? Bend your knees and step your feet closer.'] },
    { n: 'Slow-lower pull-up', ex: 'pull', on: 'barA', hang: 1, fist: 1, amt: 4, t: [.8, 4], need: 'A pull-up bar you can reach', cue: ['Jump or step up until your chin is over the bar.', 'Lower yourself for a slow count of four.', 'Step down, breathe, and go again.'] },
    { n: 'Pull-up', ex: 'pull', on: 'barA', hang: 1, fist: 1, amt: 5, need: 'A pull-up bar you can reach', cue: ['Start from a full hang, palms facing away.', 'Pull your elbows down until your chin clears the bar.', 'Lower all the way. No kicking.'] },
  ], { t: [1.3, 1.8], from: 1, ry: 0, side: .6 }),
  shoulders: same([
    { n: 'Bear hold', ex: 'bear', on: 'mat', time: 1, amt: 20, need: 'Grass or a mat', cue: ['Hands under your shoulders, knees under your hips.', 'Lift your knees just off the ground and hold.', 'Push the ground away and keep your back flat.'] },
    { n: 'Shoulder taps', ex: 'taps', on: 'mat', time: 1, amt: 20, need: 'Grass or a mat', cue: ['Start at the top of a push-up with your feet wide.', 'Touch one hand to the other shoulder, then switch.', 'Do not let your hips rock from side to side.'] },
    { n: 'Feet-up pike push-up', ex: 'feetpike', on: 'benchB', dx: -.22, amt: 5, need: 'A steady park bench', cue: ['Feet on the bench, hands on the ground, hips high.', 'Lower your head towards the ground.', 'Skip this one if your shoulders or neck hurt.'] },
  ], { t: [1.7, 1.2], from: 0, ry: -Math.PI / 2, side: 1.3 }),
  arms: same([
    { n: 'Bench dip', ex: 'benchdip', on: 'benchB', dx: .22, ry: Math.PI / 2, side: -1.15, need: 'A steady park bench', cue: ['Hands on the edge of the bench, feet forward.', 'Bend your elbows straight back, not out to the sides.', 'Stop when your upper arms are level with the ground.'] },
    { n: 'Chin-up', ex: 'chinup', on: 'barA', hang: 1, fist: 1, from: 1, amt: 4, side: .6, need: 'A pull-up bar you can reach', cue: ['Palms facing you, hands shoulder width.', 'Pull until your chin is over the bar.', 'Jump up and lower slowly if a full one is too hard.'] },
    { n: 'Bar dip', ex: 'bardip', on: 'dip', fist: 1, amt: 5, side: .75, need: 'Two level bars', cue: ['Hold yourself up with straight arms.', 'Lower until your elbows reach about 90 degrees.', 'Push back up. Stop if the front of your shoulders hurts.'] },
  ], { amt: 8, t: [1.6, 1.2], from: 0, ry: 0 }),
  legs: same([
    { n: 'Step-up', ex: 'stepup', on: 'box', from: 1, t: [1.1, 1.3], ry: -Math.PI / 2, side: 1.1, need: 'A step or a low bench', cue: ['Whole foot on the step, chest up.', 'Stand up by pushing through that heel.', 'Step down softly and switch legs.'] },
    { n: 'Reverse lunge', ex: 'lunge', on: 'lawn', ry: -Math.PI / 2, side: 1.1, need: 'A flat patch of ground', cue: ['Step one foot straight back.', 'Lower until your back knee is just above the ground.', 'Push through the front heel and switch legs.'] },
    { n: 'Bench split squat', ex: 'splitsquat', on: 'benchC', dx: -.05, amt: 8, ry: -Math.PI / 2, side: 1.1, need: 'A steady park bench', cue: ['Top of your back foot on the bench, front foot well forward.', 'Drop straight down over the front foot.', 'Switch legs halfway through.'] },
  ], { amt: 10, t: [1.6, 1.2], from: 0 }),
  core: same([
    { n: 'Bench knee tuck', ex: 'kneetuck', on: 'benchC', ry: Math.PI / 2, side: -1.15, amt: 10, need: 'A steady park bench', cue: ['Sit on the edge, hold it and lean back a little.', 'Pull your knees in to your chest.', 'Stretch your legs out without touching the ground.'] },
    { n: 'Hanging knee raise', ex: 'kneeraise', on: 'barB', hang: 1, fist: 1, amt: 8, need: 'A pull-up bar you can reach', cue: ['Hang with straight arms.', 'Lift your knees above your hips.', 'Lower slowly so you do not swing.'] },
    { n: 'Hanging leg raise', ex: 'legraise', on: 'barB', hang: 1, fist: 1, amt: 5, need: 'A pull-up bar you can reach', cue: ['Hang with straight arms and legs together.', 'Lift your straight legs to hip height.', 'Bend your knees a little if your back arches.'] },
  ], { t: [1.2, 1.6], from: 1, ry: 0, side: .85 }),
  stamina: same([
    { n: 'Brisk walk', v: 1.75, amt: 120, cue: ['Walk as if you are a little late.', 'Swing your arms and stand tall.', 'You should still be able to talk.'] },
    { n: 'Jog', v: 3, amt: 90, cue: ['Short, light steps.', 'Slow enough to speak in sentences.', 'Look ahead and mind other people on the path.'] },
    { n: 'Run', v: 5, amt: 60, cue: ['Warm up with a jog first.', 'Only a few words at a time at this speed.', 'Ease off over the last seconds, do not stop dead.'] },
  ], { path: 1, time: 1, side: .85, ex: 'march', need: 'A path or a quiet street' }),
};
// At the gym each muscle has three different stations. kg = share of body weight to start with (0: no weight to choose)
const lift = (n, st, ex, kg, need, cue, o = {}) => ({ n, st, ex, kg, need, cue, amt: 10, t: [1.2, 1.8], from: 1, side: .85, ...o });
export const GYM = {
  chest: [
    lift('Bench press', 'bench', 'bench', .32, 'Bench and barbell', ['Feet flat, shoulder blades pulled together.', 'Lower the bar to your chest with control.', 'Use a spotter or safety pins.'], { from: 0, t: [1.8, 1.2], side: 1, bar: 1 }),
    lift('Chest press', 'chestpress', 'chestpress', .32, 'Chest press machine', ['Set the seat so the handles are level with your chest.', 'Push until your arms are nearly straight.', 'Come back slowly. Keep your back on the pad.']),
    lift('Chest fly', 'pecdeck', 'pecdeck', .2, 'Chest fly machine', ['Handles at chest height, elbows a little bent.', 'Bring your hands together as if hugging a tree.', 'Open slowly until you feel a light stretch.'], { amt: 12 }),
  ],
  back: [
    lift('Lat pulldown', 'latpull', 'latpull', .38, 'Lat pulldown machine', ['Thighs under the pad, hands wider than your shoulders.', 'Pull the bar to the top of your chest.', 'Let it rise slowly until your arms are long.']),
    lift('Seated row', 'cablerow', 'cablerow', .36, 'Seated cable row', ['Feet on the plates, knees soft, back tall.', 'Pull the handle to your stomach.', 'Squeeze your shoulder blades, then reach forward slowly.'], { side: 1 }),
    lift('Pull-up', 'pull', 'pull', 0, 'Pull-up bar or assisted machine', ['Start from a full hang.', 'Pull your elbows down until your chin is near the bar.', 'Use a band or the assisted machine to reach your reps.'], { amt: 6, side: .62 }),
  ],
  shoulders: [
    lift('Overhead press', 'press', 'press', .22, 'Barbell', ['Bar at your collarbones, stomach tight.', 'Press up and finish with your head between your arms.', 'Do not lean back.'], { amt: 8, side: .62, bar: 1 }),
    lift('Shoulder press', 'shpress', 'shpress', .22, 'Shoulder press machine', ['Handles start level with your ears.', 'Press up without locking your elbows hard.', 'Lower slowly. Keep your ribs down.']),
    lift('Lateral raise', 'curl', 'raise', .05, 'Two light dumbbells', ['Stand tall, a light dumbbell in each hand.', 'Raise both arms to shoulder height.', 'Lower slowly. If you swing, go lighter.'], { amt: 12, side: .5, db: 1 }),
  ],
  arms: [
    lift('Dumbbell curl', 'curl', 'curl', .08, 'Two dumbbells', ['Elbows stay by your sides.', 'Curl up, then lower for two counts.', 'If you have to swing, go lighter.'], { side: .62, db: 1 }),
    lift('Triceps pushdown', 'cable', 'pushdown', .16, 'Cable tower, high pulley', ['Elbows pinned to your ribs.', 'Push the bar down until your arms are straight.', 'Let it rise slowly to chest height.'], { side: -1.7, amt: 12 }),
    lift('Cable curl', 'cable', 'cablecurl', .16, 'Cable tower, low pulley', ['Stand tall, palms up, elbows by your sides.', 'Curl the bar to your chest.', 'Lower slowly against the pull of the cable.'], { side: -1.7, amt: 12 }),
  ],
  legs: [
    lift('Back squat', 'squat', 'squat', .4, 'Squat rack', ['Bar on your upper back, feet shoulder width.', 'Sit back and down with your chest up.', 'Set the safety pins before every set.'], { from: 0, t: [1.8, 1.2], side: .62, bar: 1 }),
    lift('Leg press', 'legpress', 'legpress', .8, 'Leg press machine', ['Feet shoulder width in the middle of the plate.', 'Lower until your knees are at about 90 degrees.', 'Push through your heels. Do not snap your knees straight.'], { from: 0, t: [1.8, 1.3], side: 1.25 }),
    lift('Leg extension', 'legext', 'legext', .28, 'Leg extension machine', ['Knees in line with the hinge, pad above your ankles.', 'Straighten your legs and pause at the top.', 'Lower for two slow counts.'], { amt: 12, side: 1.1 }),
  ],
  core: [
    lift('Sit-up', 'situp', 'situp', 0, 'Mat', ['Knees bent, feet flat.', 'Roll up one part of your back at a time.', 'Lower with control instead of dropping.'], { amt: 12, side: 1.2 }),
    lift('Knee raise', 'captain', 'captain', 0, 'Knee raise chair', ['Forearms on the pads, back against the rest.', 'Lift your knees above your hips.', 'Lower slowly so you do not swing.']),
    lift('Ab crunch', 'abcrunch', 'abcrunch', .22, 'Ab crunch machine', ['Hold the handles beside your head.', 'Curl your ribs towards your hips.', 'Breathe out on the way down, return slowly.'], { amt: 12 }),
  ],
  stamina: [
    { n: 'Treadmill', st: 'run', ex: 'run', v: 2.6, side: 1.75, need: 'Treadmill', cue: ['Start slow and build up over the first minute.', 'Land under your body with short, quick steps.', 'Clip on the safety key if there is one.'] },
    { n: 'Exercise bike', st: 'bike', ex: 'bike', side: .4, need: 'Exercise bike', cue: ['Seat at hip height, knee slightly bent at the bottom.', 'Spin smoothly, about 80 turns a minute.', 'You should still be able to talk.'] },
    { n: 'Rowing machine', st: 'rower', ex: 'rower', need: 'Rowing machine', side: -1.1, cue: ['Push with your legs first, then lean back, then pull.', 'Go back in the opposite order.', 'Long, calm strokes beat fast ones.'] },
    { n: 'Elliptical', st: 'elliptical', ex: 'elliptical', side: -.4, need: 'Elliptical trainer', cue: ['Stand tall with your whole foot on the pedal.', 'Push and pull the handles.', 'Keep a pace you could hold for a long time.'] },
  ].map(x => ({ time: 1, amt: 300, side: .85, ...x })),
};
export const LEVEL = ['Easy', 'Medium', 'Hard'];
export const GAIN = [2.6, 3.6, 4.6];
// Later sets for the same muscle on the same day build less, so rest and variety win
export const FADE = [1, 1, .85, .6, .35, .2, .1];
export const REST = 45;
const two = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const noon = k => new Date(k + 'T12:00:00');
export const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
export const shiftDay = (k, n) => { const d = noon(k); d.setDate(d.getDate() + n); return dayKey(d); };
// Days in a row with at least one logged set, counting today only once it is trained
export function streak(days, today = dayKey()) { let k = days[today] ? today : shiftDay(today, -1), n = 0; while (days[k]) { n++; k = shiftDay(k, -1); } return n; }

// Spoken counting, so nobody has to look at the screen in the middle of a push-up
let voiceOn = true;
export const voice = {
  get on() { return voiceOn; }, set on(v) { voiceOn = v; if (!v) try { speechSynthesis.cancel(); } catch { } },
  say(t, cut = true) { if (!voiceOn) return; try { if (cut) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(t)); u.lang = 'en-US'; u.rate = 1.1; speechSynthesis.speak(u); } catch { } },
};
let lock = null;
export const awake = { async on() { try { lock ||= await navigator.wakeLock?.request('screen'); lock?.addEventListener?.('release', () => { lock = null; }); } catch { } }, off() { try { lock?.release(); } catch { } lock = null; } };
