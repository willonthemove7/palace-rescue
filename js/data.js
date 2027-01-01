/* Story data: names, dialogue and level layout. Change names here, then run
   `tools/make-voices.py` so the spoken lines match. */
(function (root) {
  const NAMES = {
    bonic: 'Bonic', lulu: 'Lulu', shado: 'Shado', shimmer: 'Shimmer',
    edwin: 'Edwin', striker: 'Striker', clanker: 'Clanker'
  };

  // voice, speed and pitch are used only by tools/make-voices.py (Kokoro voices).
  const SPEAKERS = {
    bonic:   { colour: '#12b5a5', voice: 'am_puck', speed: 1.1, pitch: 1.16 },
    lulu:    { colour: '#e8734a', voice: 'af_heart', speed: 1.0, pitch: 1.08 },
    shado:   { colour: '#6a5cff', voice: 'bm_george', speed: 0.92, pitch: 0.94 },
    shimmer: { colour: '#9a5bd0', voice: 'bm_fable', speed: 0.95 },
    edwin:   { colour: '#8a9a20', voice: 'bm_lewis', speed: 1.05, pitch: 1.08 },
    striker: { colour: '#b8652c', voice: 'am_onyx', speed: 0.9, pitch: 0.88 },
    clanker: { colour: '#5d7486', voice: 'am_echo', speed: 1.05, pitch: 1.2 }
  };

  const LINES = {
    intro1:   ['bonic',   'Wow! What a big, shiny palace!'],
    intro2:   ['shimmer', 'Your speed will be mine! Into the prison you go!'],
    intro3:   ['bonic',   'Help! Lulu! Shado!'],
    intro4:   ['lulu',    'Shado, {bonic} needs us!'],
    intro5:   ['shado',   'Then we go together.'],
    start:    ['lulu',    'Press the arrow to walk. Let us find {bonic}!'],
    door:     ['shado',   'The big doors are opening.'],
    star1:    ['lulu',    'A star! We need five for our team move.'],
    star:     ['lulu',    'Shiny!'],
    ready:    ['shado',   'Five stars. Our team move is ready.'],
    gap:      ['shado',   'A hole. Press jump!'],
    fell:     ['lulu',    'Oopsie! Let us try again.'],
    jelly:    ['lulu',    'Wobbly jelly! Jump over it!'],
    boing:    ['lulu',    'Squish! That tickles.'],
    hear:     ['lulu',    'Shado, did you hear that? Someone is coming!'],
    stay:     ['shado',   'Stay close. We will get through together.'],
    bonic1:   ['bonic',   'I am in here! Keep going, team!'],
    edwin1:   ['edwin',   'The prison is through this door! Or, perhaps not!'],
    edwin2:   ['shado',   'Hmm. I do not trust {edwin}.'],
    cupboard: ['lulu',    'This is not a prison. It is a broom cupboard!'],
    edwin3:   ['edwin',   'Tee hee! My mistake!'],
    right:    ['bonic',   'Not that way! This way!'],
    clank1:   ['clanker', 'Clink, clank! Who goes there?'],
    clank2:   ['lulu',    'Silly guards. Jump over them!'],
    bump:     ['clanker', 'Boop! Back you go!'],
    striker1: ['striker', 'Halt! Nobody passes this gate!'],
    need:     ['shado',   'We need more stars. Let us go back and look.'],
    team:     ['lulu',    'He is huge! Press the big star button!'],
    move1:    ['shado',   'Ready?'],
    move2:    ['lulu',    'Team move!'],
    dizzy:    ['striker', 'Whoa! The room is spinning. I need a little sit down.'],
    boss1:    ['shimmer', 'Stop right there! Nobody takes my prisoner!'],
    boss2:    ['lulu',    'Jump over his bubbles!'],
    boss3:    ['shado',   'When his shield goes away, press the star button!'],
    shield:   ['shado',   'Wait for the shield to go.'],
    boop:     ['shimmer', 'Bubble bounce! Tee hee!'],
    hit1:     ['shimmer', 'Ouch! My shiny star!'],
    hit2:     ['shimmer', 'Hey! Not my shoulder pads!'],
    hit3:     ['shimmer', 'All my shine is gone! Okay, okay. You win!'],
    beaten:   ['lulu',    'We beat {shimmer}! Now, to the prison!'],
    near:     ['bonic',   'You found me! Press the key button!'],
    locked:   ['shado',   'We must get closer.'],
    free:     ['bonic',   'I am free! Thank you, team!'],
    shimmerNo:['shimmer', 'Sorry. I only wanted to be fast like you.'],
    cheer:    ['lulu',    'Hooray! We did it!'],
    proud:    ['shado',   'Together, we can do anything.']
  };

  const text = id => LINES[id][1].replace(/\{(\w+)\}/g, (_, k) => NAMES[k]);

  // Level units are canvas pixels. The floor top is at y = 440.
  const LEVEL = {
    width: 6200,
    floor: 440,
    gaps: [[1420, 1540], [2000, 2120]],
    door: 900,
    jellies: [1750],
    edwin: 2420,
    cupboard: 2640,
    clankers: [{ min: 3150, max: 3500, speed: 70 }, { min: 3800, max: 4150, speed: 90 }],
    gate: 4800,
    // The showdown with Shimmer: where it starts and where Shimmer stands.
    boss: { start: 5000, x: 5360, hits: 3 },
    cell: 5700,
    // [x, height above floor]
    stars: [[480, 50], [700, 50], [1150, 50], [1480, 150], [1900, 50], [2060, 150],
            [2300, 50], [2900, 50], [3320, 170], [3650, 50], [3975, 170], [4350, 50]],
    starsNeeded: 5
  };

  const data = { NAMES, SPEAKERS, LINES, LEVEL, text };
  if (typeof module !== 'undefined') module.exports = data;
  else root.DATA = data;
})(this);
