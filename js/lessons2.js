/* lessons2.js - building the world, and the atmosphere */
(function (G) {
const r = String.raw, add = (part, l) => G.DSLessons.push(Object.assign({ part }, l));

/* ================= BUILDING THE WORLD ================= */
add('world', { id: 'voxels', title: 'Brick planets, hidden faces and display lists', short: 'Voxels and display lists', known: false,
algos: 'Voxel grid, sphere test, hidden face removal, display lists', use: 'Block worlds, planets, static scenery',
lede: 'A planet made of bricks has thousands of cubes, and almost all of their faces can never be seen. Skip those, store the rest once, and the planet costs one call per frame.',
shots: [[44, 'Earth as a ball of bricks.', 'A blue and green brick Earth in space'], [40, 'The red planet of the first scene.', 'A red planet with the ship flying away from it'], [31, 'The arch and cliffs can use the same method.', 'Brick cliffs and an arch with the ship in the sky']],
idea: r`<p>A <b>voxel</b> is a cell in a 3D grid. For each cell ask one question: is it solid? For a ball the answer is an equation. For a cliff or a cloud it can be noise or a small hand-made table.</p>
<p>Drawing all six faces of every solid cell is wasteful. A face between two solid cells is buried. So check the six neighbours and keep a face only when the neighbour is empty. For the planet in the sample this keeps 3,174 of 55,026 faces, about 6%.</p>
<p>The second saving is the <b>display list</b>. Between <code>glNewList</code> and <code>glEndList</code>, OpenGL records your commands instead of running them. <code>glCallList</code> replays them. The driver can keep the data on the graphics card, so your CPU loop runs once in <code>initialize</code> and never again.</p>
<p>A list is frozen. You cannot change a colour inside it afterwards. Transformations, lights and fog set <em>before</em> <code>glCallList</code> still apply, so a planet in a list can spin, be lit and fade into fog.</p>`,
maths: r`<p>A cell at $(x, y, z)$ is inside a ball of radius $r$ when:</p>$$x^2 + y^2 + z^2 \le r^2$$
<p>Comparing squares avoids a square root. A face in direction $\vec{n}$ is visible when the cell is solid and the next one is not:</p>$$solid(\vec{p}) = 1 \; \text{and} \; solid(\vec{p} + \vec{n}) = 0$$
<p>Why it helps so much: the number of cells grows with volume, and the number of visible faces grows with surface.</p>$$cells \approx \frac{4}{3}\pi r^3, \quad faces \approx 6\pi r^2, \quad \frac{faces}{6 \cdot cells} \approx \frac{3}{4r}$$
<p>The $6\pi r^2$ comes from looking along each of the six axis directions. From each one you see a full disc, $\pi r^2$, of unit squares.</p>
<div class="worked"><p><b>Worked example.</b> $r = 13$.</p><p>The estimate says $3 / (4 \cdot 13) = 5.8\%$. The program counts 3,174 / 55,026 = 5.8%.</p></div>`,
code: r`<c>
GLuint planet = glGenLists(1);
glNewList(planet, GL_COMPILE);
glBegin(GL_QUADS);
for (int x = -R; x <= R; x++)
for (int y = -R; y <= R; y++)
for (int z = -R; z <= R; z++)
{
    if (!solid(x, y, z)) continue;
    if (!solid(x + 1, y, z)) face(x, y, z, 1, 0, 0);
    // ... the other five directions
}
glEnd();
glEndList();

// render()
glRotatef(getTime() * 18.0f, 0.0f, 1.0f, 0.0f);
glCallList(planet);
</c>
<p>Create lists in <code>initialize</code>, delete them in <code>uninitialize</code> with <code>glDeleteLists</code>.</p>`,
tryit: r`<ol><li>Change <code>#define R 13</code> to 8 and to 18. Read the percentage in the console each time and compare it with $3/(4r)$.</li><li>Change the colours in <code>buildPlanet</code> to reds and browns to make the first planet.</li><li>Change <code>solid</code> to return 0 when <code>x * x + y * y &lt; 30</code>. You drill a hole through the planet, and the inside walls appear by themselves.</li></ol>`,
bugs: [['The planet never changes when you edit a variable', 'The list was compiled earlier. Compile it again after the change.'], ['Start-up takes seconds', 'You call <code>glNewList</code> inside <code>render</code>, or the grid is very large. Build once.'], ['Holes in the surface', 'The neighbour test and the solid test disagree at the grid edge. Treat cells outside the grid as empty.']],
demo: r`<p>Put every still set in a list: plateau, cliffs, mountains, steps, house. Make two versions of sets that also appear in sonar, one in colour and one in grey, because the colour is frozen inside the list. The mini demo does this.</p>`,
quiz: [['Which of these still works on an object in a display list?', ['Changing its vertex colours', 'Rotating it with glRotatef before the call', 'Moving one of its bricks'], 1, 'The list is replayed with the current matrix.'], ['You double the planet radius. How do the visible faces grow?', ['About 2 times', 'About 4 times', 'About 8 times'], 1, 'Surface grows with the square of the radius. Only buried cells grow with the cube.'], ['Why compare squared distances?', ['It is more accurate', 'It avoids a square root and gives the same answer', 'glVertex needs squares'], 1, 'Both sides are positive, so squaring keeps the order.']],
practice: [['Write the solid test for an arch: a half ring in the xy plane, outer radius 10, inner radius 7, depth 4.', '<code>float d = x*x + y*y; return y &gt;= 0 &amp;&amp; d &lt;= 100 &amp;&amp; d &gt;= 49 &amp;&amp; abs(z) &lt;= 2;</code>'], ['The orbit rings at 0:37: which primitive, and which loop?', '<code>GL_LINE_LOOP</code> with points at (R cos a, 0, R sin a) for a from 0 to 2π, tilted with one <code>glRotatef</code>.']],
sample: 'planet' });

add('world', { id: 'terrain', title: 'Terrain: height maps, noise and smoothing', short: 'Terrain', known: true,
algos: 'Height map, value noise, fBm, box blur, quantising', use: 'Mountains, hills, landscapes',
lede: 'A mountain range is a table of heights. It can come from a picture, or from noise.',
shots: [[87, 'Sahyadri as columns of bricks.', 'Brown brick mountains with a beach'], [78, 'The same range from the sea.', 'Mountains across a blue sea'], [6, 'Erid is the same idea with other colours.', 'A brown brick cliff behind a lake']],
idea: r`<p>A <b>height map</b> stores one height per (x, z) cell. In your group's heightMap project, the height is the brightness of a pixel in an image. That gives you control: you can paint the mountain you want.</p>
<p><b>Noise</b> makes heights by itself. Plain <code>rand()</code> is useless here, because neighbours would have nothing to do with each other. <b>Value noise</b> puts random heights on a coarse grid and blends smoothly in between.</p>
<p>One layer looks like soft hills. Real mountains have large shapes, small shapes on them, and rocks on those. So add several layers, called <b>octaves</b>. Each is twice as fine and, with a gain of 0.5, half as tall. The sum is called fractal Brownian motion, or <b>fBm</b>.</p>
<p>A <b>box blur</b> replaces each height by the average of its 3 × 3 neighbourhood. It removes the spikes that come from image noise. Finally, <b>quantising</b> rounds each height down to a whole brick, and the Roblox look appears.</p>`,
maths: r`<p>Blend four lattice heights $a, b, c, d$ around a point, with $u$ and $v$ its position inside the cell:</p>$$fade(t) = t^2(3 - 2t), \quad lerp(a, b, t) = a + (b - a)t$$
$$noise = lerp(lerp(a, b, fade(u)), \; lerp(c, d, fade(u)), \; fade(v))$$
<p>The fade curve has slope 0 at both ends, so cells join without a visible crease. Sum the octaves:</p>$$fBm(x, z) = \frac{\sum_{i=0}^{n-1} g^i \cdot noise(2^i x, \; 2^i z)}{\sum_{i=0}^{n-1} g^i}$$
<p>Smooth, then snap to brick height $b$:</p>$$h'_{i,j} = \frac{1}{9}\sum_{p=-1}^{1}\sum_{q=-1}^{1} h_{i+p, j+q}, \quad h_{brick} = \lfloor h / b \rfloor \cdot b$$
<div class="worked"><p><b>Worked example.</b> Three octaves at one point give 0.8, 0.4 and 0.6, with gain 0.5.</p><p>Sum: 0.8 + 0.5 · 0.4 + 0.25 · 0.6 = 1.15. Divide by 1 + 0.5 + 0.25 = 1.75, which gives 0.657.</p><p>With amplitude 14 the height is 9.2. With bricks of 1 it snaps to 9.</p></div>`,
code: r`<p>The middle of a smooth terrain is a grid of quads. The brick version draws a flat top for each cell and a wall only where the neighbour has another height:</p>
<c>
float h = hgt[i][j], hr = hgt[i + 1][j];
glVertex3f(i, h, j);          glVertex3f(i, h, j + 1);
glVertex3f(i + 1, h, j + 1);  glVertex3f(i + 1, h, j);
if (hr != h)                                   // wall on the right side
{
    glVertex3f(i + 1, h, j);       glVertex3f(i + 1, h, j + 1);
    glVertex3f(i + 1, hr, j + 1);  glVertex3f(i + 1, hr, j);
}
</c>
<p>For a blur you need <b>two arrays</b>. If you write results into the array you are reading, each average includes already blurred neighbours and the terrain smears to one side.</p>`,
tryit: r`<ol><li>Set octaves to 1, then raise it step by step.</li><li>Raise the gain to 0.8. The small octaves become loud and the hills turn into rubble.</li><li>Set brick height to 0 for the smooth version, then tick <b>Use heightmap.png</b> and add smoothing passes.</li></ol>`,
bugs: [['The terrain changes every frame', 'You call <code>rand()</code> in the noise. Use a hash of (x, z), which always gives the same answer.'], ['Visible grid lines in the hills', 'You blended with plain linear interpolation. Use the fade curve.'], ['Sliders feel slow', 'You rebuild the heights every frame. Rebuild only when a value changed, as the sample does.'], ['The image looks stretched or sheared', 'Image rows are padded to 4 bytes, or width and height are swapped in the index.']],
demo: r`<p>For Sahyadri, use a painted height map so the peaks stand where the camera needs them, and add two faint octaves of noise for detail. For the cliffs on Erid, pure noise is enough. Build once and store the result in a display list. The green change needs a colour per column, so see the next lesson first.</p>`,
quiz: [['What does each extra octave add?', ['Bigger hills', 'Finer, weaker detail', 'More colours'], 1, 'Frequency doubles and height is multiplied by the gain.'], ['Why must the noise not use rand() per point?', ['rand is slow', 'The same point must always get the same height', 'rand only gives integers'], 1, 'Otherwise the mountain boils, and neighbouring cells would not agree on shared corners.'], ['What does floor(h / 2) · 2 do to 7.3?', ['Gives 7', 'Gives 6', 'Gives 8'], 1, '7.3 / 2 = 3.65, floor is 3, times 2 is 6.']],
practice: [['Blur the row 0, 0, 9, 0, 0 with a 3-wide average.', '0, 3, 3, 3, 0 (leaving the ends as they are). The spike is spread and its total stays 9.'], ['How would you make ridges instead of round hills?', 'Use <code>1 - fabsf(2 * noise - 1)</code>. The fold at 0.5 becomes a sharp crest.']],
sample: 'terrain' });

add('world', { id: 'color', title: 'Brown to green: colour ramps and masks', short: 'Colour change', known: false,
algos: 'Linear interpolation, smoothstep, height ramp, moving mask', use: 'Seasons, time of day, weather',
lede: 'The monsoon arrives in four seconds of screen time. One number between 0 and 1 does it, and giving each brick its own number makes it look alive.',
shots: [[87, 'Before: dry brown.', 'Dry brown brick mountains'], [94, 'After: monsoon green with low cloud.', 'The same mountains, now green']],
idea: r`<p><b>Linear interpolation</b> (lerp) mixes two values. At t = 0 you get the first, at t = 1 the second. A colour is three numbers, so do it three times.</p>
<p>If every brick uses the same t, the mountain fades like a slide show. It is nicer when green <em>sweeps</em>. Give each column its own t from how far the rain front has passed it. This per-brick number is called a <b>mask</b>.</p>
<p><code>smoothstep(a, b, x)</code> makes a good mask. It is 0 below a, 1 above b, and an S-shaped curve between. The distance b − a is the softness of the edge.</p>
<p>The base colour itself can also come from a lerp, using height: lighter soil below, darker rock above. Stack the two lerps, and add a small fixed variation per brick so that flat areas do not look like plastic.</p>`,
maths: r`$$C = A + (B - A) \cdot t, \quad 0 \le t \le 1$$
$$t = clamp\left(\frac{x - a}{b - a}, 0, 1\right), \quad smoothstep = t^2(3 - 2t)$$
<p>Why that polynomial? We want a cubic $s(t)$ with $s(0) = 0$, $s(1) = 1$ and zero slope at both ends. Its slope is:</p>$$s'(t) = 6t - 6t^2 = 6t(1 - t)$$
<p>which is zero at 0 and at 1. For column $i$ with height $h$ and the rain front at position $F$:</p>$$wet_i = smoothstep(0, \; softness, \; F - i + 0.5h)$$
<p>The $0.5h$ lets high peaks turn green a little earlier, as if cloud touches them first.</p>
<div class="worked"><p><b>Worked example.</b> Column 40, height 20, front at 42, softness 18.</p><p>x = 42 − 40 + 10 = 12, so t = 12 / 18 = 0.667.</p><p>smoothstep = 0.667² · (3 − 1.333) = 0.741. The column is 74% green.</p><p>Red channel from 0.56 to 0.16: 0.56 − 0.40 · 0.741 = 0.26.</p></div>`,
code: r`<c>
float smoothstep(float a, float b, float x)
{
    float t = clamp01((x - a) / (b - a));
    return t * t * (3.0f - 2.0f * t);
}

float high = clamp01(h / 34.0f);                                  // where on the mountain
float wet  = smoothstep(0.0f, softness, front - i + h * 0.5f);    // has the rain arrived
Color c = mix(mix(dryLow, dryHigh, high), mix(wetLow, wetHigh, high), wet);
glColor3f(c.r, c.g, c.b);
</c>
<p>These colours change every frame, so this mesh cannot live in a display list <em>while it changes</em>. Draw the dry list before, the live mesh during the change, and the green list after. A vertex array with a colour array is the faster way: only the colour array is rewritten.</p>`,
tryit: r`<ol><li>Turn off <b>Play</b> and drag the <b>Rain front</b>.</li><li>Set softness to 0.5. The edge is hard and looks like a wipe. Set it to 60 and it looks like a fade.</li><li>Change <code>front - i</code> to <code>front - h * 4</code>. Green now climbs from the bottom up.</li></ol>`,
bugs: [['Colours turn strange before they arrive', 't went past 1 or below 0. Clamp it.'], ['The change is grey in the middle', 'A straight line between opposite colours passes through grey. Add a third colour in the middle and mix in two steps.'], ['Divide by zero', 'softness is 0. Keep a small minimum.']],
demo: r`<p>The same two functions return in many scenes: the sky from day to dusk (2:36 to 3:16), the light getting darker when the rain begins (1:41), fog density, and the fade of every subtitle. Put <code>clamp01</code>, <code>smoothstep</code> and <code>mix</code> in one shared file.</p>`,
quiz: [['lerp(10, 20, 0.3) is', ['13', '3', '17'], 0, '10 + 10 · 0.3 = 13.'], ['What is special about smoothstep at 0 and 1?', ['Its slope is zero', 'It jumps', 'It is undefined'], 0, 'So motion or colour starts and stops gently.'], ['How do you make green sweep from left to right?', ['Use the same t for all bricks', 'Let t depend on the x of the brick and the time', 'Use two display lists'], 1, 'Each brick gets its own t from its distance to the front.']],
practice: [['Write the mask for a circle of green growing around Grace at (gx, gz).', '<code>1 - smoothstep(radius - 3, radius, dist)</code>, where dist is the distance from the brick to (gx, gz) and the radius grows with time.'], ['How do you mix three colours at 0, 0.5 and 1?', 'If t &lt; 0.5 use mix(A, B, t · 2), else mix(B, C, (t − 0.5) · 2).']],
sample: 'monsoon' });

add('world', { id: 'lighting', title: 'Lights, materials and normals', short: 'Lighting', known: false,
algos: 'Blinn-Phong per vertex, directional light, colour material, flat and smooth shading', use: 'Every 3D scene',
lede: 'This is the largest single jump in quality you can make. Without light, a brick is a flat shape.',
shots: [[166, 'Top, side and front of each leg have different brightness.', 'Thembu in the paddy in daylight'], [120, 'The same characters in rain light: lower and bluer.', 'Grace and Thembu in dark rain'], [180, 'Evening light is pink.', 'Grace and Thembu under a purple sky']],
idea: r`<p>FFP computes light at each vertex from three parts:</p>
<ul><li><b>Ambient</b>: a constant amount, as if light came from everywhere. It keeps shadows from being black.</li><li><b>Diffuse</b>: depends on how directly the surface faces the light. This part shows shape.</li><li><b>Specular</b>: a highlight where the surface would mirror the light into the eye. It makes things look hard, wet or polished.</li></ul>
<p>The <b>light</b> has a colour for each part, and so does the <b>material</b>. They are multiplied, channel by channel. A green brick under red light is black, because it has no red to give back.</p>
<p>The fourth number of the light position decides its kind. With <b>w = 0</b> the light is a direction, like the sun. With <b>w = 1</b> it is a point, like a lamp, and it can fade with distance.</p>
<p><code>GL_COLOR_MATERIAL</code> lets <code>glColor3f</code> set the material colour. Your existing coloured code then works under light, once it has normals.</p>`,
maths: r`<p>With unit vectors $N$ (normal), $L$ (to the light), $V$ (to the eye):</p>$$H = \frac{L + V}{|L + V|}$$
$$C = E_m + G \cdot A_m + \sum_{lights} f \cdot \left[ A_l A_m + D_l D_m \max(N \cdot L, 0) + S_l S_m \max(N \cdot H, 0)^{s} \right]$$
<p>$A$, $D$ and $S$ are the ambient, diffuse and specular colours of the light ($l$) and the material ($m$). $E_m$ is emission, $G$ the global ambient and $s$ the shininess, from 0 to 128. The specular part is dropped when $N \cdot L$ is 0 or less. The result is clamped to 1.</p>
<p>For a lamp at distance $d$ the factor $f$ is:</p>$$f = \frac{1}{k_c + k_l d + k_q d^2}$$
<p>Normals are transformed by the inverse transpose of the modelview matrix. The part you notice: <code>glScalef(2, 2, 2)</code> makes normals half as long, and the object gets darker. <code>GL_NORMALIZE</code> repairs the length.</p>
<div class="worked"><p><b>Worked example.</b> Brick (0.8, 0.4, 0.2), light ambient 0.3, diffuse 0.8, and $N \cdot L = 0.5$.</p><p>Total light: 0.3 + 0.8 · 0.5 = 0.7.</p><p>Colour: (0.56, 0.28, 0.14). The side facing away gets only 0.3, which gives (0.24, 0.12, 0.06).</p></div>`,
code: r`<c>
// initialize()
GLfloat ambient[] = { 0.35f, 0.38f, 0.42f, 1.0f };     // bluish sky light
GLfloat diffuse[] = { 0.85f, 0.82f, 0.75f, 1.0f };     // warm sun
glLightfv(GL_LIGHT0, GL_AMBIENT, ambient);
glLightfv(GL_LIGHT0, GL_DIFFUSE, diffuse);
glEnable(GL_LIGHT0);
glEnable(GL_LIGHTING);
glEnable(GL_NORMALIZE);
glColorMaterial(GL_FRONT_AND_BACK, GL_AMBIENT_AND_DIFFUSE);
glEnable(GL_COLOR_MATERIAL);

// render(), right after gluLookAt
GLfloat sun[] = { 0.5f, 1.0f, 0.6f, 0.0f };            // w = 0: direction
glLightfv(GL_LIGHT0, GL_POSITION, sun);
</c>
<p>OpenGL multiplies the light position by the modelview matrix <b>at the moment you set it</b>. Set it after the camera and it stays in the world. Set it before the camera and it is stuck to the camera like a head torch.</p>`,
tryit: r`<ol><li>Move the <b>Sun angle</b> from 0° to 180° and watch the highlight cross the sphere.</li><li>Lower <b>Sphere slices</b> to 6. The highlight blinks as corners pass through it, because light is computed only at corners.</li><li>Untick <b>GL_NORMALIZE</b>. The brick is scaled by 2.2 and gets darker. The sphere is not scaled and stays the same.</li><li>Set ambient to 0 for space, and to 0.6 for a cloudy day.</li></ol>`,
bugs: [['The object is one flat colour under light', 'No normals were sent, so one old normal is used for every face.'], ['Everything is grey', 'Lighting ignores <code>glColor</code>. Enable <code>GL_COLOR_MATERIAL</code>, after <code>glColorMaterial</code>.'], ['The sun turns with the camera', '<code>GL_POSITION</code> was set before <code>gluLookAt</code>.'], ['Subtitles are dark', 'Lighting is still on while you draw 2D. Disable it there.'], ['Every object has a shiny spot', 'The specular material is state. Set it back to black after the glass suit.']],
demo: r`<p>Keep a small table of lights per scene: Erid dusk (orange sun low, purple ambient), plateau (white sun, blue ambient), rain (weak grey-blue), sunset (pink). Lerp between two rows when the weather changes. For the glowing discs at 3:32 use emission, or simply switch lighting off while you draw them.</p>`,
quiz: [['What does w = 0 in the light position mean?', ['The light is off', 'The light is a direction, like the sun', 'The light is at the origin'], 1, 'All rays are then parallel.'], ['A face has N · L = −0.4. How much diffuse light does it get?', ['−0.4', '0', '0.4'], 1, 'Negative values are clamped to 0. The face looks away from the light.'], ['Why can a large quad miss a specular highlight?', ['Specular is off by default', 'Light is computed only at the corners', 'The depth test removes it'], 1, 'If no corner lies in the highlight, the blend between corners cannot show it.']],
practice: [['Light diffuse (1, 0.5, 0.5), brick (0.4, 0.6, 0.2), N · L = 1, no ambient. What is the result?', '(0.4, 0.3, 0.1). Multiply channel by channel. The pink light takes away half of the green.'], ['Give the normals for a ramp that rises 1 for every 2 forward (−z).', 'The slope direction is (0, 1, −2). A vector at right angles, pointing up, is (0, 2, 1). Normalised: (0, 0.89, 0.45).']],
sample: 'lighting' });

add('world', { id: 'textures', title: 'Stud textures, filtering and mipmaps', short: 'Textures', known: true,
algos: 'Texture mapping, bilinear and trilinear filtering, mipmaps, texture environment', use: 'Ground, walls, clothes, faces',
lede: 'The studs are what make it look like Roblox. One small grey picture, repeated and tinted, covers the whole world.',
shots: [[216, 'One stud picture, repeated and tinted grey.', 'Studded grey stone between the legs of Thembu'], [123, 'The same picture on fields of many colours.', 'Studded fields seen from above'], [16, 'The sweater is a texture too.', 'Grace in a knitted sweater']],
idea: r`<p>A texture is an image on the graphics card. Every corner gets a <b>texture coordinate</b> (s, t), where (0, 0) is one corner of the image and (1, 1) the opposite one. The rasteriser blends the coordinates across the face, and each pixel looks up its own colour.</p>
<p>With <code>GL_REPEAT</code>, coordinates above 1 wrap around. A field of 40 × 40 studs is one quad with coordinates from 0 to 40.</p>
<p>A pixel almost never lands exactly on one texel.</p><ul><li><b>Near</b>: one texel covers many pixels. <code>GL_NEAREST</code> gives hard blocks, and <code>GL_LINEAR</code> blends the four nearest.</li><li><b>Far</b>: one pixel covers many texels, and picking just one makes the field sparkle as the camera moves. <b>Mipmaps</b> fix this. They are copies at half size, quarter size and so on, and the card picks the one where a texel is about as big as a pixel.</li></ul>
<p><code>GL_MODULATE</code> multiplies the texel by the current colour. So a <em>grey</em> stud picture becomes a green, yellow or stone stud with only <code>glColor3f</code>.</p>`,
maths: r`<p>A point $(s, t)$ in a $w \times h$ image is at $x = s \cdot w - 0.5$, $y = t \cdot h - 0.5$. Split each into a whole part and a fraction $(a, b)$, then blend the four texels around it:</p>$$C = (1-a)(1-b) C_{00} + a(1-b) C_{10} + (1-a)b \, C_{01} + ab \, C_{11}$$
<p>Mip level: if one pixel covers $\rho$ texels along its longer side, then</p>$$level = \log_2 \rho$$
<p><code>GL_LINEAR_MIPMAP_LINEAR</code> blends the two nearest levels as well. That is called trilinear filtering. All the smaller copies together add only a third to the memory:</p>$$1 + \frac{1}{4} + \frac{1}{16} + \dots = \frac{4}{3}$$
<div class="worked"><p><b>Worked example.</b> A 64 × 64 stud picture, and far away one pixel covers 8 texels.</p><p>level = log₂ 8 = 3, so the 8 × 8 copy is used: 64 → 32 → 16 → 8.</p><p>Tinting: texel 0.8 · colour (0.25, 0.70, 0.28) = (0.20, 0.56, 0.22).</p></div>`,
code: r`<c>
glGenTextures(1, &studTex);
glBindTexture(GL_TEXTURE_2D, studTex);
glPixelStorei(GL_UNPACK_ALIGNMENT, 1);            // rows are tightly packed
glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);
glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_REPEAT);
glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
gluBuild2DMipmaps(GL_TEXTURE_2D, GL_RGB, 64, 64, GL_RGB, GL_UNSIGNED_BYTE, img);

// draw
glEnable(GL_TEXTURE_2D);
glTexEnvi(GL_TEXTURE_ENV, GL_TEXTURE_ENV_MODE, GL_MODULATE);
glColor3f(0.25f, 0.70f, 0.28f);                   // tint
glTexCoord2f(40.0f, 0.0f);  glVertex3f(x1, 0.0f, z0);
</c>
<p>The sample draws the stud picture in code, so you do not need an image file for it. In your own program you can load pictures with <code>stb_image</code>, as the heightMap project does.</p>`,
tryit: r`<ol><li>Untick <b>Mipmaps</b> and look at the far part of the field. It sparkles as it moves.</li><li>Set tiles to 4 and switch <b>GL_NEAREST</b> on and off.</li><li>Untick <b>GL_MODULATE</b>. The tint is gone and all fields are grey.</li></ol>`,
bugs: [['The object is white', 'The min filter wants mipmaps and you did not upload any. Use <code>gluBuild2DMipmaps</code>, or set the filter to <code>GL_LINEAR</code>.'], ['The picture is sheared into diagonal lines', 'Row alignment. An RGB image whose width is not a multiple of 4 needs <code>GL_UNPACK_ALIGNMENT</code> 1.'], ['The picture is upside down', 'Image files start at the top, OpenGL at the bottom. Flip the rows or use 1 − t.'], ['Red and blue are swapped', 'A BMP file stores BGR. Pass <code>GL_BGR_EXT</code> as the format.'], ['Untextured objects turn dark', '<code>GL_TEXTURE_2D</code> is still enabled. Disable it when you are done.']],
demo: r`<p>One stud texture, one knit texture for the sweater, one small patch texture and a face are enough for the whole demo. Add texture coordinates to <code>box()</code> so that one stud always covers one unit: use the width and depth of the face as the coordinates.</p>`,
quiz: [['What do mipmaps fix?', ['Blocky pixels up close', 'Sparkling far away', 'Upside-down images'], 1, 'Far away, one pixel covers many texels. A smaller copy already holds their average.'], ['A wall has s from 0 to 5 with GL_REPEAT. How many copies do you see across?', ['1', '5', '25'], 1, 'One copy per whole number.'], ['Why draw the stud texture in grey?', ['It saves memory only', 'GL_MODULATE can then tint it with any brick colour', 'OpenGL needs grey textures'], 1, 'Grey times colour keeps the colour and adds the shape.']],
practice: [['The texture has 256 texels across and the wall is 64 pixels wide on screen. Which mip level is used?', 'One pixel covers 4 texels, and log₂ 4 = 2. That is the 64-texel copy.'], ['A bilinear lookup lands at a = 0.5, b = 0 between values 1.0 and 0.4. What is the result?', '0.5 · 1.0 + 0.5 · 0.4 = 0.7.']],
sample: 'texture' });

add('world', { id: 'sky', title: 'Sky dome, sunset and clouds', short: 'Sky', known: false,
algos: 'Hemisphere tessellation, colour gradient, depth mask, scrolling clouds', use: 'Outdoor scenes, time of day',
lede: 'glClearColor gives you one flat colour. A dome with a colour at each corner gives you a whole evening.',
shots: [[31, 'Teal above, salmon at the horizon.', 'Sunset sky over brick cliffs'], [191, 'Purple evening over the fields.', 'Purple sky over paddy fields'], [51, 'A flat grey monsoon sky.', 'Ship under a grey sky']],
idea: r`<p>Put the camera in the middle of half a ball. Colour each ring of the ball by its height above the horizon, and let smooth shading blend between rings. That is a <b>sky dome</b>, and it costs about 300 quads.</p>
<p>Two tricks make it seem endlessly far away:</p>
<ul><li>Draw it <b>before any camera translation</b>, with rotation only. You can turn and look around, but never get closer to it.</li><li>Switch off depth <b>writing</b> with <code>glDepthMask(GL_FALSE)</code>. The dome may have a radius of only 50, but everything drawn later lands on top of it, even mountains 200 units away.</li></ul>
<p>Colours at the horizon should be lighter and less saturated than overhead. At sunset the warm colours stay low, inside the first 30% of the height. To change the time of day, lerp between two gradients.</p>
<p>Clouds are brick shapes that drift and wrap around with <code>fmodf</code>. Lighter on top and darker below is enough to look lit.</p>`,
maths: r`<p>A point on the dome at height angle $\phi$ (0 at the horizon, 90° overhead) and compass angle $\theta$:</p>$$x = R\cos\phi\cos\theta, \quad y = R\sin\phi, \quad z = R\cos\phi\sin\theta$$
<p>Use $e = \phi / 90^{\circ}$ as the position in the gradient. With a middle colour at $e = 0.3$:</p>$$C(e) = \begin{cases} mix(low, mid, e / 0.3) & e < 0.3 \\ mix(mid, top, (e - 0.3) / 0.7) & e \ge 0.3 \end{cases}$$
<p>Time of day is one more mix: $C = mix(C_{day}, C_{evening}, t)$. A drifting cloud that wraps over a width $W$:</p>$$x = x_0 + ((offset + v \cdot time) \bmod W)$$
<div class="worked"><p><b>Worked example.</b> Evening colour at $\phi = 13.5^{\circ}$.</p><p>e = 13.5 / 90 = 0.15, which is below 0.3, so t = 0.15 / 0.3 = 0.5.</p><p>Halfway from (0.95, 0.55, 0.42) to (0.35, 0.62, 0.62) is (0.65, 0.585, 0.52), a dusty pink.</p></div>`,
code: r`<c>
glLoadIdentity();
glRotatef(pitch, 1.0f, 0.0f, 0.0f);      // the camera's turn, without its position
glRotatef(yaw,   0.0f, 1.0f, 0.0f);

glDisable(GL_LIGHTING);
glDisable(GL_FOG);
glDepthMask(GL_FALSE);
skyDome(evening);
glDepthMask(GL_TRUE);
</c>
<p>If you use <code>gluLookAt</code>, you can also draw the dome after it, moved to the eye position with <code>glTranslatef(eyeX, eyeY, eyeZ)</code>. The result is the same.</p>`,
tryit: r`<ol><li>Turn off <b>Play</b> and drag <b>Evening</b>.</li><li>Change <code>eveLow</code> and <code>eveMid</code> to the purple and pink of 3:11.</li><li>Comment out <code>glDepthMask(GL_FALSE)</code> and make the dome radius 20 instead of 50. The sky now covers the hills.</li></ol>`,
bugs: [['Hills vanish behind the sky', 'The dome wrote depth. Use <code>glDepthMask(GL_FALSE)</code> and turn it back on afterwards.'], ['The sky gets closer as you fly', 'It was drawn with the camera translation included.'], ['Clearing the depth buffer stops working', '<code>glDepthMask</code> was left at <code>GL_FALSE</code>. It also blocks <code>glClear</code>.'], ['A hard line at the horizon', 'The fog colour and the horizon colour are different. Use the same value for both.']],
demo: r`<p>Make one row of three colours (low, middle, top) for each scene: Erid dusk, grey monsoon, clear green day, purple evening. Space has no dome, only black and about 300 points. Use the low colour as the fog colour too.</p>`,
quiz: [['Why is the sky drawn with depth writes off?', ['To make it brighter', 'So that nothing drawn later can be behind it', 'Because it has no normals'], 1, 'It leaves the depth buffer at 1, so every later pixel passes.'], ['What part of the camera should the dome ignore?', ['Rotation', 'Translation', 'Field of view'], 1, 'Then it seems infinitely far away.'], ['Which value equals the horizon?', ['φ = 0', 'φ = 90°', 'θ = 0'], 0, 'φ is the height above the horizon.']],
practice: [['Where do you add a sun disc?', 'After the dome, still with depth writes off: rotate to the sun direction, move out by 45, and draw an additive glow circle.'], ['How many vertices does a dome of 12 rings and 24 sectors send as quad strips?', '12 strips × 25 pairs × 2 = 600.']],
sample: 'sky' });

/* ================= ATMOSPHERE ================= */
add('air', { id: 'blending', title: 'Glass and glow with blending', short: 'Glass and glow', known: false,
algos: 'Alpha blending, additive blending, back-to-front order, alpha test', use: 'Glass, fire, glow, rain, fades',
lede: "Glass lets light through. Fire and engines add light. Both are one line: glBlendFunc.",
shots: [[166, 'The suit: thin tint plus bright highlights.', 'Thembu inside a glass dome'], [27, 'The engines: glow that only adds.', 'The ship with yellow glowing engines'], [212, 'Glowing landing discs.', 'Blue glowing discs on stone steps']],
idea: r`<p>Without blending, a new pixel replaces the old one. With blending, the two are multiplied by factors you choose and added. The new one is the <b>source</b>, and what is already on screen is the <b>destination</b>.</p>
<ul><li><b>Glass</b>: <code>GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA</code>. With alpha 0.3 you get 30% glass and 70% of what is behind it.</li><li><b>Glow</b>: <code>GL_SRC_ALPHA, GL_ONE</code>. Nothing behind is removed. Light only piles up. Use it for engines, headlights and sparks.</li></ul>
<p><b>Order matters for glass.</b> It needs something to mix with, so draw all solid things first. Then draw the see-through things from far to near. Keep the depth <em>test</em> on, so glass behind a rock stays hidden, but turn depth <em>writing</em> off, so one piece of glass does not block the next.</p>
<p>A glass ball has a far side and a near side. Draw it twice: first with front faces culled, then with back faces culled.</p>
<p>The <b>alpha test</b> is different. <code>glAlphaFunc(GL_GREATER, 0.5f)</code> throws whole pixels away. It needs no sorting, which suits leaves and fences with hard edges.</p>`,
maths: r`$$C = C_{src} \cdot F_{src} + C_{dst} \cdot F_{dst}$$
<p>Glass, with $\alpha$ from the source:</p>$$C = \alpha C_{src} + (1 - \alpha) C_{dst}$$
<p>Glow:</p>$$C = \min(1, \; \alpha C_{src} + C_{dst})$$
<p>Two panes of glass A then B give:</p>$$C = \alpha_B C_B + (1 - \alpha_B)\left(\alpha_A C_A + (1 - \alpha_A) C_{dst}\right)$$
<p>Swap A and B and the result changes, so glass must be sorted. A sum does not depend on order, so glow need not be.</p>
<div class="worked"><p><b>Worked example.</b> Glass (0.55, 0.85, 0.95) with α = 0.3 over a brown shell (0.55, 0.32, 0.18).</p><p>Red: 0.55 · 0.3 + 0.55 · 0.7 = 0.55</p><p>Green: 0.85 · 0.3 + 0.32 · 0.7 = 0.479</p><p>Blue: 0.95 · 0.3 + 0.18 · 0.7 = 0.411</p></div>`,
code: r`<c>
drawSolidThings();

glEnable(GL_BLEND);
glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
glDepthMask(GL_FALSE);                 // test against solids, leave no mark
glEnable(GL_CULL_FACE);

glColor4f(0.55f, 0.85f, 0.95f, 0.28f);
glCullFace(GL_FRONT);  gluSphere(quad, 1.9, 32, 20);   // far side
glCullFace(GL_BACK);   gluSphere(quad, 1.9, 32, 20);   // near side

glBlendFunc(GL_SRC_ALPHA, GL_ONE);     // now light
engineGlow();

glDisable(GL_CULL_FACE);
glDepthMask(GL_TRUE);
glDisable(GL_BLEND);
</c>
<p>With lighting on, the alpha of the result comes from the material's <b>diffuse</b> alpha. <code>GL_COLOR_MATERIAL</code> fills it from <code>glColor4f</code>.</p>`,
tryit: r`<ol><li>Untick <b>Draw glass after solid things</b>. The glass has only the ground to mix with, and Thembu is then painted over it.</li><li>Keep it unticked and tick <b>Glass writes depth</b>. Thembu's body vanishes, because the dome in front already claimed the depth.</li><li>Change the glow to <code>GL_ONE_MINUS_SRC_ALPHA</code>. It now looks like a yellow sticker and not like light.</li></ol>`,
bugs: [['Objects inside the glass disappear', 'The glass was drawn first and wrote depth.'], ['Glass looks solid', 'Blending is off, or you used <code>glColor3f</code>, which sets alpha to 1.'], ['Glow is invisible on a bright sky', 'Adding to white stays white. Make the sky darker, or use normal blending there.'], ['Everything after the glass looks wrong', 'Blend, cull and depth mask were not put back.']],
demo: r`<p>Draw order for each frame: sky, solid world, characters, shadows, glass suit, particles, glow, 2D overlay. Write it as a comment at the top of <code>render()</code> and keep to it in every scene.</p>`,
quiz: [['Which blend function is right for an engine glow?', ['GL_SRC_ALPHA, GL_ONE', 'GL_ONE, GL_ZERO', 'GL_ZERO, GL_SRC_COLOR'], 0, 'It adds the source to what is there.'], ['Why turn off depth writes for glass?', ['To make it faster', 'So glass does not hide see-through things drawn after it', 'So it ignores the depth test'], 1, 'The test stays on. Only the writing stops.'], ['White at alpha 0.25 over black gives', ['0.25 grey', '0.75 grey', 'White'], 0, '1 · 0.25 + 0 · 0.75 = 0.25.']],
practice: [['Which factors multiply the screen by a colour, for example to darken it for a shadow?', '<code>glBlendFunc(GL_ZERO, GL_SRC_COLOR)</code>: C = 0 · src + dst · src. The shadow lesson uses it.'], ['Three glass panes stand at distance 5, 12 and 8. In what order do you draw them?', '12, 8, 5: far to near.']],
sample: 'bubble' });

add('air', { id: 'fog', title: 'Fog and monsoon haze', short: 'Fog', known: true,
algos: 'Linear, exponential and squared exponential fog', use: 'Large outdoor scenes, rain, mood',
lede: 'Far hills are paler than near ones. Three lines of fog give your brick world its size.',
shots: [[94, 'Pale ridges behind, strong green in front.', 'Green mountains with pale cloud'], [109, 'Rain: thicker, darker fog.', 'A dark rainy plateau'], [141, 'The far tree line fades into the sky.', 'Fields with pale hills behind']],
idea: r`<p>Air is not perfectly clear. The further light travels, the more of it is replaced by the colour of the air. Fog in FFP is exactly that: a mix between the pixel's colour and one fog colour, based on distance.</p>
<p>Your group already uses fog in the heightMap project, with sliders. This lesson is about choosing the mode.</p>
<ul><li><b>GL_LINEAR</b>: nothing until <em>start</em>, everything by <em>end</em>. Easy to control, good when you must hide the edge of the world at a known distance.</li><li><b>GL_EXP</b>: the same share is lost in each metre. Thick air, starting right at the camera. Good for rain and smoke.</li><li><b>GL_EXP2</b>: clear nearby, then it closes in. Usually the best-looking choice for landscapes.</li></ul>
<p>The one rule: <b>fog colour = sky colour at the horizon</b>. Otherwise far hills turn into flat cut-outs.</p>`,
maths: r`<p>$f$ is the share of the object's own colour that survives at distance $z$:</p>$$f_{linear} = \frac{end - z}{end - start}, \quad f_{exp} = e^{-d \cdot z}, \quad f_{exp2} = e^{-(d \cdot z)^2}$$
$$C = f \cdot C_{object} + (1 - f) \cdot C_{fog}$$
<p>$f$ is clamped to the range 0 to 1. To choose a density, decide where you want half visibility, then solve for $d$:</p>$$e^{-dz} = 0.5 \Rightarrow d = \frac{0.693}{z}, \quad e^{-(dz)^2} = 0.5 \Rightarrow d = \frac{0.833}{z}$$
<div class="worked"><p><b>Worked example.</b> Mountains at distance 60 should be half gone, with <code>GL_EXP2</code>.</p><p>d = 0.833 / 60 = 0.0139.</p><p>At Grace, distance 10: f = e^(−0.139²) = 0.98. Grace stays clear.</p><p>With <code>GL_EXP</code> and d = 0.693 / 60 = 0.0116, Grace would have f = 0.89 and already look washed out.</p></div>`,
code: r`<c>
GLfloat fogColor[] = { 0.62f, 0.74f, 0.78f, 1.0f };
glEnable(GL_FOG);
glFogi(GL_FOG_MODE, GL_EXP2);
glFogf(GL_FOG_DENSITY, 0.014f);
glFogfv(GL_FOG_COLOR, fogColor);
glClearColor(fogColor[0], fogColor[1], fogColor[2], 1.0f);   // must match
</c>
<p><code>glFogi</code> is the natural call for the mode, because the modes are integer constants. <code>glFogf</code> also works, as in the heightMap project.</p>
<p>When you change fog during a scene, lerp the density and the colour together with the sky and the light.</p>`,
tryit: r`<ol><li>Switch between the three modes with density 0.035. In <code>GL_EXP2</code> the near trees stay clear.</li><li>Change only the clear colour in the code. The hills become flat cut-outs.</li><li>Use <code>GL_LINEAR</code> with start 20 and end 50, and watch trees appear out of nothing. This is how games hide a short view distance.</li></ol>`,
bugs: [['The sky dome is one flat colour', 'The dome is far away, so it is all fog. Disable fog while you draw it.'], ['Subtitles or the vignette look foggy', 'Fog is still on in your 2D pass.'], ['Glowing engines turn grey in fog', 'An additive object should fade to black, not to the fog colour. Draw glows with fog colour black, or with fog off.'], ['Density does nothing', 'It is ignored in <code>GL_LINEAR</code> mode, just as start and end are ignored in the other two.']],
demo: r`<p>Use a fog row per scene: clear day 0.008, landing 0.012, rain 0.028, evening 0.012 with a purple colour. Ease into the rain value over two seconds at 1:41, when the first drops fall. Space has no fog at all.</p>`,
quiz: [['Which colour should the fog have?', ['Always white', 'The horizon colour of the sky', 'The light colour'], 1, 'Then objects melt into the sky without an edge.'], ['With f = 0.25, how much of the fog colour do you see?', ['25%', '75%', '100%'], 1, 'f is the object share. The fog share is 1 − f.'], ['Which mode keeps Grace clear and hides the hills best?', ['GL_EXP', 'GL_EXP2', 'GL_LINEAR with start 0'], 1, 'The square keeps f near 1 at short distance.']],
practice: [['GL_LINEAR with start 10, end 60. What is f at distance 35?', '(60 − 35) / (60 − 10) = 0.5.'], ['Object (0.1, 0.4, 0.3), fog (0.6, 0.7, 0.8), f = 0.5. What colour do you see?', '(0.35, 0.55, 0.55).']],
sample: 'fog' });

add('air', { id: 'particles', title: 'Rain, splashes and landing dust', short: 'Rain and dust', known: false,
algos: 'Particle system, object pool, Euler integration, billboards, depth sorting', use: 'Rain, dust, sparks, smoke',
lede: 'A rain storm is an array of small structs and one loop. The skill is in recycling them and in making each one look like more than it is.',
shots: [[109, 'Rain as short lines along the direction of fall.', 'Rain on the plateau at dusk'], [53, 'Dust: soft puffs that grow and fade.', 'A dust cloud around the landing ship'], [57, 'For a moment the dust hides everything.', 'The screen filled with pale dust']],
idea: r`<p>A <b>particle</b> has a position, a velocity, an age and a life. Each frame you move all of them, draw all of them, and reuse the dead ones.</p>
<p><b>Use a fixed pool.</b> One array, made once. When a raindrop hits the ground, do not delete it. Put it back at the top with new random numbers. There is no <code>malloc</code> during the demo, so there are no hiccups and no leaks.</p>
<p><b>Rain</b> falls too fast for the eye to see drops. You see streaks. Draw each drop as a line along its velocity, transparent at the tail and bright at the head. Where a drop lands, start a small ring that grows and fades.</p>
<p><b>Dust</b> is slow and soft. Each puff is a quad with a soft round texture that always faces the camera, a <b>billboard</b>. It starts small, slows down through air drag, grows, and fades. Sort puffs from far to near, because normal blending depends on order.</p>`,
maths: r`<p>Motion is step by step. First velocity, then position. This order is called <em>semi-implicit Euler</em> and is more stable than the other way round:</p>$$\vec{v}_{n+1} = \vec{v}_n + \vec{a} \cdot \Delta t, \quad \vec{p}_{n+1} = \vec{p}_n + \vec{v}_{n+1} \cdot \Delta t$$
<p>Air drag slows things in proportion to their speed: $\vec{a} = \vec{g} - k\vec{v}$. The speed stops growing when $\vec{a} = 0$, at $v = g / k$.</p>
<p>How many particles do you need? Spawn rate times average life:</p>$$N = rate \cdot life$$
<p>A billboard needs the camera's right and up directions in world space. They are the first two <b>rows</b> of the modelview matrix. With column storage:</p>$$\vec{right} = (m_0, m_4, m_8), \quad \vec{up} = (m_1, m_5, m_9)$$
$$corner = \vec{p} \pm size \cdot \vec{right} \pm size \cdot \vec{up}$$
<div class="worked"><p><b>Worked example.</b> Rain falls from height 14 at 16 units per second.</p><p>Life = 14 / 16 = 0.875 s. With a pool of 1400 drops, about 1600 drops land every second.</p><p>Each splash lives 0.35 s, so 1600 · 0.35 = 560 would be needed to show every one. The sample keeps 300 and overwrites the oldest. Nobody notices.</p></div>`,
code: r`<c>
#define DROPS 1400
Drop drops[DROPS];                       // one array for the whole demo

for (int i = 0; i < DROPS; i++)          // update()
{
    drops[i].y -= drops[i].speed * dt;
    drops[i].x += wind * dt;
    if (drops[i].y < 0.0f)
    {
        addSplash(drops[i].x, drops[i].z);
        spawn(&drops[i]);                // back to the top
    }
}

glBegin(GL_LINES);                       // render(): one glBegin for all drops
for (int i = 0; i < DROPS; i++)
{
    glColor4f(0.8f, 0.9f, 1.0f, 0.05f);  glVertex3f(tail...);
    glColor4f(0.8f, 0.9f, 1.0f, 0.65f);  glVertex3f(head...);
}
glEnd();
</c>
<p>Multiply by the frame time <code>dt</code>, and limit it to 0.05 s. After a pause, one giant step would throw everything through the floor.</p>
<p>The program list in the IDE also has <b>Landing dust</b>, with billboards and sorting.</p>`,
tryit: r`<ol><li>Move <b>Wind</b>. The streaks lean, because the tail is computed from the velocity.</li><li>Change 0.035 in the two tail lines to 0.1. Longer streaks feel like heavier rain and cost nothing.</li><li>Open <a href="#/ide/dust">Landing dust</a> in the IDE and set the drag to 0. The dust flies off like an explosion.</li></ol>`,
bugs: [['Rain pulses in waves', 'All drops started at the same height. Give them random heights at the start.'], ['Speed differs between computers', 'You moved by a fixed amount per frame. Multiply by dt.'], ['Puffs have square edges', 'Depth writing is on, or the texture does not reach alpha 0 at its border.'], ['Very slow', 'A <code>glBegin</code> and <code>glEnd</code> pair per particle. Put all of them in one pair.']],
demo: r`<p>One particle module can serve four effects with different numbers: rain, landing dust, engine sparks and waterfall mist. For the landing, let the dust reach the camera and cover the screen at 0:57. That is also a good moment to swap the set behind it.</p>`,
quiz: [['What happens to a drop that hits the ground?', ['It is freed', 'It is placed back at the top', 'It is hidden until the end'], 1, 'The pool never changes size.'], ['500 sparks per second, each living 0.4 s. How many are alive?', ['200', '1250', '500'], 0, '500 · 0.4 = 200.'], ['Where do you find the camera right vector?', ['Last column of modelview', 'First row of modelview', 'In the projection matrix'], 1, 'm[0], m[4], m[8].']],
practice: [['v = (0, −10, 0), gravity −9.8, dt = 0.1. Give v and the change of y after one semi-implicit step.', 'v = −10.98 and y changes by −1.098.'], ['How do you stop rain from falling through the roof of the house?', 'Keep a small height table per (x, z), the same idea as the terrain, and compare y with it instead of 0.']],
sample: 'rain', more: ['dust'] });

add('air', { id: 'water', title: 'Sea and waterfall', short: 'Water', known: false,
algos: 'Sum of sines, analytic normals, texture matrix scrolling', use: 'Seas, lakes, rivers, waterfalls',
lede: 'Two very different tricks. The sea moves its vertices. The waterfall moves nothing but its picture.',
shots: [[78, 'The sea, with white plates on the wave tops.', 'Blue sea with small white blocks'], [224, 'The waterfall, a narrow blue ribbon.', 'A blue waterfall on a dark cliff'], [6, 'A still lake: a lit plane is enough.', 'A quiet lake behind Grace and Thembu']],
idea: r`<p>One sine wave looks like corrugated iron. Add four of them with different directions, lengths and speeds, and the pattern never seems to repeat.</p>
<p>To light the water you need a normal at every point. You could compute it from neighbouring heights, but the derivative of a sine is a cosine, so you get the exact slope with one more line of code.</p>
<p>For the brick look, take the height at the middle of each tile and round it to a third of a brick. Tiles above a certain height turn white and become foam.</p>
<p>The <b>waterfall</b> is two flat sheets with a streaky texture. The texture slides down by changing the <b>texture matrix</b>, a third matrix stack next to modelview and projection. A second sheet at another speed hides the repetition. Mist puffs at the bottom hide the hard edge.</p>`,
maths: r`<p>Each wave $i$ has direction $(d_x, d_z)$, wavelength $\lambda$, height $A$ and angular speed $\omega$. With $k = 2\pi / \lambda$:</p>$$h(x, z, t) = \sum_i A_i \sin(k_i(d_{xi} x + d_{zi} z) - \omega_i t)$$
<p>The slopes are the partial derivatives:</p>$$\frac{\partial h}{\partial x} = \sum_i A_i k_i d_{xi} \cos(\dots), \quad \frac{\partial h}{\partial z} = \sum_i A_i k_i d_{zi} \cos(\dots)$$
<p>Two directions that lie in the surface are $(1, h_x, 0)$ and $(0, h_z, 1)$. Their cross product, pointing up, is the normal:</p>$$N = \frac{(-h_x, \; 1, \; -h_z)}{\sqrt{h_x^2 + 1 + h_z^2}}$$
<p>For the waterfall, each vertex keeps its $(s, t)$, and the texture matrix adds an offset: $t' = t + speed \cdot time$. With <code>GL_REPEAT</code> only the fraction counts, so it never runs out.</p>
<div class="worked"><p><b>Worked example.</b> One wave with $A = 0.5$ and $\lambda = 14$.</p><p>k = 6.283 / 14 = 0.449. The steepest slope is A · k = 0.224.</p><p>There the normal is (−0.224, 1, 0) / 1.025 = (−0.22, 0.98, 0), tilted by 12.6°.</p></div>`,
code: r`<c>
// height and slopes in one pass
float ph = k * (dirX * x + dirZ * z) - t * speed;
h  += A * sinf(ph);
dx += A * k * dirX * cosf(ph);
dz += A * k * dirZ * cosf(ph);
...
glNormal3f(-dx / len, 1.0f / len, -dz / len);

// waterfall: slide the picture
glMatrixMode(GL_TEXTURE);
glPushMatrix();
glTranslatef(0.0f, getTime() * speed, 0.0f);
drawSheet();
glMatrixMode(GL_TEXTURE);
glPopMatrix();
glMatrixMode(GL_MODELVIEW);               // always go back
</c>
<p>Moving t <em>up</em> makes the picture move <em>down</em>, because each vertex now reads a higher part of the image.</p>`,
tryit: r`<ol><li>Untick <b>Brick water</b>. With smooth normals, the sun makes a moving path of light.</li><li>Set <b>Small waves</b> to 0. Only two long waves are left, and it looks like oil.</li><li>Open <a href="#/ide/waterfall">Waterfall by scrolling UVs</a>, untick the second layer and look for the repeating pattern.</li></ol>`,
bugs: [['The light on the water does not move', 'You forgot the normals, or lighting is off.'], ['All textures in the scene slide', 'The texture matrix was not popped, or the matrix mode stayed on <code>GL_TEXTURE</code>.'], ['The waterfall jumps once per cycle', 'The texture does not tile from top to bottom, or the wrap mode is <code>GL_CLAMP</code>.'], ['Slow', 'You compute four sines for every corner of a huge grid. Use a smaller grid near the camera and a flat plane behind it.']],
demo: r`<p>For the sea at 1:18, animate about 60 × 60 tiles near the camera and let fog hide a flat plane beyond them. The lake on Erid can stay flat, with a faint scroll on a soft texture.</p>`,
quiz: [['Why use several sine waves?', ['One is too slow', 'One looks regular and mechanical', 'OpenGL needs four'], 1, 'Different lengths and directions break up the pattern.'], ['What is the derivative of A sin(kx)?', ['A cos(kx)', 'A k cos(kx)', '−A k sin(kx)'], 1, 'The chain rule brings out k.'], ['What moves in the waterfall?', ['The vertices', 'The texture coordinates, through the texture matrix', 'The camera'], 1, 'The quads stay where they are.']],
practice: [['How long is one cycle of a wave with ω = 1.4?', '2π / 1.4 = 4.49 seconds.'], ['How can a boat sit correctly on the water?', 'Call <code>wave()</code> at the boat position. Use h for its height and the slopes to tilt it: <code>atanf(dx)</code> about z and <code>−atanf(dz)</code> about x, in degrees.']],
sample: 'ocean', more: ['waterfall'] });

add('air', { id: 'shadows', title: 'Shadows and reflections with the stencil buffer', short: 'Shadows and stencil', known: false,
algos: 'Planar projection matrix, stencil counting, mirrored drawing', use: 'Characters on a floor, puddles, mirrors',
lede: 'Without a shadow, a character floats. One matrix flattens the whole character onto the ground, and the stencil buffer keeps it clean.',
shots: [[71, 'Contact with the ground comes from the shadow.', 'Grace and Thembu standing on grass'], [112, 'Wet ground mirrors the sky.', 'Lightning over the wet plateau'], [293, 'Soft dark patches under both.', 'Grace and Thembu in a white frame']],
idea: r`<p>A <b>planar shadow</b> uses no new drawing code. You multiply the modelview matrix by a matrix that slides every vertex along the light until it hits the ground. Then you call the same <code>drawThembu()</code> again, in one dark colour and with lighting off.</p>
<p>There is one problem. Thembu has dozens of bricks, and their flat shadows overlap. With blending, a pixel covered three times is darkened three times, and the shadow becomes blotchy.</p>
<p>The <b>stencil buffer</b> solves it. It is a small whole number per pixel, usually 8 bits, that you can test and change. The rule "draw only where the count is 0, then add 1" lets each pixel darken exactly once.</p>
<p>The same buffer gives you <b>reflections</b>. Mark the puddle shape with 1. Then draw the world mirrored below the water, only where the stencil is 1. Cover it with a thin see-through layer of water colour.</p>
<p>This method only works on flat ground. For hilly ground, use a soft dark disc under each foot instead.</p>`,
maths: r`<p>The ground plane is $\vec{N} \cdot \vec{p} + D = 0$. Slide $\vec{p}$ along the light direction $\vec{L}$ by some $k$ until it lies in the plane:</p>$$\vec{N} \cdot (\vec{p} - k\vec{L}) + D = 0 \Rightarrow k = \frac{\vec{N} \cdot \vec{p} + D}{\vec{N} \cdot \vec{L}}$$
$$\vec{p}\,' = \vec{p} - \frac{\vec{N} \cdot \vec{p} + D}{\vec{N} \cdot \vec{L}} \vec{L}$$
<p>Multiply by $\vec{N} \cdot \vec{L}$ so there is no division. The fourth number $w$ then carries it. As a matrix, with plane $P = (A, B, C, D)$, light $L = (x, y, z, w)$ and $d = P \cdot L$:</p>$$M_{row, col} = d \cdot \delta_{row, col} - L_{row} \cdot P_{col}$$
<p>where $\delta$ is 1 on the diagonal and 0 elsewhere. It works for the sun ($w = 0$) and for a lamp ($w = 1$).</p>
<div class="worked"><p><b>Worked example.</b> Ground y = 0, so P = (0, 1, 0, 0). Sun L = (1, 2, 0, 0). A corner at (0, 4, 0).</p><p>N · p + D = 4 and N · L = 2, so k = 2.</p><p>p′ = (0, 4, 0) − 2 · (1, 2, 0) = (−2, 0, 0). The shadow falls on the side away from the sun.</p></div>
<p>A mirror in the plane $y = c$ is $y' = 2c - y$, which is <code>glTranslatef(0, 2c, 0); glScalef(1, -1, 1);</code></p>`,
code: r`<c>
glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT | GL_STENCIL_BUFFER_BIT);

glDisable(GL_LIGHTING);
glEnable(GL_BLEND);
glBlendFunc(GL_ZERO, GL_SRC_COLOR);          // darken what is there
glEnable(GL_STENCIL_TEST);
glStencilFunc(GL_EQUAL, 0, 0xff);            // only untouched pixels
glStencilOp(GL_KEEP, GL_KEEP, GL_INCR);      // then mark them
glEnable(GL_POLYGON_OFFSET_FILL);
glPolygonOffset(-2.0f, -2.0f);               // no z-fighting with the ground

glPushMatrix();
shadowMatrix(ground, light);
drawThembu(phase, lift);                     // all in one colour
glPopMatrix();
</c>
<p>Your window needs stencil bits: set <code>pfd.cStencilBits = 8</code> in the pixel format descriptor. If the character sets its own colours, route them through one <code>paint()</code> function that you can override during the shadow pass.</p>`,
tryit: r`<ol><li>Untick <b>Stencil stops double darkening</b>. Overlapping bricks show up as darker patches.</li><li>Move the <b>Sun angle</b> to 25°. The shadow gets long, as at dusk on Erid.</li><li>Look at the puddle while Thembu walks. The reflection is the same function, drawn upside down.</li></ol>`,
bugs: [['The stencil test does nothing', 'The window has no stencil buffer. <code>glGetIntegerv(GL_STENCIL_BITS, &amp;n)</code> tells you how many bits you have.'], ['The shadow flickers', 'It lies exactly in the ground plane. Use polygon offset, or raise the plane slightly.'], ['The shadow hangs over the edge of the ground', 'The plane has no end. Mark the ground in the stencil first and test for that value.'], ['The mirror image is inside out', 'glScalef(1, −1, 1) turns clockwise into counter-clockwise. If you cull faces, switch <code>glFrontFace</code> to <code>GL_CW</code> while mirroring.']],
demo: r`<p>Use real planar shadows on the plateau and the stone steps, where the camera is close. Elsewhere a dark soft disc is enough. Add one or two puddles during the rain at 1:41. They are small on screen but people remember them.</p>`,
quiz: [['Why use the stencil buffer for a shadow?', ['To make it darker', 'So each pixel is darkened only once', 'To make it soft'], 1, 'Overlapping bricks would otherwise darken the same pixel again.'], ['Light straight from above: where is the shadow of (3, 5, 1) on y = 0?', ['(3, 0, 1)', '(0, 0, 0)', '(8, 0, 6)'], 0, 'L = (0, 1, 0) removes only the height.'], ['What does GL_INCR do when the pixel passes?', ['Adds 1 to the stencil value', 'Makes the pixel brighter', 'Raises the depth'], 0, 'The next brick that covers this pixel then fails GL_EQUAL 0.']],
practice: [['Sun L = (1, 1, 0), ground y = 0. Where does (0, 2, 5) land?', 'k = 2 / 1 = 2, so p′ = (0, 2, 5) − (2, 2, 0) = (−2, 0, 5).'], ['Which two stencil calls mark a shape with 1?', '<code>glStencilFunc(GL_ALWAYS, 1, 0xff);</code> and <code>glStencilOp(GL_KEEP, GL_KEEP, GL_REPLACE);</code>']],
sample: 'shadow' });
})(window);
