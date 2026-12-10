/* lessons3.js - animation and cinema */
(function (G) {
const r = String.raw, add = (part, l) => G.DSLessons.push(Object.assign({ part }, l));

/* ================= ANIMATION ================= */
add('move', { id: 'easing', title: 'Time, easing and keyframes', short: 'Easing and keyframes', known: false,
algos: 'Delta time, cubic easing, bounce, keyframe interpolation', use: 'Camera moves, menus, doors, fades',
lede: 'Moving from A to B is easy. How the speed changes on the way is what makes it feel heavy, soft or alive.',
shots: [[25, 'A heavy ship starts slowly.', 'The ship standing on brown bricks'], [51, 'And it slows down before it touches the ground.', 'The ship above the green plateau'], [212, 'A jump is a curve too.', 'Grace in the air above a stone step']],
idea: r`<p>All motion in a demo should come from <b>seconds</b>, never from a frame count. If you write <code>angle += 1.0f</code> in <code>update</code>, the demo runs twice as fast on a 120 Hz screen, and the song does not.</p>
<p>Turn seconds into <b>progress</b>: a number t that goes from 0 to 1 during the move. Then you can bend t before you use it. That is <b>easing</b>:</p>
<ul><li><b>Ease-in</b>: slow start. A ship lifting off, something falling.</li><li><b>Ease-out</b>: slow end. A landing, an arriving camera.</li><li><b>Ease-in-out</b>: both. The safe choice for camera moves.</li><li><b>Bounce</b>: hits the end several times. A brick dropped on the ground.</li></ul>
<p><b>Keyframes</b> are a list of (time, value, easing). To find the value at any moment, find the two keys around it and ease between them. One small function can then animate heights, angles, colours and field of view.</p>`,
maths: r`$$t = clamp\left(\frac{now - start}{duration}, 0, 1\right), \quad value = A + (B - A) \cdot ease(t)$$
$$easeIn = t^3, \quad easeOut = 1 - (1 - t)^3$$
$$easeInOut = \begin{cases} 4t^3 & t < 0.5 \\ 1 - \frac{(-2t + 2)^3}{2} & t \ge 0.5 \end{cases}$$
<p>Speed is the slope of the curve. For ease-out, $3(1 - t)^2$ is 3 at the start and 0 at the end: it starts three times as fast as linear motion and stops gently.</p>
<p>Between keys $(t_0, v_0)$ and $(t_1, v_1)$:</p>$$u = \frac{t - t_0}{t_1 - t_0}, \quad v = v_0 + (v_1 - v_0) \cdot ease(u)$$
<p>A jump of height $H$ and length $T$ is a parabola: $y = 4H \cdot \frac{t}{T}(1 - \frac{t}{T})$.</p>
<div class="worked"><p><b>Worked example.</b> The ship goes from height 5 at 2.2 s to height 0 at 4.0 s, with ease-out. Where is it at 3.1 s?</p><p>u = 0.9 / 1.8 = 0.5. easeOut = 1 − 0.5³ = 0.875.</p><p>Height = 5 − 5 · 0.875 = 0.625. Halfway in time, it has already come down 87% of the way.</p></div>`,
code: r`<c>
typedef struct Key { float time, value; int ease; } Key;

Key shipHeight[] = {
    { 0.0f, 8.0f, EASE_IN_OUT },
    { 1.5f, 5.0f, EASE_IN_OUT },      // arrive above the plateau
    { 2.2f, 5.0f, LINEAR },           // hover: same value twice
    { 4.0f, 0.0f, EASE_OUT }          // settle down
};
float y = sample(shipHeight, 4, local);
</c>
<p>A hold is two keys with the same value. The easing stored in a key describes how you <em>arrive</em> at it.</p>`,
tryit: r`<ol><li>Watch the five bricks. They start and stop together, and only the curves differ.</li><li>Find <code>shipHeight</code> and give the last move ease number 4. The ship bounces.</li><li>Add <code>easeInOut</code> of the fifth power and compare it with the cubic.</li></ol>`,
bugs: [['The object jumps at the end of a move', 't went past 1. Clamp it.'], ['The camera stops at every key', 'Ease-in-out between all keys means zero speed at each. For a path with many points, use a curve (next lesson) and ease only the whole trip.'], ['Motion stutters after some minutes', 'A <code>float</code> that holds seconds since the PC started has too few digits left. Subtract the start time first, as a 64-bit integer or <code>double</code>.']],
demo: r`<p>Write one <code>sample()</code> function and use it for everything. Then changing a shot means changing numbers in a table and not code. Tie key times to the song: the landing should touch down on a beat.</p>`,
quiz: [['Which easing suits a landing ship?', ['Ease-in', 'Ease-out', 'Linear'], 1, 'It arrives gently because the slope is zero at the end.'], ['easeIn(0.5) with t³ is', ['0.5', '0.125', '0.875'], 1, '0.5³ = 0.125.'], ['Why multiply speed by the frame time?', ['To save CPU', 'So the motion is the same at any frame rate', 'Because OpenGL needs seconds'], 1, 'Distance per second stays constant.']],
practice: [['A fade lasts 0.5 s from 10.0 s. What is alpha at 10.2 s with smoothstep?', 't = 0.4, and 0.16 · (3 − 0.8) = 0.352.'], ['Grace jumps 1.2 units high in 0.6 s. What is the height after 0.15 s?', 't/T = 0.25, so y = 4 · 1.2 · 0.25 · 0.75 = 0.9.']],
sample: 'easing' });

add('move', { id: 'curves', title: 'Flight paths with Catmull-Rom curves', short: 'Curves', known: false,
algos: 'Catmull-Rom spline, arc length table, binary search, heading and banking', use: 'Flights, roads, rails, camera moves',
lede: 'Place a few points in the air. The curve passes through all of them, and the ship and camera can ride on it.',
shots: [[31, 'The ship banks around the arch.', 'The ship flying past a brick arch'], [37, 'The path, drawn as a line.', 'A curved yellow line leaving a red planet'], [40, 'The nose follows the direction of travel.', 'The ship flying with a line behind it']],
idea: r`<p>Straight lines between points make a camera turn sharply at each one. You want a smooth curve that still goes through your points, so you can place them by eye. <b>Catmull-Rom</b> does exactly that.</p>
<p>For the piece between P1 and P2, it also looks at the neighbours P0 and P3. The direction at P1 is the direction from P0 to P2. The next piece uses the same rule, so the two join without a corner.</p>
<p>Two problems remain:</p>
<ul><li><b>Speed.</b> If you step the curve parameter evenly, the ship moves fast between points that are far apart and slow between close ones. Fix it by measuring the curve once into an <b>arc length table</b>, then looking up the parameter for the distance you want.</li><li><b>Heading.</b> Take a point slightly ahead and subtract. <code>atan2f</code> turns that direction into yaw and pitch. Tilting the ship into the turn, in proportion to how fast the yaw changes, makes it look like it has weight.</li></ul>`,
maths: r`$$P(t) = \frac{1}{2}\left[ 2P_1 + (P_2 - P_0)t + (2P_0 - 5P_1 + 4P_2 - P_3)t^2 + (-P_0 + 3P_1 - 3P_2 + P_3)t^3 \right]$$
<p>Check it: at $t = 0$ only $2P_1$ is left, so $P(0) = P_1$. At $t = 1$ everything cancels except $P_2$. The slope at the start is:</p>$$P'(0) = \frac{P_2 - P_0}{2}$$
<p>Length is measured by adding many short straight pieces:</p>$$L_i = L_{i-1} + |P(t_i) - P(t_{i-1})|$$
<p>To find the parameter for distance $d$, find the table entry with $L_{lo} \le d < L_{hi}$ by halving the range each time, then interpolate. With direction $\vec{d} = (x, y, z)$:</p>$$yaw = atan2(x, z), \quad pitch = -atan2\left(y, \sqrt{x^2 + z^2}\right)$$
<div class="worked"><p><b>Worked example.</b> One coordinate with P0 = 0, P1 = 0, P2 = 10, P3 = 10, at t = 0.5.</p><p>2P1 = 0. (P2 − P0)t = 5. (4 · 10 − 10) · 0.25 = 7.5. (−30 + 10) · 0.125 = −2.5.</p><p>Sum = 10, and half of it is 5. By symmetry the middle of the curve is the middle of the two points.</p></div>`,
code: r`<c>
Vec3 p = catmullRom(path, COUNT, u);
Vec3 q = catmullRom(path, COUNT, u + 0.06f);        // a little ahead
float dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;

glTranslatef(p.x, p.y, p.z);
glRotatef( atan2f(dx, dz) * 180.0f / PI,                         0, 1, 0);   // yaw
glRotatef(-atan2f(dy, sqrtf(dx * dx + dz * dz)) * 180.0f / PI,   1, 0, 0);   // pitch
glRotatef(-turn * bankAmount,                                    0, 0, 1);   // bank
drawShip();                                         // modelled facing +z
</c>
<p>The glowing path at 0:37 is the same function in a <code>GL_LINE_STRIP</code>, drawn only up to the current u.</p>`,
tryit: r`<ol><li>Untick <b>Constant speed</b>. The ship rushes through the long pieces.</li><li>Tick <b>Chase camera</b>, then set <b>Banking</b> to 0 and to 2.</li><li>Change one point of <code>path</code> and run again. Only the four pieces near it change.</li></ol>`,
bugs: [['The ship flies sideways', 'The model faces another axis. Add one fixed rotation inside <code>drawShip</code>.'], ['The ship spins once when the heading passes 180°', 'The angle jumped from 180 to −180. Wrap the difference into the range −180 to 180.'], ['A crash at the last point', 'The code reads P3 past the end of the array. Repeat the last point.'], ['The curve makes a small loop', 'Two points are very close and their neighbours are far. Move them apart.']],
demo: r`<p>Use one path for the ship and one for the camera, and look at the ship from the camera's path. For the flight from red planet to Earth, five points each are enough. Ease the distance, not the curve parameter: <code>dist = easeInOut(t) * length</code>.</p>`,
quiz: [['Does a Catmull-Rom curve pass through its points?', ['Yes', 'No, only near them', 'Only the first and last'], 0, 'That is why it is handy for placing camera positions.'], ['What is the arc length table for?', ['Smooth corners', 'Constant speed', 'Banking'], 1, 'It maps distance travelled to the curve parameter.'], ['How do you get the heading of the ship?', ['From the next point minus this point', 'From the up vector', 'From the projection matrix'], 0, 'The direction of travel gives yaw and pitch.']],
practice: [['What is the slope at P1 when P0 = (0, 0) and P2 = (6, 2)?', '(3, 1): half of P2 − P0.'], ['Grace looks at the falling feather. Which angles turn the head?', 'The same formula, with the direction from the head to the feather. Subtract the body yaw and limit the result to about ±70°.']],
sample: 'flight' });

add('move', { id: 'walking', title: 'Walking: sine swings and inverse kinematics', short: 'Walking and IK', known: false,
algos: 'Phase offsets, gait cycle, two-bone IK with the law of cosines', use: 'Characters, spiders, robot arms',
lede: "Two legs can be two sine waves. A creature with five legs needs planted feet, so you solve the joints backwards from where each foot stands.",
shots: [[71, 'Two legs: swing them in opposite directions.', 'Grace walking on the plateau'], [236, 'Five legs on uneven steps: each foot finds its own height.', 'Thembu climbing stone steps'], [166, 'Feet stay where they are while the body moves.', 'Thembu in the paddy']],
idea: r`<p><b>Grace.</b> Each leg swings about the hip by <code>A · sin(ωt)</code>. The other leg uses the opposite sign. The arms swing against the legs. The body rises a little twice per cycle, once for each step.</p>
<p><b>Sliding feet.</b> If the body moves faster than the feet push back, the character skates. The distance covered while a foot is on the ground must equal the stride.</p>
<p><b>Thembu.</b> With five legs, every slide would be visible. So decide first <em>where each foot is</em>. For 60% of the cycle it stands still on the ground. For the other 40% it lifts and swings forward in an arc. The legs take turns, because each one starts at another time in the cycle.</p>
<p>Then find the joint angles that reach that foot. This is <b>inverse kinematics</b> (IK). With two bones there is an exact answer. Hip, knee and foot form a triangle, and you know all three sides.</p>`,
maths: r`<p>Upper leg $a$, lower leg $b$, and $d$ the straight distance from hip to foot. The <b>law of cosines</b> gives both angles:</p>$$\cos(hip) = \frac{a^2 + d^2 - b^2}{2ad}, \quad \cos(knee) = \frac{a^2 + b^2 - d^2}{2ab}$$
<p>The foot is <em>reach</em> out and <em>drop</em> below the hip, so the straight line to it points down by $atan2(drop, reach)$. The knee should point up, so the upper leg is raised by the hip angle from that line:</p>$$\theta_{upper} = hip - atan2(drop, reach), \quad fold = 180^{\circ} - knee$$
<p>If $d > a + b$ the foot is out of reach and the fraction leaves the range −1 to 1. <code>acosf</code> then returns NaN, so limit $d$ first.</p>
<p>For a cycle $c$ from 0 to 1 with ground share 0.6, the foot position along the walk is:</p>$$slide = \begin{cases} 0.5 - \frac{c}{0.6} & c < 0.6 \\ -0.5 + \frac{c - 0.6}{0.4} & c \ge 0.6 \end{cases}$$
<div class="worked"><p><b>Worked example.</b> a = 1.6, b = 1.9, reach = 1.6, drop = 1.9.</p><p>d = √(2.56 + 3.61) = 2.484.</p><p>cos(hip) = (2.56 + 6.17 − 3.61) / (2 · 1.6 · 2.484) = 0.644, so hip = 49.9°.</p><p>Line to the foot: atan2(1.9, 1.6) = 49.9° down. The upper leg is level.</p><p>cos(knee) = (2.56 + 3.61 − 6.17) / 6.08 = 0, so knee = 90°. The shin stands straight down.</p></div>`,
code: r`<c>
float d = sqrtf(reach * reach + drop * drop);
if (d > a + b - 0.001f) d = a + b - 0.001f;          // never ask acosf for the impossible

float cosHip  = (a * a + d * d - b * b) / (2.0f * a * d);
float cosKnee = (a * a + b * b - d * d) / (2.0f * a * b);
*hip  = (acosf(cosHip) - atan2f(drop, reach)) * 180.0f / PI;
*knee = 180.0f - acosf(cosKnee) * 180.0f / PI;

// drawing
glRotatef(-*hip, 1, 0, 0);    upperLeg();
glTranslatef(0, 0, a);
glRotatef(*knee, 1, 0, 0);    lowerLeg();
</c>`,
tryit: r`<ol><li>Lower the <b>Thembu body height</b>. The knees fold and the feet stay on their orange marks.</li><li>Raise it to 2.9. Now the legs are nearly straight, and some feet can no longer reach.</li><li>In <code>legIK</code>, change <code>i * 0.4f</code> to 0. All legs step together and the body would fall.</li></ol>`,
bugs: [['Legs vanish now and then', 'acosf got a value outside −1 to 1 and returned NaN. Limit d.'], ['Feet slide', 'Body speed does not match the stride. In the sample, travel = phase · stride / 0.6.'], ['Knees bend the wrong way', 'Two solutions exist. Change the sign of the hip angle and of the knee rotation.'], ['Legs twist around', 'The leg is not turned to face its foot before the hip angle is applied.']],
demo: r`<p>The simple swing is enough for wide shots. Use IK for close shots of Thembu, for the steps at 3:56 where each foot lands at another height, and for sitting poses. Ask your terrain function for the ground height under each foot target.</p>`,
quiz: [['What do you know at the start of IK?', ['The joint angles', 'Where the foot must be', 'Only the body speed'], 1, 'You look for the angles that put it there.'], ['Why is d limited to a + b?', ['The leg cannot be longer than both bones together', 'To save time', 'Because of the depth buffer'], 0, 'Beyond that no triangle exists and acosf fails.'], ['Grace has a left leg angle of 20°. What is the right leg angle?', ['20°', '−20°', '0°'], 1, 'The legs are half a cycle apart, which flips the sign of the sine.']],
practice: [['a = b = 1 and d = 1. What are the angles at hip and knee?', 'All sides are equal, so both are 60°.'], ['A foot is on the ground for 0.6 of a cycle that takes 1 s, with stride 1.5. How fast must the body move?', '1.5 / 0.6 = 2.5 units per second.']],
sample: 'walk' });

add('move', { id: 'nature', title: 'Peacock fan, paddy and falling feather', short: 'Peacock and paddy', known: false,
algos: 'Radial layout, rotation about a pivot, travelling wave, damped sway', use: 'Grass, feathers, fans, leaves',
lede: 'One rotation, used three ways. Spread over angle it is a fan. Spread over space it is wind. Spread over time it is a falling feather.',
shots: [[128, 'Equal angles make the fan.', 'Peacock with open fan'], [144, 'Rows of paddy, each a little behind its neighbour.', 'Grace in a paddy field looking at a feather'], [141, 'The feather swings as it sinks.', 'A long feather above the fields']],
idea: r`<p><b>The fan.</b> Number the feathers and turn each number into a value k from −0.5 to 0.5. Feather angle = k × arc. When the arc is 10° the fan is closed, and at 170° it is open. Animate only the arc, with easing, and all feathers open together.</p>
<p><b>The pivot.</b> <code>glRotatef</code> turns around the current origin. The feather must be modelled with its quill at the origin and its eye far along +y. If it is centred on the origin, it turns like a propeller. The same holds for grass, which must turn at the root.</p>
<p><b>Wind.</b> If every plant uses sin(time), the field moves like one board. Subtract something that depends on the position, and each plant lags a little behind the next. Your eye sees a wave running through the field, although no plant goes anywhere.</p>
<p><b>The feather.</b> It sinks at a steady speed, swings left and right with a sine, and tilts with the cosine, so it leans into its own movement.</p>`,
maths: r`<p>Feather $i$ of $n$, with opening $open$ from 0 to 1:</p>$$k = \frac{i}{n - 1} - 0.5, \quad angle = k \cdot (10^{\circ} + 160^{\circ} \cdot open)$$
<p>A travelling wave. At a fixed time it is a sine in space, and at a fixed place a sine in time:</p>$$sway(x, z, t) = A \sin(\omega t - k_x x + k_z z)$$
<p>Its crest moves with speed $\omega / k_x$. A second, faster sine with a random phase per plant breaks the regularity.</p>
<p>The falling feather:</p>$$y = y_0 - vt, \quad x = x_0 + B\sin(\omega t), \quad tilt = T\cos(\omega t)$$
<p>The sideways speed is the derivative, $B\omega\cos(\omega t)$. It has the same cosine as the tilt, which is why the two look connected.</p>
<div class="worked"><p><b>Worked example.</b> 23 feathers, fan fully open (170°). What is the gap between neighbours?</p><p>170° / 22 = 7.73°. At length 2.6 the tips are 2.6 · 0.135 = 0.35 apart.</p><p>The eyes are 0.42 wide, so they overlap slightly and the fan has no holes.</p></div>`,
code: r`<c>
for (int i = 0; i < feathers; i++)
{
    float k = (float)i / (feathers - 1) - 0.5f;      // -0.5 .. 0.5
    glPushMatrix();
    glTranslatef(0.0f, 1.5f, -0.5f);                 // tail of the bird: the pivot
    glRotatef(-75.0f * (1.0f - open), 1, 0, 0);      // lies back when closed
    glRotatef(k * arc, 0, 0, 1);                     // its place in the fan
    glTranslatef(0.0f, 0.3f, i * 0.004f);            // a hair apart: no z-fighting
    feather(2.6f);
    glPopMatrix();
}
</c>
<p>For a field with thousands of plants, put one plant in a display list, and sway whole clumps instead of single plants.</p>`,
tryit: r`<ol><li>Untick <b>Play</b> and drag <b>Fan open</b>. Set <b>Feathers</b> to 9, then 41.</li><li>Set wind to 3 and find the line with <code>sway</code>. Remove <code>- x * 0.5f</code> and all columns move at once.</li><li>Remove the <code>i * 0.004f</code> and look for flicker where feathers overlap.</li></ol>`,
bugs: [['Feathers turn around their middle', 'The model is not at the pivot. Draw the feather from y = 0 upwards.'], ['With one feather the program divides by zero', 'n − 1 is 0. Treat n = 1 as a special case.'], ['The field looks like a marching army', 'There is only one sine. Add the second one with a different phase per plant.']],
demo: r`<p>Open the fan in about two seconds on a strong beat near 2:08, with a small shiver on top (a fast sine of 0.8°). The paddy needs no physics. Just raise the wind amplitude when the characters run through it.</p>`,
quiz: [['What is k for the middle feather of 23?', ['0', '0.5', '11'], 0, '11 / 22 − 0.5 = 0, which is straight up.'], ['What makes a wave travel through the field?', ['Moving the plants sideways', 'A phase that depends on position', 'A larger amplitude'], 1, 'Neighbours do the same thing slightly later.'], ['Where must the origin of a grass model be?', ['In its middle', 'At its root', 'At its tip'], 1, 'The root stays in the ground and the tip moves most.']],
practice: [['Waves with ω = 2.2 and k = 0.5: how fast does the gust move?', '2.2 / 0.5 = 4.4 units per second.'], ['How do you open the fan feather by feather from the middle outwards?', 'Give each feather its own time: t_i = clamp(t · 2 − |k| · 2, 0, 1), and use it in place of the common t.']],
sample: 'peacock' });

/* ================= CINEMA ================= */
add('cinema', { id: 'sonar', title: "A sonar look without shaders", short: 'Sonar vision', known: false,
algos: 'Luminance dot product, stencil outline, 2D overlay, vignette, scan lines', use: 'Special vision, X-ray, scanners',
lede: 'In modern OpenGL this is a small post-process shader. In FFP you get the same look from four simple layers.',
shots: [[99, 'Grey world, dark rim, white scan lines.', 'Grey studded ground with white lines'], [65, 'The first time we see through Thembu.', 'Grey plateau with dark corners'], [132, 'The peacock in sonar with a white outline.', 'Grey peacock in a grey field']],
idea: r`<p>You cannot change pixels after they are drawn, but you control every colour that goes in. So build the effect in layers:</p>
<ol><li><b>Grey.</b> All colours in your code go through one function, <code>paint(r, g, b)</code>. When sonar is on, it converts them to grey first.</li><li><b>Outline.</b> Draw the subject and write 1 into the stencil buffer. Draw it again as thick white lines, but only where the stencil is <em>not</em> 1. The lines inside the shape are blocked, and only the outer half of the line at the border is left.</li><li><b>Vignette.</b> Switch to a 2D projection and draw a ring that is clear inside and black outside.</li><li><b>Scan lines and pulse.</b> A few white lines that jump to new places 12 times a second, and a ring that grows from the centre like a sound wave.</li></ol>
<p>Textures also have to be grey. Your stud texture already is. For coloured ones, such as the sweater, load a second, grey copy.</p>
<p>Another way to make grey without <code>paint()</code> is the texture combiner <code>GL_DOT3_RGB</code> on a copy of the screen, but the colour function is simpler and works everywhere.</p>`,
maths: r`<p>Our eyes are most sensitive to green and least to blue. Grey is therefore a weighted sum, and that is a dot product:</p>$$Y = (R, G, B) \cdot (0.299, 0.587, 0.114)$$
<p>Increase the contrast around a pivot $p$ with factor $c$:</p>$$Y' = (Y - p) \cdot c + p$$
<p>The vignette strength at distance $r$ from the centre, between an inner radius $r_0$ and outer radius $r_1$:</p>$$alpha = strength \cdot clamp\left(\frac{r - r_0}{r_1 - r_0}, 0, 1\right)$$
<p>You do not compute this per pixel. Two rings of vertices with alpha 0 and <em>strength</em> let the rasteriser do it.</p>
<p>A stencil test compares a reference with the stored value under a mask: $(ref \; AND \; mask) \ne (stored \; AND \; mask)$.</p>
<div class="worked"><p><b>Worked example.</b> Grass (0.22, 0.60, 0.25).</p><p>Y = 0.066 + 0.352 + 0.029 = 0.447. A plain average would give 0.357, and the grass would look too dark.</p><p>Contrast with c = 1.5 and p = 0.35: (0.447 − 0.35) · 1.5 + 0.35 = 0.495.</p></div>`,
code: r`<c>
void paint(float r, float g, float b)            // every model uses this
{
    if (sonar) { float y = 0.299f * r + 0.587f * g + 0.114f * b;  r = g = b = y; }
    glColor3f(r, g, b);
}

// outline
glEnable(GL_STENCIL_TEST);
glStencilFunc(GL_ALWAYS, 1, 0xff);
glStencilOp(GL_KEEP, GL_KEEP, GL_REPLACE);
drawGrace(0.0f);                                 // picture + mark

glStencilFunc(GL_NOTEQUAL, 1, 0xff);
glStencilOp(GL_KEEP, GL_KEEP, GL_KEEP);
glPolygonMode(GL_FRONT_AND_BACK, GL_LINE);
glLineWidth(6.0f);
drawGraceWhite();                                // only the rim survives
glPolygonMode(GL_FRONT_AND_BACK, GL_FILL);
glDisable(GL_STENCIL_TEST);
</c>
<p>For the 2D layer, push the projection, set <code>glOrtho(0, 1, 0, 1, -1, 1)</code>, turn off the depth test, lighting and fog, draw, and put it all back.</p>`,
tryit: r`<ol><li>Untick <b>Stencil outline</b>, then <b>2D overlay</b>, to see what each layer adds.</li><li>In <code>graceWithOutline</code>, change <code>GL_NOTEQUAL</code> to <code>GL_EQUAL</code>. You now see the lines <em>inside</em> the body.</li><li>Change the grey weights to 0.333 each. Compare the grass.</li></ol>`,
bugs: [['Some objects stay coloured', 'They call <code>glColor3f</code> directly, or sit in a display list that was compiled in colour.'], ['The outline is thin everywhere', 'Your card limits the line width. Ask with <code>glGetFloatv(GL_LINE_WIDTH_RANGE, v)</code>. The other way is to draw the model slightly larger in white, only where the stencil is not 1.'], ['The whole object is white', 'The stencil bits are missing in the pixel format, so the test always passes.'], ['The vignette is hidden in some places', 'The depth test is still on in the 2D pass.']],
demo: r`<p>Sonar appears three times, so make it a switch that any scene can turn on. Cut to it hard, without a fade, and lower the music a little if you can. Pulse the ring on the beat.</p>`,
quiz: [['Why is green weighted most?', ['It comes second in RGB', 'Eyes are most sensitive to it', 'Monitors are green'], 1, 'A pure green looks much brighter than an equally strong blue.'], ['What does the second drawing pass of the outline test for?', ['Stencil equals 1', 'Stencil is not 1', 'Depth equals 0'], 1, 'Only pixels outside the marked shape are written.'], ['How is the soft vignette made?', ['One quad with a black colour', 'Vertex alpha from 0 to 1, blended by the rasteriser', 'Fog'], 1, 'Smooth shading blends alpha the same way it blends colour.']],
practice: [['What grey do you get from pure blue (0, 0, 1)?', '0.114, which is almost black.'], ['How could you show only moving things in sonar?', 'Draw still things at 40% of their grey and moving things at full grey with an outline.']],
sample: 'sonar' });

add('cinema', { id: 'montage', title: 'Crossfades, flashes and the memory frame', short: 'Transitions', known: false,
algos: 'Screen copy to texture, alpha crossfade, full-screen quads, white vignette', use: 'Cuts, fades, flashbacks',
lede: 'To melt one scene into another you need both pictures at once. Copy the first into a texture, draw the second, and lay the copy on top.',
shots: [[275, 'Memory: a scene inside a soft white frame.', 'Pale mountains in a white vignette'], [280, 'The next one.', 'Peacock in a white vignette'], [112, 'Lightning is one white quad for a few frames.', 'A white flash over the plateau']],
idea: r`<p>Most transitions are just a <b>rectangle over the whole screen</b>:</p>
<ul><li><b>Fade to black</b>: a black quad with alpha from 0 to 1.</li><li><b>Flash</b>: a white quad with alpha from 1 to 0, quickly. Lightning is two flashes close together.</li><li><b>Memory frame</b>: a ring that is clear in the middle and white at the rim.</li></ul>
<p>A <b>crossfade</b> needs two scenes at the same time. Draw scene A into the back buffer. <code>glCopyTexImage2D</code> copies the back buffer into a texture. Clear, draw scene B, then draw the copy of A on top with alpha 1 − t.</p>
<p>Nobody sees the intermediate steps, because only <code>SwapBuffers</code> brings the back buffer to the screen. The price is that you draw two scenes during the fade. If A does not need to move, copy it once and draw only B.</p>`,
maths: r`<p>The crossfade is the same lerp again, done by the blend unit:</p>$$C = (1 - t) \cdot A + t \cdot B$$
<p>With the copy of $A$ as source, $\alpha = 1 - t$, and $B$ already on the screen:</p>$$C = \alpha A + (1 - \alpha) B$$
<p>A flash that fades over $T$ seconds feels natural when it drops quickly at first:</p>$$\alpha(t) = \left(1 - \frac{t}{T}\right)^2$$
<p><b>Texture size.</b> Very old cards need powers of two. For a 1920 × 1080 window that is 2048 × 2048, and you use only the part up to $s = 1920/2048 = 0.9375$ and $t = 1080/2048 = 0.527$.</p>
<div class="worked"><p><b>Worked example.</b> t = 0.25, A = (0.6, 0.74, 0.8), B = (0.7, 0.52, 0.78).</p><p>α = 0.75. Red: 0.75 · 0.6 + 0.25 · 0.7 = 0.625. Green: 0.685. Blue: 0.795.</p></div>`,
code: r`<c>
sceneA(localA);
glBindTexture(GL_TEXTURE_2D, screenTex);
glCopyTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, 0, 0, winW, winH, 0);

sceneB(localB);                        // clears and draws as usual

begin2D();                             // glOrtho(0, 1, 0, 1, -1, 1), no depth, no light
glEnable(GL_TEXTURE_2D);
glColor4f(1.0f, 1.0f, 1.0f, 1.0f - t);
fullQuad();                            // texture coordinates 0..1
glDisable(GL_TEXTURE_2D);
end2D();
</c>
<p>Set the filter of <code>screenTex</code> to <code>GL_LINEAR</code>. The default expects mipmaps, and the quad would stay white.</p>`,
tryit: r`<ol><li>Untick <b>Play</b> and drag the crossfade by hand.</li><li>Change the flash length from 0.6 to 0.15. Then add a second flash 0.25 s later for lightning.</li><li>Swap the two colours of the vignette ring. The white moves to the middle.</li></ol>`,
bugs: [['The copy is black', 'You copied after <code>SwapBuffers</code>, or before drawing. Copy at the end of scene A.'], ['The faded picture is too dark', 'Lighting or fog is on during the 2D pass, or the current colour is not white.'], ['Only a part of the screen is copied', 'Width and height are from the old window size. Store them in <code>resize</code>.'], ['The frame rate halves during fades', 'Both scenes are drawn. Freeze scene A: copy once at the start of the fade.']],
demo: r`<p>Let the director own the transitions: each scene entry has a type (cut, black, white, crossfade) and a length. The montage at 4:33 is then five table rows. It shows scenes you already built, at a different local time, so it costs almost no new work.</p>`,
quiz: [['What does glCopyTexImage2D read?', ['The screen as you see it', 'The current read buffer, normally the back buffer', 'A BMP file'], 1, 'So copy after drawing and before swapping.'], ['t = 1 in the crossfade. What do you see?', ['Only A', 'Only B', 'White'], 1, 'The copy of A has alpha 0.'], ['How is a fade to black done in FFP?', ['Lower every light', 'A black quad with growing alpha', 'glClearColor(0, 0, 0, t)'], 1, 'One quad darkens everything, whatever the scene contains.']],
practice: [['Design lightning with two flashes from 112.0 s.', 'Flash 1 from 112.00 to 112.10 and flash 2 from 112.18 to 112.50, both with α = (1 − t/T)². Use the larger of the two.'], ['How do you dissolve a whole scene to white and keep the subtitles readable?', 'Draw the white quad before the subtitles. Order in the 2D pass decides what is on top.']],
sample: 'montage' });

add('cinema', { id: 'text', title: 'Text, subtitles and credits', short: 'Subtitles', known: false,
algos: 'Unicode text to bitmap, alpha texture, orthographic overlay, fade envelope', use: 'Subtitles, labels, credits in any language',
lede: 'OpenGL cannot draw letters. Windows can, and it also knows how to join Devanagari letters. Let it draw once, and keep the picture as a texture.',
shots: [[16, 'Two lines: Marathi and a smaller English one.', 'Marathi subtitle below Grace'], [247, 'A voice, as text.', 'The word Grace below the character'], [305, 'Credits.', 'White credits on black']],
idea: r`<p>Many FFP samples draw text with <code>wglUseFontBitmaps</code> or <code>wglUseFontOutlines</code>: one display list per character. That works for English. It fails for Marathi, because Devanagari letters change shape depending on their neighbours. In क्षा, for instance, three code points and a vowel sign become one joined form, and the sign in कि is drawn <em>before</em> its letter. This is called <b>text shaping</b>.</p>
<p>So draw whole lines, not letters:</p>
<ol><li>Convert the UTF-8 string to UTF-16 with <code>MultiByteToWideChar</code>.</li><li>Let GDI draw it white on black into a bitmap, with a font that has Devanagari such as <b>Nirmala UI</b>.</li><li>Copy the brightness into the alpha channel and set the colour to white.</li><li>Upload it once as a texture. From then on, the subtitle is one quad.</li></ol>
<p>On screen, use <code>glOrtho</code> with one unit per pixel. Draw a dark copy two pixels lower first, so that the text is readable on any background.</p>`,
maths: r`<p><code>glOrtho(0, w, 0, h, -1, 1)</code> maps pixels to NDC without any perspective:</p>$$x_{ndc} = \frac{2x}{w} - 1, \quad y_{ndc} = \frac{2y}{h} - 1$$
<p>A line that is visible from $a$ to $b$ seconds and fades over $f$ seconds at both ends:</p>$$alpha(t) = clamp\left(\min\left(\frac{t - a}{f}, \frac{b - t}{f}\right), 0, 1\right)$$
<p>Scale the text with the window, so it has the same share of the height everywhere: $s = h / 700$. Credits roll with constant speed $v$. Line $i$ is at:</p>$$y_i = y_0 + vt - i \cdot spacing$$
<div class="worked"><p><b>Worked example.</b> A subtitle from 14.0 s to 18.0 s, with a fade of 0.35 s. What is alpha at 17.9 s?</p><p>(17.9 − 14) / 0.35 = 11.1 and (18 − 17.9) / 0.35 = 0.286. The smaller is 0.286.</p></div>
<p>UTF-8 uses 3 bytes for each Devanagari code point. That is why <code>strlen</code> does not give you the number of letters.</p>`,
code: r`<c>
// once, in initialize()
loadTextTexture("सांगण्यापेक्षा दाखवलं तर?", 44, &texture, &w, &h);

// every frame, after the 3D scene
glMatrixMode(GL_PROJECTION);  glPushMatrix();  glLoadIdentity();
glOrtho(0, winW, 0, winH, -1, 1);
glMatrixMode(GL_MODELVIEW);   glPushMatrix();  glLoadIdentity();
glDisable(GL_DEPTH_TEST);  glDisable(GL_LIGHTING);  glDisable(GL_FOG);
glEnable(GL_TEXTURE_2D);
glEnable(GL_BLEND);
glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
textAt(texture, winW / 2 + 2, 118, w, h, 0, 0, 0, alpha);        // shadow
textAt(texture, winW / 2,     120, w, h, 1, 0.95f, 0.82f, alpha);
</c>
<p><code>loadTextTexture</code> is in <code>template/ds_study.h</code>, with the GDI code you need on Windows. Save your source file as UTF-8 and compile with <code>/utf-8</code>, or the Marathi text arrives broken.</p>`,
tryit: r`<ol><li>Change the Marathi line to your own sentence and press Run.</li><li>Change the fade time of 0.35 in <code>fadeInOut</code> to 1.5.</li><li>Add your group members to <code>credits</code>. The number 5 appears in several places, so make it a <code>#define</code>.</li></ol>`,
bugs: [['Boxes or question marks instead of letters', 'The font has no Devanagari, or the source was not compiled as UTF-8.'], ['Letters stand side by side and do not join', 'You draw character by character. Draw the whole line at once.'], ['Text is upside down', 'A normal bitmap starts at the top. A positive <code>biHeight</code> gives you the bottom row first, which OpenGL wants.'], ['Text is blurry', 'The texture is scaled up. Create it at the size you show it, and place it on whole pixels.'], ['Black boxes around the text', 'Alpha was not filled in. GDI leaves it at 0 or untouched.']],
demo: r`<p>Put all lines in one table with Marathi, English, start and end. Make every texture during loading. If the demo runs on another PC, check that Nirmala UI is there. It comes with Windows 8 and later. Or ship a font file with the demo and load it with <code>AddFontResourceExW</code>.</p>`,
quiz: [['Why not one display list per letter for Marathi?', ['It is too slow', 'Letters join and change shape', 'Display lists cannot hold textures'], 1, 'Only the whole line can be shaped correctly.'], ['Which projection do you use for subtitles?', ['gluPerspective', 'glOrtho', 'glFrustum'], 1, 'One unit can equal one pixel.'], ['Where does the text texture get its alpha from?', ['From the brightness GDI drew', 'From glColor3f', 'From the depth buffer'], 0, 'White letters on black: brightness is coverage.']],
practice: [['A subtitle texture is 600 × 70 and the window is 1920 × 1080. Where do you put its centre for a margin of 8% at the bottom?', 'x = 960 and y = 0.08 · 1080 + 35 = 121 pixels.'], ['The credits have 12 lines with 60 px spacing in a 1080 px window. At 130 px/s, how long until the last line has left?', '(1080 + 11 · 60) / 130 = 13.4 s, plus the height of one line. Your credits last 12 s, so roll a little faster.']],
sample: 'subtitles' });

add('cinema', { id: 'director', title: 'The director: one clock for many scenes', short: 'Director and sync', known: false,
algos: 'Timeline table, scene-local time, audio clock, batching, frame budget', use: 'Demos, cutscenes, trailers',
lede: 'A cutscene or demo is a list of scenes and one clock. If there is music, the music is the clock.',
shots: [[20, '0:20, first scene.', 'Grace and Thembu on Erid'], [191, '3:11, eleventh scene.', 'Purple evening over the fields'], [293, '4:53, one scene seen again as a memory.', 'Grace and Thembu in a white frame']],
idea: r`<p>Write a table with a start, an end and a function for each scene. Each frame, ask the song where it is, look up the scene, and call its function with <b>local time</b>: seconds since this scene began. A scene never knows what comes before it, so you can move it or work on it alone.</p>
<p><b>The song is the master clock.</b> If you add up frame times yourself, small errors grow, and after five minutes the picture is out of step. When a frame is slow, the picture should skip forward. It should never wait.</p>
<p><b>Scenes are functions of time.</b> Where possible, compute positions directly from local time and do not add up small steps. Then you can jump to 3:44 and see exactly what should be there. Particles are the exception, so start them when the scene begins.</p>
<p><b>Frame budget.</b> At 60 frames per second you have 16.7 ms. In FFP the usual cause of slowness is thousands of <code>glVertex</code> calls per frame. Put still things in display lists, and moving meshes in <b>vertex arrays</b>.</p>`,
maths: r`<p>Scene and local time at song time $T$, with scene starts $s_i$:</p>$$i = \max\{ j : s_j \le T \}, \quad local = T - s_i$$
<p>Beats. A song with $B$ beats per minute has beat number $n$ at:</p>$$T_n = offset + n \cdot \frac{60}{B}$$
<p>A pulse that jumps to 1 on each beat and dies away, for flashes and camera kicks:</p>$$pulse = e^{-k \cdot ((T - offset) \bmod \frac{60}{B})}$$
<p>Frame budget: $1000 / 60 = 16.7$ ms. Work is limited by the slower of CPU and GPU, not by their sum.</p>
<div class="worked"><p><b>Worked example.</b> T = 109.0 s. The rain scene starts at 101.0 and ends at 122.0.</p><p>local = 8.0 s, and progress = 8 / 21 = 0.38.</p><p>A clock that loses 0.1 ms per frame is wrong by 18,600 · 0.1 ms = 1.86 s at the end of 310 s at 60 fps. That is why you ask the song.</p></div>`,
code: r`<c>
typedef struct Scene { float start, end; void (*draw)(float local, float length); } Scene;
Scene scenes[] = {
    {   0.0f,  24.0f, eridDusk },
    {  24.0f,  33.0f, liftOff },
    {  33.0f,  45.0f, space },
    /* ... */
};

// ask the song (link with winmm.lib)
mciSendStringW(L"open song.mp3 type mpegvideo alias song", NULL, 0, NULL);
mciSendStringW(L"set song time format milliseconds", NULL, 0, NULL);
mciSendStringW(L"play song", NULL, 0, NULL);
...
WCHAR buf[32];
mciSendStringW(L"status song position", buf, 32, NULL);
float T = _wtoi(buf) / 1000.0f;
</c>
<p>MCI may report the position in coarse steps. If motion stutters, run on <code>QueryPerformanceCounter</code> between reports, and correct gently when the two differ by more than about 30 ms.</p>
<p>For meshes that change every frame, a vertex array sends everything in one call. It is part of OpenGL 1.1, so it is still fixed function:</p>
<c>
glEnableClientState(GL_VERTEX_ARRAY);
glEnableClientState(GL_COLOR_ARRAY);
glVertexPointer(3, GL_FLOAT, 0, positions);
glColorPointer(3, GL_FLOAT, 0, colors);
glDrawArrays(GL_QUADS, 0, count);
</c>`,
tryit: r`<ol><li>Drag <b>Song time</b>. Each jump lands in the right scene at the right local time, and the console prints every change.</li><li>Change the start of one scene and the end of the one before it.</li><li>Replace <code>case</code> colours in <code>drawScene</code> with a call to something you built in another lesson.</li></ol>`,
bugs: [['Picture and song drift apart', 'You add up frame times. Read the position from the song.'], ['A scene looks different each time', 'It uses <code>rand()</code> without a fixed seed, or state left by the scene before. Call <code>srand</code> and set your GL state at the start of each scene.'], ['A long pause at a scene change', 'Textures or lists are made in the middle of the demo. Make them all during loading.'], ['Fast on your PC, slow on another', 'Count the <code>glVertex</code> calls per frame. Move still meshes to display lists.']],
demo: r`<p>Build this first, with empty coloured scenes at the right times and the song playing. Add keys for development: pause, jump 5 seconds, next scene. Each person in the group can then own a few scenes and one file each, and the demo runs from the first week.</p>`,
quiz: [['What should drive the demo clock?', ['The frame counter', 'The playback position of the song', 'Sleep(16)'], 1, 'Then picture and sound cannot drift apart.'], ['Song time is 130 s and the peacock scene began at 122 s. What is the local time?', ['8 s', '130 s', '0.94 s'], 0, '130 − 122.'], ['Which is best for a mountain that never changes?', ['glVertex calls each frame', 'A display list', 'A new texture each frame'], 1, 'The data is sent once.']],
practice: [['The song has 96 beats per minute. How long is one beat, and how many frames at 60 fps?', '60 / 96 = 0.625 s, which is 37.5 frames.'], ['How do you test only the waterfall quickly?', 'Start the song at that time: <code>mciSendStringW(L"play song from 222000", ...)</code>, and read the position as usual.']],
sample: 'director' });
})(window);
