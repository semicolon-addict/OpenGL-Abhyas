/* lessons6.js - how a game engine is built */
(function (G) {
const r = String.raw, add = (part, l) => G.DSLessons.push(Object.assign({ part, shots: [] }, l));

/* ================= ENGINE CORE ================= */
add('core', { id: 'loop', title: 'The game loop and the fixed time step', short: 'Game loop',
algos: 'Delta time, accumulator, interpolation, profiler', use: 'The heart of every engine',
lede: 'An engine is a loop: read input, move the world, draw it. The hard question is how far to move the world each time.',
idea: r`<p>If you move things by a fixed amount per frame, the game runs twice as fast on a 120 Hz screen. So multiply by the time that passed, <b>delta time</b>. For a spinning coin that is enough.</p>
<p>Physics is different. With long steps a ball falls too far before you notice the floor, and errors depend on the frame rate. Two players with different computers get different results.</p>
<p>The answer is the <b>accumulator</b>. Collect the real time that has passed. Take out steps of exactly 1/60 s while enough is there. On a fast screen some frames run no step, on a slow computer some run three. The physics always sees the same step.</p>
<p>What is left over, less than one step, can be used to draw <b>between</b> the last two states. Then motion stays smooth at 144 Hz with 60 physics steps.</p>`,
maths: r`$$saved = saved + dt, \quad steps = \left\lfloor \frac{saved}{h} \right\rfloor, \quad saved = saved - steps \cdot h$$ $$k = \frac{saved}{h}, \quad x_{draw} = x_{before} + (x_{now} - x_{before}) \cdot k$$
<p>Speed first, then position. This order is called semi-implicit Euler and it keeps orbits and springs stable:</p>$$v = v + a h, \quad x = x + v h$$
<div class="worked"><p><b>Worked example.</b> $h = 16.7$ ms. The last frame took 40 ms and 5 ms were saved.</p><p>$saved = 45$. Two steps use 33.3. Left: 11.7 ms, so $k = 0.7$. Draw 70% of the way from the previous state to the current one.</p></div>`,
code: r`<c>
float dt = std::min(clock.seconds(), 0.1f);   // after a breakpoint do not simulate a minute
saved += dt;
while (saved >= STEP)
{
    for (Body& b : bodies) b.before = b.position;
    physics(STEP);
    saved -= STEP;
}
float k = saved / STEP;
for (Body& b : bodies) draw(b, mix(b.before, b.position, k));
</c><p>The <code>min</code> is important. If a step takes longer than the time it simulates, the saved time grows with each frame and the game freezes. People call it the spiral of death.</p>`,
tryit: r`<ol><li>Set the frames per second to 10 and wait. The left ball climbs higher and higher, the other two do not.</li><li>Compare the middle and the right ball at 25 fps. One jumps, one glides.</li><li>Change <code>STEP</code> to 1/15. Now the interpolation has more to do.</li></ol>`,
bugs: [['The game runs faster on another computer', 'Something moves per frame and not per second. Search for updates without dt.'], ['It freezes after a long loading time', 'The accumulator tries to catch up. Limit dt.'], ['Small shaking although the frame rate is high', 'You draw the physics state without interpolation.']],
engine: r`<p><code>Game::update</code> in <code>physics.cpp</code> takes any dt and runs whole steps. It draws the newest state without interpolation. Adding <code>before</code> to <code>Transform</code> and blending in the renderer is a good first change.</p><p>The Profiler measures with one line at the start of a scope: <code>Timed t("Physics");</code></p>`,
quiz: [['144 Hz screen, 60 Hz physics. How many steps does a typical frame run?', ['Always one', 'Zero or one', 'Two or three'], 1, 'Frames come faster than steps.'], ['Why limit dt?', ['To save battery', 'So that one long frame does not cause many steps', 'To make it deterministic'], 1, 'Otherwise the next frame is even longer.'], ['What is k for?', ['To choose the number of steps', 'To draw between two physics states', 'To slow down the game'], 1, 'It is the part of a step that has passed already.']],
practice: [['Add slow motion.', 'Multiply dt by 0.3 before adding it to the accumulator. The step stays the same, there are only fewer of them.'], ['Make a camera glide to its target the same way at any frame rate.', '<code>camera = mix(camera, target, 1 - expf(-speed * dt))</code>. A fixed 0.1 per frame would depend on the frame rate.']],
sample: 'loop' });

add('core', { id: 'memory', title: 'Memory: arenas, pools and handles', short: 'Memory',
algos: 'Bump allocator, pool, generation handles, alignment', use: 'Per-frame data, entities, particles',
lede: 'new and delete are general tools, and general tools are slow. A game knows more: this lives for one frame, these are all the same size. Use that knowledge.',
idea: r`<p>An <b>arena</b> is one large block and a number: how much is used. Asking for memory moves the number forward. At the end of the frame, set it back to 0 and everything is free. There is nothing to leak and nothing to forget.</p>
<p>A <b>pool</b> holds many objects of one type in an array. Freed slots go to a free list.</p>
<p>Pointers into a pool are dangerous: the object dies, the slot is used again, and your pointer now leads to a stranger. So use a <b>handle</b>: the slot number and a <b>generation</b>. Each time a slot is freed, its generation goes up. An old handle no longer matches and you get <code>nullptr</code> instead of a strange bug.</p>`,
maths: r`<p>Data must start at a multiple of its alignment $a$ (a power of two):</p>$$aligned = (p + a - 1) \; \& \; \sim(a - 1)$$
<p>A 32-bit handle can be split into bits, for example 20 for the slot and 12 for the generation:</p>$$2^{20} = 1{,}048{,}576 \text{ slots}, \quad 2^{12} = 4096 \text{ lives}$$
<div class="worked"><p><b>Worked example.</b> $p = 13$, $a = 8$: $(13 + 7) = 20$, which is 10100 in binary. Clear the last three bits: 10000 = 16.</p><p>struct { char a; double b; char c; } needs 24 bytes. With b first it needs 16. Order the members from large to small.</p></div>`,
code: r`<c>
template <class T> T* Arena::take(size_t n)
{
    size_t at = (used + alignof(T) - 1) & ~(alignof(T) - 1);
    if (at + n * sizeof(T) > block.size()) return nullptr;
    used = at + n * sizeof(T);
    return reinterpret_cast<T*>(block.data() + at);
}

Item* list = frameArena.take<Item>(objects.size());   // no delete anywhere
...
frameArena.reset();                                   // first line of the next frame
</c><p>Only put plain data into an arena. A <code>std::string</code> in it would never run its destructor.</p>`,
tryit: r`<ol><li>Make the arena 300 floats large and read what happens in frame 1.</li><li>Remove <code>life++</code>. The missile now follows the rat.</li><li>Write <code>count()</code> for the pool without looping over all items.</li></ol>`,
bugs: [['Data changes by itself in the next frame', 'A pointer into the arena was kept after <code>reset</code>.'], ['Rare crash after an object dies', 'A raw pointer to a dead object. Use handles and test the result.'], ['Memory grows all the time', 'Look at the heap line in the IDE console, or use <code>_CrtDumpMemoryLeaks()</code> in Visual C++.']],
engine: r`<p><code>core.h</code> has the frame arena, 8 MB, used for the draw list, instance data and particles. The Profiler shows its peak. <code>Entity</code> in <code>scene.h</code> is exactly the handle described here.</p>`,
quiz: [['How do you free one single object in an arena?', ['delete', 'You cannot, only all at once', 'Move the last one into its place'], 1, 'That limit is what makes it so fast.'], ['What does the generation protect from?', ['Two threads', 'Old handles to a slot that was used again', 'Full memory'], 1, 'The numbers no longer match.'], ['Align 21 to 16?', ['16', '24', '32'], 2, 'Always up to the next multiple.']],
practice: [['Why two arenas for data that must survive one frame?', 'Swap them: the data of the last frame stays readable while the new frame fills the other one.'], ['How can you get to the next free bullet without a free list?', 'Use a ring: overwrite the oldest one. For effects nobody will notice.']],
sample: 'memory' });

add('core', { id: 'ecs', title: 'Entities, components and systems', short: 'ECS',
algos: 'Sparse set, composition, data-oriented design', use: 'The way Unity, Unreal Mass, Bevy and others store objects',
lede: 'Is a burning, moving, talking barrel a Barrel, a Vehicle or a Character? With components you never need to answer that.',
idea: r`<p>With classes, you build a tree: Object, MovingObject, Enemy, FlyingEnemy. Soon something belongs to two branches and the tree breaks.</p>
<p>The other way is to <b>put things together</b>. An <b>entity</b> is only a number. A <b>component</b> is plain data: position, velocity, health. A <b>system</b> is a function that goes over all entities with certain components. A barrel burns because it has a Fire component. Remove it, and the fire is out.</p>
<p>It is also fast. Each kind of component lives in its own tight array, and a system reads only what it needs.</p>
<p>The <b>sparse set</b> makes it work: an array <code>where</code> leads from the entity to the place in the data, and an array <code>owner</code> leads back. Adding, removing and finding are O(1), and the data never has holes.</p>`,
maths: r`<p>The rule that is always true:</p>$$owner[where[e]] = e, \quad where[owner[i]] = i$$
<p>Removing entity $e$ with the last place $L$:</p>$$hole = where[e], \quad data[hole] = data[L], \quad owner[hole] = owner[L], \quad where[owner[L]] = hole$$
<div class="worked"><p><b>Worked example.</b> Why tight arrays are fast. 10,000 enemies, each object 200 bytes, and you only need the position, 12 bytes.</p><p>Objects one after another: each one touches at least one new cache line, 10,000 lines.</p><p>Only positions: $10000 \cdot 12 / 64 = 1875$ lines. More than five times less memory to read.</p></div>`,
code: r`<c>
Entity barrel = scene.create("Barrel");
scene.add<Transform>(barrel).position = { 3, 0, 1 };
scene.add<MeshRenderer>(barrel).mesh = "models/barrel.obj";
scene.add<RigidBody>(barrel).mass = 20;

for (int i = 0; i < bodies.size(); i++)             // a system
{
    Entity e = bodies.owner[i];
    Transform* t = transforms.get(e);               // has it got one?
    if (t) t->position += bodies.data[i].velocity * dt;
}
</c><p>Loop over the <b>smallest</b> pool and look up the others.</p>`,
tryit: r`<ol><li>Follow the output: which entity takes the place of the tree, and what happens to <code>where</code>?</li><li>Give the tree a velocity. You do not change a class, you only add data.</li><li>Write a <code>removeVelocity</code> with the same swap.</li></ol>`,
bugs: [['An entity is skipped in a loop', 'A component was removed during the loop and the last one took its place. Collect what has to go and remove it at the end.'], ['A reference is suddenly wrong', 'Adding a component may move the array. Get the pointer again.'], ['The update order is a mystery', 'Systems depend on each other. Write the order down in one place: scripts, physics, world matrices, draw.']],
engine: r`<p><code>Pool&lt;T&gt;</code> in <code>scene.h</code> is this sparse set as a template, with one pool for each of nine component types. Objects that are destroyed by a script wait in <code>doomed</code> until the step is over.</p>`,
quiz: [['What is an entity?', ['An object with functions', 'A number', 'A list of pointers'], 1, 'Everything else is in the pools.'], ['You remove a component from the middle. What moves?', ['All behind it', 'The last one', 'Nothing'], 1, 'Swap and pop, and one entry in where.'], ['Position pool: 5,000, velocity pool: 100. Which loop?', ['Over positions', 'Over velocities', 'Over all entities'], 1, '100 steps instead of 5,000.']],
practice: [['How would you add poison that hurts for 5 seconds?', 'A Poison component with damage and time left. Its system lowers the health and removes the component when the time is over.'], ['When is ECS not worth it?', 'For a handful of unique things, such as the menu or the score. A plain struct is simpler.']],
sample: 'ecs' });

add('core', { id: 'scenegraph', title: 'Scene graph and world matrices', short: 'Scene graph',
algos: 'Local and world space, re-parenting, matrix inverse', use: 'The Hierarchy window, hands that hold things',
lede: 'The hat follows the head, the head follows the body. Every object stores only where it is relative to its parent, and the engine multiplies the rest.',
idea: r`<p>You know this from <code>glPushMatrix</code>. The difference is that the tree is now <b>data</b>. You can show it in a window, save it, and change it while the program runs.</p>
<p>Each node has a <b>local</b> transform. The <b>world</b> matrix is the parent's world matrix times the local one. Visit parents before children and each node needs one multiplication.</p>
<p><b>Re-parenting</b>: when Grace picks up a cup, the cup becomes a child of the hand. It must not jump. Its world matrix has to stay the same, so its local transform must change. That needs the inverse of the new parent.</p>`,
maths: r`$$W_{child} = W_{parent} \cdot L_{child}, \quad L = T \cdot R \cdot S$$
<p>New parent, same place in the world:</p>$$L_{new} = W_{newparent}^{-1} \cdot W_{child}$$
<div class="worked"><p><b>Worked example.</b> The hand is at (5, 2, 0) and turned by 90° around y. The cup stands at (5, 2, −1).</p><p>Move: (5, 2, −1) − (5, 2, 0) = (0, 0, −1). Turn back by −90°: (0, 0, −1) becomes (1, 0, 0).</p><p>The cup's new local position is (1, 0, 0).</p></div>`,
code: r`<c>
void updateWorld()
{
    for (Node& n : nodes)                        // sorted so that parents come first
        n.world = n.parent < 0 ? local(n) : nodes[n.parent].world * local(n);
}
bool setParent(int child, int parent)
{
    if (isInside(parent, child)) return false;   // no circles
    Mat4 world = nodes[child].world;
    setLocal(child, inverse(nodes[parent].world) * world);
    nodes[child].parent = parent;
    return true;
}
</c>`,
tryit: r`<ol><li>Stop the animation and turn only the <b>arm</b>. Everything after it follows.</li><li>Drag the local position of the <b>hand</b> and compare it with the world position.</li><li>Change the parent of a finger to 0 in <code>initialize</code>. Where is it now, and why?</li></ol>`,
bugs: [['Children are one frame late', 'A child was updated before its parent.'], ['Children become crooked when the parent is turned', 'The parent has a different scale on each axis. Keep the scale in a child that holds only the mesh.'], ['The program hangs', 'An object became its own grandparent. Check before linking.']],
engine: r`<p><code>scene.cpp</code>: <code>updateWorld</code> walks the tree with its own stack, and <code>setParent</code> keeps the object in its place. Drag an object onto another one in the Hierarchy to see both.</p>`,
quiz: [['A child has local position (0, 1, 0). The parent moves by (3, 0, 0). What changes for the child?', ['The local position', 'The world position', 'Both'], 1, 'That is the point of the tree.'], ['How many matrix products for 1,000 nodes?', ['About 1,000', 'About 10,000', '1,000,000'], 0, 'One for each node, if the parents are done first.'], ['Why an inverse when the parent changes?', ['To undo the new parent, so that the object stays where it is', 'To undo the old parent', 'To speed it up'], 0, 'The new world matrix must equal the old one.']],
practice: [['Only 5 of 10,000 objects moved. How do you avoid the rest?', 'A dirty flag. Mark the node and everything below it, and compute only marked ones.'], ['How do you find the world position of the mouse in local space of an object?', 'Multiply it by the inverse of the object\'s world matrix.']],
sample: 'scenegraph' });

add('core', { id: 'quaternion', title: 'Quaternions without fear', short: 'Quaternions',
algos: 'Axis and angle, quaternion product, slerp', use: 'Smooth turning, cameras, skeletal animation',
lede: 'Three angles are easy to type and bad to blend. A quaternion stores the same turn as one axis and one angle, and it blends perfectly.',
idea: r`<p>Any orientation can be reached with a <b>single</b> turn around the right axis. A quaternion is this axis and angle, packed into four numbers $(w, x, y, z)$.</p>
<p>With three angles (Euler angles) there are two problems. When the middle one is at 90°, two of the axes are the same and you lose a direction: <b>gimbal lock</b>. And blending three angles makes the object swing through strange poses.</p>
<p><b>Slerp</b> blends two quaternions along the shortest way with an even speed. That is what animation systems use for every bone in every frame.</p>
<p>In practice you need five operations: make one from an axis and an angle, multiply two, blend two, normalise, convert to a matrix. You never look at the four numbers.</p>`,
maths: r`<p>Turn by $\theta$ around the unit axis $\vec{a}$:</p>$$q = \left( \cos\frac{\theta}{2}, \; a_x \sin\frac{\theta}{2}, \; a_y \sin\frac{\theta}{2}, \; a_z \sin\frac{\theta}{2} \right)$$
<p>First $q_1$, then $q_2$: $\; q = q_2 \cdot q_1$. Going back is $(w, -x, -y, -z)$. Blending with angle $\phi$ between them, $\cos\phi = q_1 \cdot q_2$:</p>$$slerp(t) = \frac{\sin((1-t)\phi)}{\sin\phi} q_1 + \frac{\sin(t\phi)}{\sin\phi} q_2$$
<div class="worked"><p><b>Worked example.</b> 90° around y: $\theta / 2 = 45°$, so $q = (0.707, 0, 0.707, 0)$.</p><p>Twice: $w = 0.707 \cdot 0.707 - 0.707 \cdot 0.707 = 0$ and $y = 2 \cdot 0.5 = 1$. That is $(0, 0, 1, 0)$: $\cos(\theta/2) = 0$, so 180°. Right.</p></div>`,
code: r`<c>
orientation = fromAxis({ 0, 1, 0 }, speed * dt) * orientation;   // turn around the world's y
orientation = orientation * fromAxis({ 0, 1, 0 }, speed * dt);   // around its own y
orientation = normalize(orientation);                            // now and then, against rounding errors

// look where you walk, without snapping
Quat want = lookRotation(velocity);
orientation = slerp(orientation, want, 1 - expf(-10 * dt));
</c><p>$q$ and $-q$ are the same turn. If the dot product is negative, flip one of them, or slerp takes the long way round.</p>`,
tryit: r`<ol><li>Watch both trails. The left one bends, the right one is a clean arc.</li><li>Set <b>from</b> to (0, 0, 0) and <b>to</b> to (0, 170, 0). With only one axis both ways agree.</li><li>Remove the line with <code>d &lt; 0</code> and find two poses where the right plane takes the long way.</li></ol>`,
bugs: [['The object becomes distorted', 'The quaternion is no longer of length 1. Normalise it.'], ['It turns around the wrong axis', 'The order of the product. Left side: world axes. Right side: own axes.'], ['The Inspector shows strange angles', 'Different angles can mean the same turn: (180, 0, 180) is (0, 180, 0). Keep the typed angles next to the quaternion.']],
engine: r`<p><code>Transform</code> stores both: the angles for the Inspector and the quaternion for the maths. The quaternion functions are in <code>math3d.h</code>, and the tests check that angles survive the way there and back.</p>`,
quiz: [['Why half the angle?', ['It is a habit', 'The quaternion is applied twice, on both sides of the vector', 'To stay below 1'], 1, "The turned vector is q · v · q⁻¹."], ['What does the product a · b do?', ['First a, then b', 'First b, then a', 'The average'], 1, 'The same order as with matrices.'], ['What is gimbal lock?', ['Two of three axes become the same', 'The camera hits a wall', 'A quaternion of length 0'], 0, 'One direction of turning is lost.']],
practice: [['Limit a tank turret to 60° per second.', 'Find the angle to the target: $2 \\arccos |q_1 \\cdot q_2|$. Slerp with $t = min(1, 60 \\cdot dt / angle)$.'], ['How much memory for 60 bones and 1,000 keyframes?', 'Quaternion and position: 7 floats. 60 · 1000 · 28 = 1.68 MB. With matrices it would be 3.84 MB.']],
sample: 'quaternion' });

add('core', { id: 'collision', title: 'Collision detection and response', short: 'Collision and physics',
algos: 'AABB, SAT, impulses, friction, iterative solver', use: 'Players on platforms, crates, balls, triggers',
lede: 'First find out that two things touch, how deep and in which direction. Then change their speeds so that they stop doing it.',
idea: r`<p><b>Detection.</b> Two boxes do not touch if there is a gap between them on <b>any</b> axis. So look for a gap. If there is none, the axis with the smallest overlap is the direction to push: the contact <b>normal</b>.</p>
<p>For a ball and a box, clamp the centre of the ball to the box. That is the closest point. Compare its distance with the radius.</p>
<p><b>Response.</b> An <b>impulse</b> changes the speeds at once. It works along the normal, it is equal for both and opposite, and it is divided by the mass: heavy things change little. An object with inverse mass 0 cannot be moved, which is how floors are made.</p>
<p><b>Friction</b> is a second impulse along the surface. It can never be larger than the pressing impulse times the friction value.</p>
<p>In a pile, solving one contact breaks the next one. So go over all contacts several times. After a few rounds it settles.</p>`,
maths: r`<p>With relative speed $v_r = v_b - v_a$, normal $n$ from a to b, bounce $e$:</p>$$j = \frac{-(1 + e) \, (v_r \cdot n)}{1/m_a + 1/m_b}$$ $$v_a = v_a - \frac{j}{m_a} n, \quad v_b = v_b + \frac{j}{m_b} n$$
<p>Friction along the tangent $t$, limited by Coulomb's law:</p>$$j_t = clamp\left( \frac{-(v_r \cdot t)}{1/m_a + 1/m_b}, \; -\mu j, \; \mu j \right)$$
<div class="worked"><p><b>Worked example.</b> A ball of 2 kg falls with 6 m/s on the floor, $e = 0.5$. The normal from floor to ball is (0, 1), and the floor has $1/m = 0$.</p><p>$v_r \cdot n = -6$. $j = 1.5 \cdot 6 / 0.5 = 18$.</p><p>New speed: $-6 + 18 / 2 = 3$ m/s upwards. Half of 6, as it should be.</p></div>`,
code: r`<c>
Hit hit = test(a, b);
if (!hit.touching) return;
float along = dot(b.v - a.v, hit.normal);
if (along < 0)                                       // only if they come closer
{
    float j = -(1 + bounce) * along / (a.inverseMass + b.inverseMass);
    a.v -= hit.normal * (j * a.inverseMass);
    b.v += hit.normal * (j * b.inverseMass);
}
// the positions are a little wrong as well: push out part of the overlap
float push = std::max(hit.depth - 0.01f, 0.0f) * 0.4f / (a.inverseMass + b.inverseMass);
</c>`,
tryit: r`<ol><li>Throw balls at the tower. Then set the solver rounds to 1 and start again: the tower sinks into itself.</li><li>Set friction to 0 and 1.</li><li>Give one box the mass 50 in <code>scene</code>.</li></ol>`,
bugs: [['Fast bullets fly through walls', 'In one step the bullet jumps from one side to the other. Use smaller steps, or cast a ray along the path.'], ['Boxes on the floor never come to rest', 'Bounce is applied to tiny speeds. Use 0 below about 1 m/s.'], ['The player sticks to walls', 'Friction works on side contacts while you push against them. Give the player low friction.']],
engine: r`<p><code>physics.cpp</code> does this in 3D with boxes and spheres, 6 rounds for each step, contact with the terrain, and triggers that report a touch without pushing. Bodies do not tip over: rotation is the next big step, and Randy Gaul and Erin Catto have written good articles about it.</p>`,
quiz: [['Two boxes overlap 0.5 in x and 0.1 in y. What is the normal?', ['Along x', 'Along y', 'Diagonal'], 1, 'The smallest push that separates them.'], ['Why inverse mass?', ['Immovable things become a simple 0', 'It saves memory', 'Mass can be negative'], 0, 'No special case and no division by infinity.'], ['What is a trigger?', ['A very light body', 'A shape that reports contacts but does not push', 'A contact with sound'], 1, 'Coins, doors, checkpoints.']],
practice: [['Test a ball against a triangle.', 'Find the closest point on the triangle to the centre and compare the distance with the radius, the same idea as with the box.'], ['Two balls of equal mass hit head-on with e = 1. Result?', 'They swap their speeds. The formula gives j = m · |v_r|.']],
sample: 'collision' });

add('core', { id: 'scripts', title: 'Scripts, events and input', short: 'Scripts and events',
algos: 'Function table, observer, state machine', use: 'Everything that makes it a game',
lede: 'The engine should not know what a coin is. Behaviours are functions you attach, and events let things talk without knowing each other.',
idea: r`<p>A <b>behaviour</b> is a function that gets an object and the time step. Store a function pointer, or a number into a table of functions. In the editor it becomes a dropdown: attach <i>Spin</i> and the object spins. In Unity this is a MonoBehaviour with <code>Update</code>.</p>
<p>When the player takes a coin, the score goes up, a sound plays, sparks fly. If the coin calls all of them, it must know all of them. With <b>events</b>, the coin says "coin taken" and everyone who is interested has signed up before. This is the <b>observer</b> pattern.</p>
<p>Put the events in a <b>queue</b> and deliver them after all objects were updated. Then nobody disappears in the middle of a loop.</p>
<p>Characters often have <b>states</b>: wait, chase, attack, flee. Write down the states and what leads from one to the other. Each state is a few lines.</p>`,
maths: r`<p>Walking diagonally must not be faster. The keys give $(1, 1)$ with length $\sqrt{2}$, so normalise:</p>$$\vec{d} = \frac{(x, y)}{\sqrt{x^2 + y^2}}$$
<p>The jump speed that reaches height $h$:</p>$$v = \sqrt{2 g h}$$
<div class="worked"><p><b>Worked example.</b> Jump height 1.8 m: $v = \sqrt{2 \cdot 9.81 \cdot 1.8} = 5.94$ m/s. Time in the air: $2 v / g = 1.21$ s.</p><p>Many games use stronger gravity for the way down, because real jumps feel slow.</p></div>`,
code: r`<c>
static void spin(Context& c)
{
    c.transform.setRotation(Quat::axisAngle(c.script.axis, c.script.speed * c.dt) * c.transform.rotation);
}
struct Entry { const char* name; void (*run)(Context&); };
static const Entry list[] = { { "Spin", spin }, { "Bob", bob }, { "Player", player } };

for (Script& s : scripts) list[s.kind].run(context);    // the engine only knows the table
</c><p>Real engines load behaviours from a DLL or use a language such as C# or Lua, so you can change them while the game runs. The table stays the same idea.</p>`,
tryit: r`<ol><li>Click the picture and play. Then add a third listener for <code>COIN</code> that makes the chaser wait again.</li><li>Add a state to the chaser: run away for two seconds after it has hurt you.</li><li>Remove the division by <code>n</code> in <code>player</code> and walk diagonally.</li></ol>`,
bugs: [['Holding a key fires a hundred times', 'You test "is down" but mean "was just pressed". Compare with the state of the last frame.'], ['Crash after something was destroyed', 'It was removed while others still looped over it. Mark it and remove it at the end.'], ['Event after event without end', 'A listener sends the event it listens to. Deliver only those that were in the queue at the start.']],
engine: r`<p><code>scripts.cpp</code> has eight behaviours. To write your own, add a function and one line in the list. It appears in the Inspector by itself, with speed, amount and axis to set.</p>`,
quiz: [['Who knows the score in the sample?', ['The coin', 'The listener addScore', 'The player'], 1, 'The coin only sends COIN.'], ['Why deliver events after the update?', ['It is faster', 'No list changes while it is being walked', 'The order is random otherwise'], 1, 'Listeners create and remove objects.'], ['Speed 5 m/s, both keys W and D. Speed without normalising?', ['5', '7.07', '10'], 1, '5 · √2.']],
practice: [['Let the player jump even if the key was pressed slightly too early.', 'Store the time of the press. On landing, jump if it is less than 0.1 s ago. This is called input buffering.'], ['Draw the states of a guard.', 'Patrol → sees player → Chase → lost for 3 s → Search → nothing found → Patrol.']],
sample: 'scripts' });

add('core', { id: 'culling', title: 'Culling and the render queue', short: 'Culling',
algos: 'Frustum planes, bounding spheres, sort keys', use: 'Large worlds at 60 fps',
lede: 'The fastest triangle is the one you never send. Find out what the camera can see before the graphics card has to.',
idea: r`<p>The camera sees a pyramid with its top cut off, the <b>frustum</b>. It has six planes. Put a sphere around each object. If the sphere lies completely behind one plane, skip the object. This is about six dot products, far cheaper than drawing it.</p>
<p>You do not need to build the planes from angles. They are hidden in the view-projection matrix: each one is the sum or the difference of two rows.</p>
<p>What is left goes into a <b>render queue</b> and is sorted:</p><ul><li>solid objects by material and mesh, to change as little state as possible, or from near to far, so that hidden pixels are rejected early,</li><li>transparent ones from far to near, because blending needs that order.</li></ul>`,
maths: r`<p>A point is visible when $-w \le x \le w$ after the matrix, and the same for $y$ and $z$. With rows $r_1$ to $r_4$ of the matrix:</p>$$x + w \ge 0 \; \Rightarrow \; (r_4 + r_1) \cdot p \ge 0$$
<p>So $r_4 + r_1$ is the left plane, $r_4 - r_1$ the right one, $r_4 \pm r_2$ bottom and top, $r_4 \pm r_3$ near and far. Divide by the length of the normal. Then a sphere with centre $c$ and radius $R$ is outside when</p>$$n \cdot c + d \lt -R$$
<div class="worked"><p><b>Worked example.</b> Plane normal (0.8, 0, −0.6), d = 1. Sphere at (−4, 0, 2), radius 2.</p><p>$0.8 \cdot (-4) - 0.6 \cdot 2 + 1 = -3.4$. That is less than −2: not visible.</p></div>`,
code: r`<c>
bool visible(Vec3 p, float radius)
{
    for (const Plane& plane : planes)
        if (dot(plane.n, p) + plane.d < -radius) return false;
    return true;                     // inside, or crossing a plane: draw it
}
// one number that sorts by material first, then mesh, then distance
uint64_t key = (uint64_t)material << 48 | (uint64_t)mesh << 32 | (uint64_t)(depth * 1000);
</c>`,
tryit: r`<ol><li>Watch the map in the corner: yellow boxes are drawn. Switch culling off and read the number.</li><li>Set <code>visible</code> to use <code>0</code> in place of <code>-radius</code>. Boxes vanish at the edge of the screen.</li><li>Change the field of view from 55 to 25 and compare the count.</li></ol>`,
bugs: [['Objects vanish at the edge', 'The sphere is too small. Use the largest scale of the object.'], ['Shadows of objects behind you are missing', 'You culled with the camera in the shadow pass too. Use the frustum of the sun there.'], ['No gain', 'Everything is in view, or the time is spent in pixels. Measure before you optimise.']],
engine: r`<p><code>Frustum</code> in <code>math3d.h</code> and <code>drawItems</code> in <code>renderer.cpp</code>. The same list is drawn twice, once culled with the sun and once with the camera. The Profiler shows <b>Objects drawn</b> and <b>Culled</b>.</p>`,
quiz: [['A sphere crosses one plane. What do you do?', ['Skip it', 'Draw it', 'Cut it in half'], 1, 'A part of it may be visible.'], ['How are transparent objects sorted?', ['Near to far', 'Far to near', 'By material'], 1, 'Each one is blended over what is behind it.'], ['Where do the planes come from?', ['From the rows of the view-projection matrix', 'From the depth buffer', 'From the mesh'], 0, 'No angles needed.']],
practice: [['A city with 100,000 objects. Testing each one takes too long.', 'Group them in a grid or a tree of boxes. If a box is outside, everything in it is.'], ['What is occlusion culling?', 'Skipping things that are inside the frustum but hidden behind others, for example a room behind a wall.']],
sample: 'culling' });

/* ================= EDITOR AND TOOLS ================= */
add('tools', { id: 'editorui', title: 'Editor windows with Dear ImGui', short: 'Editor with ImGui',
algos: 'Immediate mode, IDs, docking layout, Scene in a texture', use: 'Hierarchy, Inspector, Project, Console',
lede: 'In an immediate-mode interface there are no button objects. You call Button in each frame, and it tells you whether it was clicked. That makes tools very quick to write.',
idea: r`<p>In a classic interface you create widgets, keep them, and copy data into them and out of them. In <b>immediate mode</b> the code that draws a slider is the code that reads it. The panel always shows the present state, because it is built again 60 times a second.</p>
<p>A Unity-like editor is four windows around the same data:</p><ul><li><b>Hierarchy</b>: a recursive tree of <code>TreeNodeEx</code>.</li><li><b>Inspector</b>: one block for each component of the selected object.</li><li><b>Scene</b>: the 3D picture. Draw into a framebuffer, then <code>ImGui::Image</code>.</li><li><b>Project</b> and <b>Console</b>: lists.</li></ul>
<p>They do not talk to each other. All of them read one variable: <code>selected</code>.</p>
<p>ImGui must know which widget is which between frames. It uses the label as an <b>ID</b>. Two buttons named "Delete" are the same one for it, so put <code>PushID(i)</code> around each row of a list.</p>`,
maths: r`<p>A widget is a rectangle and two remembered IDs, <i>hot</i> (the mouse is over it) and <i>active</i> (it is held):</p>$$clicked = released \; \text{and} \; hot = id \; \text{and} \; active = id$$
<p>The ID is a hash of the label and everything on the ID stack. ImGui textures start at the top, OpenGL ones at the bottom, so the picture must be flipped:</p>$$uv_0 = (0, 1), \quad uv_1 = (1, 0)$$
<div class="worked"><p><b>Worked example.</b> From mouse to scene: the mouse is at (760, 300), the Scene picture starts at (310, 120) and is 900 × 600 pixels large.</p><p>$u = (760 - 310) / 900 = 0.5$, $v = (300 - 120) / 600 = 0.3$. In −1 to 1: $x = 0$, $y = 1 - 0.6 = 0.4$.</p></div>`,
code: r`<c>
ImGui::Begin("Hierarchy");
for (Object& o : objects)
{
    ImGui::PushID(&o);
    if (ImGui::Selectable(o.name.c_str(), &o == selected)) selected = &o;
    ImGui::PopID();
}
ImGui::End();

ImGui::Begin("Scene");
ImVec2 size = ImGui::GetContentRegionAvail();
renderTo(sceneTarget, size.x, size.y);
ImGui::Image((ImTextureID)(intptr_t)sceneTarget.color, size, ImVec2(0, 1), ImVec2(1, 0));
bool hovered = ImGui::IsItemHovered();          // the camera listens only now
ImGui::End();
</c><p>Before your game reads the mouse, ask <code>ImGui::GetIO().WantCaptureMouse</code>.</p>`,
tryit: r`<ol><li>Select a cube, change it, press Play, press Stop. What does Stop bring back, and how?</li><li>Remove <code>PushID(selected)</code> and <code>PopID</code>. In the IDE, the sliders of different objects now share one control.</li><li>Add a field: how high it bounces. It needs one line in the struct and one in the Inspector.</li></ol>`,
bugs: [['Clicking one button presses another', 'Both have the same label in the same window. Use <code>PushID</code>, or <code>"Delete##2"</code>: the part after ## is not shown.'], ['The picture is upside down', 'Flip the v coordinates in <code>ImGui::Image</code>.'], ['The program stops with an assertion in ImGui', 'A <code>Begin</code> without <code>End</code>, a <code>TreePop</code> without an open node, or a <code>PushStyleVar</code> that is never popped.']],
engine: r`<p><code>editor.cpp</code> is the whole interface. It uses your ImGui setup from <code>E:\imGUI</code> without changes: Win32 backend and OpenGL backend. Your version has no docking, so the panels have fixed places with borders that you can drag. If you later take the docking branch, replace <code>panel()</code> with <code>DockSpaceOverViewport()</code>.</p>`,
quiz: [['Where does ImGui store the value of a slider?', ['In the slider', 'In your variable', 'In the window'], 1, 'You pass a pointer.'], ['Why PushID in a list?', ['For the order', 'Equal labels would count as the same widget', 'For the colours'], 1, 'The ID is made from the label.'], ['How do the panels stay in step?', ['They send messages', 'All read the same data in each frame', 'A timer updates them'], 1, 'There is no second copy that could be old.']],
practice: [['Build a console with filter.', 'A ring of lines, a checkbox for each level, and <code>ImGuiListClipper</code>, so that only visible lines are drawn.'], ['Show the frame time as a curve.', '<code>ImGui::PlotLines("ms", history, 180, head, NULL, 0, 33, ImVec2(0, 60))</code>. <code>head</code> is the start of your ring buffer.']],
sample: 'editorui' });

add('tools', { id: 'picking', title: 'Mouse picking and gizmos', short: 'Picking and gizmos',
algos: 'Unprojection, slab test, closest points, ID buffer', use: 'Selecting and moving objects in the Scene window',
lede: 'The screen is flat and the world is not. A click is a ray into the world, and so is every drag of a move arrow.',
idea: r`<p>A click has two coordinates, so it cannot be a point in 3D. It is a <b>ray</b> from the eye through that pixel. The object you want is the first one the ray hits.</p>
<p>For boxes there is the <b>slab test</b>. A box is the space between three pairs of parallel planes. For each pair, find where the ray enters and where it leaves. The ray is in the box when it is between all three pairs at the same time.</p>
<p>The other way is an <b>ID buffer</b>: draw each object into a texture with its number as the colour and read the pixel under the mouse. It is exact for any mesh, and you need no extra maths.</p>
<p>A <b>gizmo</b> is the same idea backwards. The arrow is a line. Find the point on it that is closest to the mouse ray. Remember it when the drag starts. The object moves by the difference.</p>`,
maths: r`<p>Slab test for each axis, with origin $o$ and direction $d$:</p>$$t_1 = \frac{min - o}{d}, \quad t_2 = \frac{max - o}{d}$$ $$enter = \text{largest of the smaller ones}, \quad leave = \text{smallest of the larger ones}$$
<p>Hit when $enter \le leave$. For the gizmo, with axis line $s + a t$, ray $o + d u$ and $w = s - o$, $b = a \cdot d$:</p>$$t = \frac{b \, (d \cdot w) - (a \cdot w)}{1 - b^2}$$
<div class="worked"><p><b>Worked example in 2D.</b> Box from (2, 1) to (4, 3), ray from (0, 0) in direction (1, 0.5).</p><p>x: 2 to 4. y: 1/0.5 = 2 to 3/0.5 = 6. Enter: 2, leave: 4. Hit at (2, 1), exactly the corner.</p></div>`,
code: r`<c>
Ray mouseRay(float u, float v)                     // 0..1 over the picture
{
    float x = u * 2 - 1, y = 1 - v * 2;
    float h = tanf(fov / 2);
    return { eye, normalize(forward + right * (x * h * aspect) + up * (y * h)) };
}
if (mousePressed) grabbed = alongAxis(ray, start, axis);
if (mouseHeld)    object.position = start + axis * (alongAxis(ray, start, axis) - grabbed);
</c><p>In the fixed-function world, <code>gluUnProject</code> does the first part for you.</p>`,
tryit: r`<ol><li>Click a box and drag its three arrows.</li><li>Add snapping: round the new position to 0.5.</li><li>Change the camera <code>eye</code> to (0, 8, 0.1), look straight down, and drag the green arrow. Why does it jump?</li></ol>`,
bugs: [['The click is a little off', 'The size of the window and of the picture are different, or the title bar was counted. Use positions inside the picture.'], ['You select things behind you', 'A negative distance was accepted. Enter must start at 0.'], ['The object jumps when the drag starts', 'You set the position to the mouse point. Use the difference to the grabbed point.']],
engine: r`<p><code>Renderer::pick</code> draws an ID buffer and reads one pixel. <code>Editor::gizmo</code> in <code>viewport.cpp</code> has move, rotate and scale, in local or world directions, with snapping. Use W, E and R as in Unity.</p>`,
quiz: [['What does a mouse position give you in 3D?', ['A point', 'A ray', 'A plane'], 1, 'Every point along it has the same pixel.'], ['In the slab test, enter = 5 and leave = 3. Result?', ['A hit at 3', 'A hit at 5', 'No hit'], 2, 'It left one pair before it entered another.'], ['What is good about an ID buffer?', ['It works on the processor', 'It is exact for every shape that you can draw', 'It needs no framebuffer'], 1, 'Even for holes and leaves.']],
practice: [['Put objects on the ground where you click.', 'Cut the ray with the plane y = 0: t = −o.y / d.y, point = o + d · t. Only when t &gt; 0.'], ['How does a rotate gizmo work?', 'Cut the ray with the plane of the ring. The angle between the first and the present point, seen from the centre, is the turn.']],
sample: 'picking' });

add('tools', { id: 'undo', title: 'Undo and redo', short: 'Undo',
algos: 'Command pattern, snapshots, merging', use: 'Any tool that people use for real work',
lede: 'People try things when they know they can go back. An editor without undo is a toy.',
idea: r`<p>There are two ways.</p>
<p><b>Commands</b>: each change is a small object that knows how to do it and how to take it back. Keep them in a list with a position. Undo goes one step back and reverses, redo goes forward and repeats. A new change throws away everything after the position.</p>
<p><b>Snapshots</b>: save the whole scene after each action and go back to the last one. It uses more memory, but it can never forget a case. If your scene can be written as text, you already have everything you need.</p>
<p>For both: one action of the user is <b>one</b> step. A drag makes a hundred small changes. Join them, or wait until the mouse button is released.</p>`,
maths: r`<p>With $n$ commands and position $p$ (the number that are applied):</p>$$undo: \; p = p - 1, \; reverse(c_p) \qquad redo: \; apply(c_p), \; p = p + 1$$
<p>A new command cuts the list to $p$ first. So $0 \le p \le n$ always holds.</p>
<div class="worked"><p><b>Worked example.</b> Scene text of 30 KB, 200 snapshots: 6 MB. That is nothing today.</p><p>A terrain with 4 million heights is 16 MB for each snapshot. There you store only the changed area: a command.</p></div>`,
code: r`<c>
void Editor::commitIfIdle()                        // called once per frame
{
    if (!dirty || ImGui::IsAnyItemActive()) return;    // still dragging
    std::string now = saveScene(scene);
    if (now == committed) return;
    undoStack.push_back(committed);
    redoStack.clear();
    committed = now;
    dirty = false;
}
void Editor::undo()
{
    if (undoStack.empty()) return;
    redoStack.push_back(committed);
    committed = undoStack.back(); undoStack.pop_back();
    loadScene(scene, committed);
}
</c>`,
tryit: r`<ol><li>Remove the block that joins moves. The list now has ten steps for one drag.</li><li>Draw the position and the list on paper through the whole output.</li><li>Add a command that renames. It needs the old and the new name.</li></ol>`,
bugs: [['Undo brings back something slightly different', 'The command stores what changed as a difference, and rounding errors add up. Store the old value.'], ['Undo of a delete gives an object without its links', 'Others pointed to it by address. Use IDs that stay the same.'], ['Nothing can be redone', 'Looking at something counted as a change. Compare before you store.']],
engine: r`<p>The engine uses snapshots in the text format of the scene file. It stores one when no widget is held any more. Play and Stop use the same function: Stop loads the text that Play saved.</p>`,
quiz: [['Five commands, undo twice, then a new one. How many are in the list?', ['Four', 'Five', 'Six'], 0, 'Three stay, two are cut off, one is added.'], ['When is a snapshot better than a command?', ['When the data is small and can be saved as a whole', 'When the data is very large', 'Never'], 0, 'One function covers every kind of change.'], ['A slider is dragged. When do you store the step?', ['In each frame', 'When it is released', 'When another window is opened'], 1, 'One action, one step.']],
practice: [['Limit the memory of the undo list.', 'Keep at most 100, and drop the oldest. Or add up the sizes and drop from the front.'], ['Group several commands into one.', 'A command that holds a list. Apply it forwards, and reverse it from the end to the start.']],
sample: 'undo' });

add('tools', { id: 'serialization', title: 'Saving scenes: serialization and reflection', short: 'Saving scenes',
algos: 'Text format, parser, one field list, versions', use: 'Scene files, prefabs, settings, undo, copy and paste',
lede: 'A scene in memory disappears when the program ends. Write it as text, read it back, and you also get prefabs, undo and copy and paste for free.',
idea: r`<p><b>Serialization</b> turns objects into bytes that can be stored. Text has advantages while you develop: you can read it, repair it and compare two versions.</p>
<p>The simple way writes each field by hand in three places: save, load and Inspector. Sooner or later one is forgotten. The better way is <b>reflection</b>: one list of fields for each type, with name and place. All three walk the same list.</p>
<p>Files live longer than code. Plan for <b>other versions</b>: a field that is missing keeps its default value, and an unknown one is skipped with a warning.</p>
<p><b>Pointers cannot be saved</b>. An address means nothing in the next run. Write a number instead: "my parent is object 3".</p>`,
maths: r`<p>The test that every format must pass, for any scene $s$:</p>$$save(load(save(s))) = save(s)$$
<p>A float needs up to 9 significant digits to survive the way through text. The usual 6 digits have a relative error of about</p>$$\frac{|x' - x|}{|x|} \le 5 \cdot 10^{-6}$$
<div class="worked"><p><b>Worked example.</b> An object 2,000 m from the origin: $2000 \cdot 5 \cdot 10^{-6} = 0.01$. It may move by one centimetre when it is saved with 6 digits. Use 9 for large worlds.</p></div>`,
code: r`<c>
template <class V> void reflect(Light& c, V& v)        // the only list of fields
{
    v.color("color", c.color);
    v.number("intensity", c.intensity, 0, 60);
    v.number("range", c.range, 0.5f, 60);
}
reflect(light, writer);        // "color 1 0.95 0.85 ..."
reflect(light, reader);        // looks up each name in the file
reflect(light, inspector);     // ImGui::DragFloat for each one
</c><p><code>writer</code>, <code>reader</code> and <code>inspector</code> are three small classes with the same functions. That is called a visitor.</p>`,
tryit: r`<ol><li>Add a field <code>float mass</code>. Count the places you have to change.</li><li>Change the first word of the second text to <code>picture 3</code>.</li><li>Give an object the name <code>big tree</code>. What goes wrong, and how would you repair the format?</li></ol>`,
bugs: [['Old scenes do not load after a change', 'The reader expects the fields in a fixed order. Look them up by name.'], ['Numbers with a comma', 'The system language changed the decimal point. Use <code>std::to_chars</code>, or set the locale to "C".'], ['A save is destroyed by a crash', 'Write to a new file first, then rename it over the old one.']],
engine: r`<p><code>scene.h</code> has the <code>reflect</code> functions, <code>serialize.cpp</code> the writer and the reader, <code>editor.cpp</code> the Inspector. Open <code>assets/scenes/sample.scene</code> in a text editor and change a colour by hand.</p>`,
quiz: [['How do you store a pointer to the parent?', ['Its address', 'The number of the parent in the file', 'A copy of the parent'], 1, 'The address is different in each run.'], ['The file has a field your program does not know. Best reaction?', ['Stop loading', 'Skip it and warn', 'Guess its meaning'], 1, 'The rest of the scene is still good.'], ['What is the gain of one field list?', ['Smaller files', 'Save, load and Inspector always agree', 'Faster loading'], 1, 'A new field is one new line.']],
practice: [['When would you use a binary format?', 'For the finished game and for large data such as meshes: smaller, and no parsing. Keep the text as the source.'], ['What is a prefab in this format?', 'The text of one object with its children in its own file. Creating one means loading that text into the scene.']],
sample: 'serialization' });

add('tools', { id: 'assets', title: 'Loading models and textures', short: 'Assets',
algos: 'OBJ parser, fan triangulation, cache, reference counts', use: 'Everything that is made in Blender or Photoshop',
lede: 'An asset system answers one request: give me this file. It reads it once, remembers it, and gives the same thing to everyone who asks again.',
idea: r`<p><b>OBJ</b> is the best format to begin with, because it is text. <code>v</code> is a position, <code>vt</code> a texture coordinate, <code>vn</code> a normal, and <code>f</code> a face that names them by number. The numbers start at <b>1</b>.</p>
<p>A face can have more than three corners. Cut it into a <b>fan</b> of triangles: 1-2-3, 1-3-4, 1-4-5.</p>
<p>A forest of 500 trees needs one tree in memory. So keep a <b>cache</b>: a hash table from file name to mesh. Objects store the name or a handle, never their own copy.</p>
<p>Loading can fail. Return something you can see: a pink cube or a chessboard texture. The program keeps running and you notice at once.</p>`,
maths: r`<p>If a file has no normals, compute them for each triangle:</p>$$n = \frac{(b - a) \times (c - a)}{\lVert (b - a) \times (c - a) \rVert}$$
<p>The length of the cross product is twice the area. So for smooth normals add up the <b>unnormalised</b> ones at each corner: large triangles then count more.</p>
<p>A face with $k$ corners gives $k - 2$ triangles.</p>
<div class="worked"><p><b>Worked example.</b> The rocket: 4 triangles at the top, 5 quads for body and bottom, 6 triangles for the fins.</p><p>$4 + 5 \cdot 2 + 6 = 20$ triangles, as the console says. $20 \cdot 3 \cdot 24 = 1440$ bytes of vertices.</p></div>`,
code: r`<c>
std::shared_ptr<Mesh> Assets::mesh(const std::string& file)
{
    auto it = cache.find(file);
    if (it != cache.end()) return it->second;
    auto m = loadObj(file);
    if (!m) { logError("%s is missing", file.c_str()); m = cube; }
    return cache[file] = m;
}
</c><p><code>shared_ptr</code> counts the users and frees the mesh when the last one is gone. For larger projects, glTF is the modern format: it also stores materials, skeletons and animations.</p>`,
tryit: r`<ol><li>Add a line to the rocket: one more fin.</li><li>Write a cube as OBJ: 8 corners, 6 faces with 4 corners each.</li><li>Delete <code>- 1</code> in the parser and see why the numbers matter.</li></ol>`,
bugs: [['The model is inside out', 'The corners run clockwise. Swap two of them, or export with the right setting.'], ['The model lies on its side', 'Blender uses z as up, OpenGL y. Choose "Y up" when you export.'], ['The texture is upside down', 'Image files start at the top, OpenGL at the bottom. Flip the rows or use 1 − v.']],
engine: r`<p><code>assets.cpp</code> loads OBJ with colours, PNG and JPG through Windows itself (GDI+), and makes cube, sphere and other basic shapes. Copy a file into <code>engine/assets/models</code> and drag it from the Project window into the scene.</p>`,
quiz: [['A face has 6 corners. How many triangles?', ['2', '4', '6'], 1, 'k − 2.'], ['50 objects use house.obj. How often is the file read?', ['Once', '50 times', 'In each frame'], 0, 'The cache answers the other 49.'], ['Why add normals before normalising them?', ['It is shorter', 'Large triangles then count more', 'To avoid zero'], 1, 'The length holds the area.']],
practice: [['Reload a texture when the file changes.', 'Remember the time of the file (<code>std::filesystem::last_write_time</code>) and compare once a second. Upload into the same texture ID, and everyone sees it.'], ['Load large files without a pause.', 'Read and parse in a second thread. Only the upload with <code>glBufferData</code> must be in the thread that owns the OpenGL context.']],
sample: 'assets' });
})(typeof window !== 'undefined' ? window : globalThis);
