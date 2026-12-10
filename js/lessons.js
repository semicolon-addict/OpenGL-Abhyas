/* lessons.js - the parts, the demo timeline and the build plan. Lessons are in lessons1-6.js */
(function (G) {
G.DSLessons = [];
/* tracks group the parts on the home page and in the sidebar */
G.DSTracks = [
  { id: 'data', name: 'Data structures and algorithms', text: 'Arrays, trees, hash tables, sorting, searching and pathfinding, each with the place in a game where you need it.', parts: ['data', 'algo'] },
  { id: 'graphics', name: 'Graphics', text: 'From the fixed-function pipeline to shaders, shadow maps and physically based materials.', parts: ['base', 'world', 'air', 'move', 'cinema', 'modern'] },
  { id: 'engine', name: 'Game engine', text: 'The loop, objects, physics, scripts and an editor with Dear ImGui. Everything comes together here.', parts: ['core', 'tools'] }
];
G.DSPartsList = [{ id: 'data', name: 'Data structures' }, { id: 'algo', name: 'Algorithms' }, { id: 'base', name: 'Graphics foundations' }, { id: 'world', name: 'Building the world' }, { id: 'air', name: 'Atmosphere' }, { id: 'move', name: 'Animation' }, { id: 'cinema', name: 'Cinema' }, { id: 'modern', name: 'Modern OpenGL' }, { id: 'core', name: 'Engine core' }, { id: 'tools', name: 'Editor and tools' }];
G.DSScenes = [
  { from: 0, to: 24, name: 'Erid at dusk', f: 16, alt: 'Grace and Thembu on a brick plateau at sunset with a Marathi subtitle', text: 'Grace and Thembu talk on a brown brick plateau. Cliffs with moss, an arch, a still lake and a warm sky.', uses: ['transforms', 'hierarchy', 'terrain', 'lighting', 'sky', 'text'] },
  { from: 24, to: 33, name: 'Lift-off', f: 27, alt: 'The ship with two glowing yellow engines', text: 'The ship starts its engines, rises past the arch and the picture flashes white.', uses: ['blending', 'curves', 'easing', 'camera', 'montage'] },
  { from: 33, to: 45, name: 'Space', f: 40, alt: 'The ship leaves a red planet, drawing a yellow line behind it', text: 'The ship leaves the red planet with its path drawn as a line. A brick Earth grows ahead.', uses: ['voxels', 'curves', 'camera', 'lighting'] },
  { from: 45, to: 60, name: 'Landing on Kaas plateau', f: 53, alt: 'The ship lands in a large cloud of dust over a flowering plateau', text: 'The ship comes down over the flowers and a cloud of dust hides everything.', uses: ['particles', 'blending', 'easing', 'fog'] },
  { from: 60, to: 72, name: 'First steps', f: 71, alt: 'Grace walks on green studs with Thembu in a glass suit', text: 'We see the plateau once through Thembu, in grey. Then Grace walks with Thembu, who wears a glass suit.', uses: ['sonar', 'walking', 'blending', 'textures'] },
  { from: 72, to: 96, name: 'Sahyadri turns green', f: 94, alt: 'Green brick mountains with a low cloud and a beach', text: 'The camera crosses the sea to dry brown mountains. Clouds arrive and the mountains turn green.', uses: ['terrain', 'color', 'water', 'fog', 'sky'] },
  { from: 96, to: 101, name: 'Sonar vision', f: 99, alt: 'The studded ground in grey with scan lines and a dark rim', text: 'The world as Thembu senses it: grey, dark at the rim, with white scan lines and outlines.', uses: ['sonar', 'camera'] },
  { from: 101, to: 122, name: 'Rain', f: 109, alt: 'Thembu and Grace stand in heavy rain on the plateau', text: 'The sky goes dark and it pours. Lightning at 1:52. Grace and Thembu enjoy it.', uses: ['particles', 'fog', 'lighting', 'montage', 'shadows'] },
  { from: 122, to: 136, name: 'Peacock', f: 128, alt: 'A blue brick peacock with its fan open in a yellow field', text: 'A peacock opens its fan in the fields. We also see it once through sonar.', uses: ['nature', 'sonar', 'easing'] },
  { from: 136, to: 156, name: 'Falling feather', f: 144, alt: 'Grace looks up at a peacock feather falling over the paddy', text: 'A feather sways down over the paddy and Grace catches it.', uses: ['nature', 'curves', 'hierarchy'] },
  { from: 156, to: 196, name: 'Paddy to sunset', f: 191, alt: 'Paddy fields under a purple sky with Grace and Thembu far away', text: 'They play in the paddy while the light turns pink and purple.', uses: ['nature', 'sky', 'lighting', 'color', 'textures'] },
  { from: 196, to: 227, name: 'Stones and waterfall', f: 212, alt: 'Thembu and Grace jump on glowing blue discs on stone steps', text: 'They jump on glowing discs on the stones. A waterfall drops down the cliff.', uses: ['easing', 'water', 'blending', 'walking'] },
  { from: 227, to: 253, name: 'Steps to the house', f: 247, alt: 'Grace faces a white house with a red roof', text: 'A long stair leads to a house with a red roof. A voice calls: "Grace..."', uses: ['camera', 'transforms', 'depth', 'text'] },
  { from: 253, to: 273, name: 'Back on Erid', f: 262, alt: 'Grace sits beside Thembu on the brown plateau', text: 'It was a story. Thembu asks: "Grace... what happened?"', uses: ['lighting', 'hierarchy', 'text'] },
  { from: 273, to: 298, name: 'Memories', f: 280, alt: 'The peacock inside a soft white frame', text: 'The best moments return inside a soft white frame, each melting into the next.', uses: ['montage', 'easing', 'director'] },
  { from: 298, to: 310, name: 'Credits', f: 305, alt: 'White credits on a black screen', text: 'White names on black while the song ends.', uses: ['text', 'director'] }
];
const a = (id, t) => `<a href="#/lesson/${id}">${t}</a>`;
G.DSPlan = [
  `Make the window, ${a('depth', 'depth buffer')} and a <code>box()</code> function. Everything in the demo is a box.`,
  `Put one sun in the scene with ${a('lighting', 'normals and lighting')}. Without it the bricks look flat.`,
  `Build ${a('hierarchy', 'Grace and Thembu')} with push and pop, then make them ${a('walking', 'walk')}.`,
  `Write the ${a('director', 'director')} early, with empty scenes at the right times and the song playing. Now you can watch the demo from the first week.`,
  `Fill the sets one by one: ${a('terrain', 'terrain')}, ${a('textures', 'studs')}, ${a('sky', 'sky')}, ${a('voxels', 'planets')}. Keep each in a display list.`,
  `Move the camera and ship along ${a('curves', 'curves')} with ${a('easing', 'easing')}.`,
  `Add the weather: ${a('fog', 'fog')}, ${a('particles', 'rain and dust')}, ${a('color', 'the green change')}, ${a('water', 'sea and waterfall')}.`,
  `Finish with ${a('sonar', 'sonar')}, ${a('montage', 'crossfades')}, ${a('text', 'subtitles')} and the credits.`
];
})(window);
