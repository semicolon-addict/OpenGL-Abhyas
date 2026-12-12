/* lessons.js - the tracks and parts. Lessons are in lessons1-6.js */
(function (G) {
G.DSLessons = [];
/* tracks group the parts on the home page and in the sidebar */
G.DSTracks = [
  { id: 'data', name: 'Data structures and algorithms', text: 'Arrays, trees, hash tables, sorting, searching and pathfinding, each with the place in a game where you need it.', parts: ['data', 'algo'] },
  { id: 'graphics', name: 'Graphics', text: 'From the fixed-function pipeline to shaders, shadow maps and physically based materials.', parts: ['base', 'world', 'air', 'move', 'cinema', 'modern'] },
  { id: 'engine', name: 'Game engine', text: 'The loop, objects, physics, scripts and an editor with Dear ImGui. Everything comes together here.', parts: ['core', 'tools'] }
];
G.DSPartsList = [{ id: 'data', name: 'Data structures' }, { id: 'algo', name: 'Algorithms' }, { id: 'base', name: 'Graphics foundations' }, { id: 'world', name: 'Building the world' }, { id: 'air', name: 'Atmosphere' }, { id: 'move', name: 'Animation' }, { id: 'cinema', name: 'Cinema' }, { id: 'modern', name: 'Modern OpenGL' }, { id: 'core', name: 'Engine core' }, { id: 'tools', name: 'Editor and tools' }];
})(window);
