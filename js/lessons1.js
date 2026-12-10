/* lessons1.js - foundations */
(function (G) {
const r = String.raw, add = l => G.DSLessons.push(Object.assign({ part: 'base' }, l));

add({ id: 'pipeline', title: 'How the Fixed Function Pipeline draws a brick', short: 'The pipeline', known: true,
algos: 'Vertex processing, rasterisation, interpolation, per-fragment tests', use: 'Everything you draw',
lede: 'You send corners. The graphics card turns them into pixels through a fixed row of steps. You cannot rewrite the steps, but you can switch them on, off and set their numbers.',
shots: [[6, 'Every brick here goes through the same steps.', 'Brown brick plateau with a lake and Grace and Thembu'], [128, 'So does every feather.', 'Blue brick peacock with an open fan']],
idea: r`<p>"Fixed function" means the maths is built into the driver. In modern OpenGL you write shaders for the vertex and pixel steps. In FFP you choose from what is there: matrices, eight lights, texture combine modes, fog, and tests.</p>
<p>OpenGL is a <b>state machine</b>. <code>glColor3f</code> does not colour anything by itself. It sets the <em>current colour</em>, and each <code>glVertex3f</code> after it takes a copy. The same is true for normals, texture coordinates, the bound texture and every <code>glEnable</code>. State stays until you change it, even into the next frame. Most FFP bugs are state that somebody forgot to put back.</p>
<p>The steps, in order:</p>
<ol><li><b>Vertex</b>: position × modelview × projection. If lighting is on, the colour is computed here, once per corner.</li><li><b>Primitive assembly and clipping</b>: corners become triangles, and parts outside the view are cut away.</li><li><b>Perspective divide and viewport</b>: positions become pixel positions.</li><li><b>Rasterisation</b>: which pixels are inside? Each one is called a <em>fragment</em> and gets a blended colour, depth and texture coordinate.</li><li><b>Texture and fog</b>: the fragment colour is changed by the texel, then mixed towards the fog colour.</li><li><b>Tests</b>: alpha, stencil, depth. A fragment that fails is gone.</li><li><b>Blending</b>: the survivor is written over, or mixed with, what is already there.</li></ol>`,
maths: r`<p>A corner starts in the model's own space and passes through these spaces:</p>
$$\mathbf{v}_{clip} = P \cdot MV \cdot \mathbf{v}_{model}$$
<p>$MV$ is the modelview matrix and $P$ the projection. Read it from right to left. The result has four numbers, and dividing by the last one gives <em>normalised device coordinates</em>, from −1 to 1:</p>
$$x_{ndc} = \frac{x_c}{w_c}, \quad y_{ndc} = \frac{y_c}{w_c}, \quad z_{ndc} = \frac{z_c}{w_c}$$
<p><code>glViewport(x, y, width, height)</code> stretches that to pixels:</p>
$$x_{win} = x + \frac{(x_{ndc} + 1) \cdot width}{2}, \quad y_{win} = y + \frac{(y_{ndc} + 1) \cdot height}{2}$$
<p>Inside a triangle, every value is a weighted mix of the three corners. The weights $w_0, w_1, w_2$ are <em>barycentric coordinates</em>. Each is the area of the small triangle opposite that corner, divided by the whole area:</p>
$$C = w_0 C_0 + w_1 C_1 + w_2 C_2, \quad w_0 + w_1 + w_2 = 1$$
<div class="worked"><p><b>Worked example.</b> A corner lands at clip position (2, 1, 3, 4) in an 800 × 600 window.</p><p>Divide by 4: $x_{ndc} = 0.5$ and $y_{ndc} = 0.25$.</p><p>$x_{win} = (0.5 + 1) \cdot 400 = 600$ and $y_{win} = (0.25 + 1) \cdot 300 = 375$. OpenGL counts $y$ from the bottom.</p></div>`,
code: r`<p>Your Win32 window calls four functions. <code>initialize</code> runs once, <code>resize</code> when the size changes, and <code>render</code> and <code>update</code> every frame.</p>
<c>
glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);   // wipe last frame
glMatrixMode(GL_MODELVIEW);
glLoadIdentity();                                      // start from a clean matrix
glTranslatef(0.0f, 0.0f, -5.0f);

glBegin(GL_QUADS);
glColor3f(0.85f, 0.33f, 0.12f);                        // sticks to the next four corners
glVertex3f(-1.0f, -0.6f, 1.0f);
glVertex3f( 1.0f, -0.6f, 1.0f);
glVertex3f( 1.0f,  0.6f, 1.0f);
glVertex3f(-1.0f,  0.6f, 1.0f);
glEnd();
// the window code then calls SwapBuffers(ghdc)
</c>
<p>You draw into the <b>back buffer</b> while the <b>front buffer</b> is on screen. <code>SwapBuffers</code> exchanges them, so nobody sees a half-drawn frame.</p>`,
tryit: r`<ol><li>Give the four front corners four different colours by adding <code>glColor3f</code> before each vertex. Watch the rasteriser blend them.</li><li>Change <code>glShadeModel(GL_SMOOTH)</code> to <code>GL_FLAT</code>. Each quad now takes one corner's colour.</li><li>Remove <code>GL_DEPTH_BUFFER_BIT</code> from <code>glClear</code>. After the first frame almost nothing passes the depth test.</li></ol>`,
bugs: [['The screen is one plain colour', 'The object is behind the camera or inside the near plane. After <code>glLoadIdentity</code> the camera sits at the origin looking along −z, so move the object to a negative z.'], ['Everything is tinted by the last object', 'The current colour is still set. Call <code>glColor3f(1, 1, 1)</code> before textured objects.'], ['Nothing draws and there is no error', 'A call that is not allowed was made between <code>glBegin</code> and <code>glEnd</code>, or a <code>glEnd</code> is missing. Check <code>glGetError()</code>.']],
demo: r`<p>Make all your models from one <code>box()</code> function. Then there is one place to add normals, texture coordinates or a display list later, and the whole demo improves at once.</p>`,
quiz: [['You call <code>glColor3f(1, 0, 0)</code> and then draw ten bricks. What colour are they?', ['Only the first is red', 'All ten are red', 'None are red until glEnd'], 1, 'The current colour is state. It stays red until you change it.'], ['Where is lighting computed in FFP?', ['At each pixel', 'At each vertex', 'In SwapBuffers'], 1, 'Per vertex. The colours are then blended across the triangle. This is why a large quad cannot show a small highlight.'], ['What does dividing by $w$ do?', ['Makes far things smaller', 'Clears the depth buffer', 'Turns on smooth shading'], 0, 'With a perspective projection, $w$ is the distance in front of the eye, so dividing by it shrinks far things.']],
practice: [['A vertex has NDC (−1, 1). Which corner of the window is it in?', 'Top left. $x = -1$ is the left edge, and $y = 1$ is the top because OpenGL counts from the bottom.'], ['Why does FFP lighting look wrong on one huge ground quad?', 'It is computed only at the four corners. Split the ground into many small tiles, as your studded ground already does.']],
sample: 'first' });

add({ id: 'vectors', title: 'Vectors: the dot and cross product', short: 'Vectors', known: false,
algos: 'Normalising, dot product, cross product, surface normals', use: 'Lighting, headings, shadows, grey conversion',
lede: 'Two small operations do most of the work in 3D. The dot product asks "how much do these point the same way?" The cross product asks "what direction is square to both?"',
shots: [[71, 'The side facing the sun is bright because of a dot product.', 'Grace walking on sunlit green ground'], [40, 'The ship points along its path. That is a normalised vector.', 'The ship flying through space with a line behind it']],
idea: r`<p>A <b>vector</b> is a direction with a length: three numbers. The path from point A to point B is the vector B − A.</p>
<p><b>Normalising</b> keeps the direction and makes the length 1. Use it whenever you only care about direction: a normal, the way to the sun, the way the ship flies.</p>
<p>The <b>dot product</b> of two unit vectors is one number. It is 1 when they point the same way, 0 when they are at a right angle and −1 when they are opposite. Light uses it directly: a wall facing the sun gets 1, a wall edge-on gets 0.</p>
<p>The <b>cross product</b> takes two edges of a face and gives a third vector standing straight up from it. That is the face <b>normal</b>, which <code>glNormal3f</code> needs.</p>`,
maths: r`<p>Length and unit vector:</p>$$|\vec{v}| = \sqrt{x^2 + y^2 + z^2}, \quad \hat{v} = \frac{\vec{v}}{|\vec{v}|}$$
<p>Dot product. The left side is what you compute, and the right side is what it means:</p>$$\vec{a} \cdot \vec{b} = a_x b_x + a_y b_y + a_z b_z = |\vec{a}||\vec{b}| \cos\theta$$
<p>Cross product:</p>$$\vec{a} \times \vec{b} = \begin{bmatrix} a_y b_z - a_z b_y \\ a_z b_x - a_x b_z \\ a_x b_y - a_y b_x \end{bmatrix}$$
<p>Order matters: $\vec{a} \times \vec{b} = -(\vec{b} \times \vec{a})$. Use the right-hand rule. Curl the fingers from $\vec{a}$ to $\vec{b}$ and the thumb shows the result. With corners listed counter-clockwise as seen from outside, (B − A) × (C − A) points outwards.</p>
<div class="worked"><p><b>Worked example.</b> A roof face has A = (0, 0, 0), B = (2, 0, 0), C = (2, 1, −1).</p><p>Edges: B − A = (2, 0, 0) and C − A = (2, 1, −1).</p><p>Cross: $(0 \cdot (-1) - 0 \cdot 1, \; 0 \cdot 2 - 2 \cdot (-1), \; 2 \cdot 1 - 0 \cdot 2) = (0, 2, 2)$</p><p>Length is $\sqrt{8} = 2.83$, so $\hat{N} = (0, 0.71, 0.71)$.</p><p>With the sun straight above, L = (0, 1, 0), and $\hat{N} \cdot \hat{L} = 0.71$. The roof gets 71% of the light.</p></div>`,
code: r`<p>FFP never asks you for a dot product, but you write one for shadows, for pointing things, and for turning colour into grey. C has no vector type, so make one:</p>
<c>
typedef struct Vec3 { float x, y, z; } Vec3;

float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

Vec3 N = normalize(cross(sub(B, A), sub(C, A)));
glNormal3f(N.x, N.y, N.z);        // before the glVertex calls of this face
</c>
<p>For bricks you can skip the cross product. The six normals are just ±x, ±y and ±z.</p>`,
tryit: r`<ol><li>Set the tilt to 0 and move the sun from 0° to 180°. The face is brightest at 90°, when the two arrows meet.</li><li>Tilt to 35° and find the brightest sun angle. It is 125°, because the normal turned with the face.</li><li>Swap the two arguments of <code>cross</code> in the code. The blue arrow points down and the face goes dark.</li></ol>`,
bugs: [['A face is black when it should be lit', 'The normal points inwards. The corners are listed clockwise, or the arguments of <code>cross</code> are swapped.'], ['Colours become NaN or the object vanishes', 'You normalised a vector of length 0 and divided by zero. Check the length first.'], ['The dot product is bigger than 1', 'One of the vectors is not unit length. The cosine meaning only holds for unit vectors.']],
demo: r`<p>You will use dot for diffuse light (every outdoor scene), for the sonar grey at 1:05 and 1:36, and for the shadow matrix. You will use normalised directions to point the ship along its flight path.</p>`,
quiz: [['Two unit vectors have a dot product of 0. What is the angle between them?', ['0°', '90°', '180°'], 1, '$\\cos 90^{\\circ} = 0$.'], ['What does the cross product of two edges give you?', ['The area in pixels', 'A vector at right angles to the face', 'The centre of the face'], 1, 'After normalising it is the face normal. Its length before that is twice the triangle area.'], ['What is (3, 4, 0) normalised?', ['(0.6, 0.8, 0)', '(1, 1, 0)', '(0.75, 1, 0)'], 0, 'The length is 5, and 3/5 = 0.6, 4/5 = 0.8.']],
practice: [['Thembu is at (0, 0, 0) and faces (0, 0, 1). Grace is at (3, 0, 3). Is Grace in front of Thembu, and at what angle?', 'The direction is (3, 0, 3), normalised (0.71, 0, 0.71). Dot with (0, 0, 1) is 0.71, which is positive, so Grace is in front at $\\arccos(0.71) = 45^{\\circ}$.'], ['Compute (0, 0, 1) × (1, 0, 0).', '(0, 1, 0). So z × x = y.']],
sample: 'vectors' });

add({ id: 'transforms', title: 'Matrices: moving, turning and scaling', short: 'Transformations', known: true,
algos: 'Homogeneous coordinates, 4×4 matrices, order of multiplication', use: 'Placing every object in a scene',
lede: 'One 4 × 4 matrix can hold any mix of move, turn and scale. The thing that trips everyone is the order.',
shots: [[227, 'One stone box, drawn again and again with a new glTranslatef.', 'A long stone stair leading up to a house'], [247, 'The house is a handful of scaled boxes.', 'Grace facing a white house with a red roof']],
idea: r`<p>A 3 × 3 matrix can turn and scale but cannot move a point, because zero times anything is zero and the origin always stays put. So we add a fourth number, <b>w</b>. With w = 1 the last column of the matrix is added to the point, and that is a move. With w = 0 the move has no effect, which is right for directions such as normals and sunlight.</p>
<p>OpenGL keeps a current matrix. Each <code>glTranslatef</code>, <code>glRotatef</code> or <code>glScalef</code> multiplies it <b>on the right</b>. There are two ways to read the code, and both are correct:</p>
<ul><li><b>Top to bottom</b>: you are moving the pen's own axes. "Go 3 forward, then turn."</li><li><b>Bottom to top</b>: you are moving the object in fixed world axes. The call nearest to the vertices acts first.</li></ul>
<p>Pick one reading and stay with it. For jointed characters, top to bottom is easier.</p>`,
maths: r`$$T = \begin{bmatrix} 1 & 0 & 0 & t_x \\ 0 & 1 & 0 & t_y \\ 0 & 0 & 1 & t_z \\ 0 & 0 & 0 & 1 \end{bmatrix} \quad S = \begin{bmatrix} s_x & 0 & 0 & 0 \\ 0 & s_y & 0 & 0 \\ 0 & 0 & s_z & 0 \\ 0 & 0 & 0 & 1 \end{bmatrix}$$
$$R_y(\theta) = \begin{bmatrix} \cos\theta & 0 & \sin\theta & 0 \\ 0 & 1 & 0 & 0 \\ -\sin\theta & 0 & \cos\theta & 0 \\ 0 & 0 & 0 & 1 \end{bmatrix} \quad R_z(\theta) = \begin{bmatrix} \cos\theta & -\sin\theta & 0 & 0 \\ \sin\theta & \cos\theta & 0 & 0 \\ 0 & 0 & 1 & 0 \\ 0 & 0 & 0 & 1 \end{bmatrix}$$
<p>Each row of the matrix times the column vector gives one number of the result. Matrix multiplication is not commutative:</p>$$T \cdot R \cdot \mathbf{v} \ne R \cdot T \cdot \mathbf{v}$$
<div class="worked"><p><b>Worked example.</b> Move by 3 along x and turn 90° about y. Where does the brick's centre (0, 0, 0) end up?</p><p><code>glTranslatef</code> then <code>glRotatef</code> gives $T R \mathbf{v}$. The turn leaves the origin alone, then the move takes it to <b>(3, 0, 0)</b>. The brick spins in place.</p><p><code>glRotatef</code> then <code>glTranslatef</code> gives $R T \mathbf{v}$. The move makes (3, 0, 0), then the turn makes $(3\cos 90^{\circ}, 0, -3\sin 90^{\circ})$ = <b>(0, 0, −3)</b>. The brick orbits.</p></div>
<p><b>Memory layout.</b> OpenGL stores the 16 floats column by column. The translation is in <code>m[12]</code>, <code>m[13]</code>, <code>m[14]</code>, not in <code>m[3]</code>, <code>m[7]</code>, <code>m[11]</code>. A normal C table of rows is the transpose of what OpenGL wants.</p>`,
code: r`<c>
glPushMatrix();
    glTranslatef(x, y, z);               // 1. where it stands
    glRotatef(angle, 0.0f, 1.0f, 0.0f);  // 2. which way it faces
    glScalef(2.0f, 1.0f, 1.0f);          // 3. its shape
    box(1.0f, 1.0f, 1.0f);
glPopMatrix();
</c>
<p>Translate, rotate, scale, draw. This order is right for nearly every object. <code>glRotatef</code> takes <b>degrees</b>, while <code>sinf</code> and <code>cosf</code> take <b>radians</b>. Multiply by π / 180 to go from degrees to radians.</p>
<p>A staircase is a loop with one line of maths:</p>
<c>
for (int i = 0; i < 40; i++)
    boxAt(0.0f, i * 0.3f, -i * 0.6f, 4.0f, 0.3f, 0.6f);
</c>`,
tryit: r`<ol><li>Drag <b>Angle</b>. The brick spins at distance 3. Tick <b>Rotate first</b> and drag again: now it orbits.</li><li>Watch <code>m[12..14]</code>. In spin mode it never changes.</li><li>Add <code>glScalef(1, 2, 1)</code> before the <code>glTranslatef</code> and add a y distance. The move is scaled too.</li></ol>`,
bugs: [['The object swings around a far point', 'Rotation came before translation. Swap them, or move the model so its pivot is at the origin.'], ['Everything drifts more each frame', 'A missing <code>glLoadIdentity</code> or an unbalanced push and pop. The matrix keeps growing from frame to frame.'], ['The object looks sheared', 'A non-uniform <code>glScalef</code> came before a rotation. Scale last, just before drawing.'], ['A hand-made matrix does nothing sensible', 'You filled it row by row. Use <code>m[col * 4 + row]</code>.']],
demo: r`<p>The steps at 3:47, the fence, the trees, the cliff and the terraces are all loops of this kind. Write the sets as small functions (<code>drawTree</code>, <code>drawStair</code>) that draw at the origin, and place them with push, translate, pop.</p>`,
quiz: [['Which call acts on the vertices first?', ['The one written first', 'The one written last, nearest to the drawing', 'It depends on glMatrixMode'], 1, 'Each call multiplies on the right, so the nearest one touches the vertex first.'], ['Where is the x translation stored in an OpenGL matrix?', ['m[3]', 'm[12]', 'm[0]'], 1, 'Column 3, row 0: 3 × 4 + 0 = 12.'], ['Why does a sun direction have w = 0?', ['So translation does not change it', 'To make it brighter', 'To switch off depth testing'], 0, 'A direction has no position, so moving it must do nothing. Multiplying the translation by 0 does that.']],
practice: [['Make a moon orbit a planet at distance 5 while always showing the same face to it.', '<code>glRotatef(a, 0, 1, 0); glTranslatef(5, 0, 0);</code> then draw. The rotation turns the moon by the same angle that it orbits, so the same side faces in.'], ['A lid is 2 wide and hinges on its left edge. Which calls open it by angle a?', 'Move to the hinge, rotate, then move half the width: <code>glTranslatef(hingeX, y, 0); glRotatef(a, 0, 0, 1); glTranslatef(1, 0, 0);</code> then draw the lid centred.']],
sample: 'transforms' });

add({ id: 'hierarchy', title: 'Jointed characters with the matrix stack', short: 'Characters', known: true,
algos: 'Scene graph, push and pop, forward kinematics', use: 'Characters, robots, vehicles, doors',
lede: 'When the upper leg turns, the shin must follow. The matrix stack gives you that for free.',
shots: [[20, 'Five legs, each with a hip and a knee.', 'Thembu standing beside Grace on brown bricks'], [166, 'The same character, walking in the paddy.', 'Thembu in a glass suit crossing a paddy field']],
idea: r`<p>A character is a <b>tree</b>. The body is the parent, the upper leg is a child of the body, and the shin is a child of the upper leg. A child is placed relative to its parent: "the knee is 1.15 units along the leg". It never needs to know where the body is in the world.</p>
<p>Going down the tree, you multiply one more matrix. Coming back up, you need the parent's old matrix. You could undo each step, but it is simpler to save a copy. <code>glPushMatrix</code> copies the top of the stack, and <code>glPopMatrix</code> throws the copy away.</p>
<p>The modelview stack holds at least 32 matrices. The projection stack may hold only 2, so do not nest pushes there.</p>
<p>Setting the joint angles and finding where the foot lands is called <b>forward kinematics</b>. Doing it backwards, from a foot position to the angles, is in the ${'<a href="#/lesson/walking">walking</a>'} lesson.</p>`,
maths: r`<p>The matrix used for the shin is the product of every step from the root:</p>$$M_{shin} = M_{body} \cdot T_{hip} \cdot R_{hip} \cdot T_{knee} \cdot R_{knee}$$
<p>In two dimensions, with hip angle $\theta_1$, knee angle $\theta_2$ and bone lengths $a$ and $b$, the foot is at:</p>$$x = a\cos\theta_1 + b\cos(\theta_1 + \theta_2), \quad y = a\sin\theta_1 + b\sin(\theta_1 + \theta_2)$$
<p>The angles <b>add up</b> along the chain. That sum is what the matrix stack does for you in 3D.</p>
<div class="worked"><p><b>Worked example.</b> Upper leg 1.6, lower leg 1.9, hip angle 30° up, knee −120°.</p><p>$x = 1.6\cos 30^{\circ} + 1.9\cos(-90^{\circ}) = 1.39 + 0 = 1.39$</p><p>$y = 1.6\sin 30^{\circ} + 1.9\sin(-90^{\circ}) = 0.8 - 1.9 = -1.1$</p><p>The foot is 1.39 out and 1.1 below the hip.</p></div>
<p>For five legs spread evenly around the body, leg $i$ is turned by $i \cdot 360^{\circ} / 5 = 72^{\circ} \cdot i$.</p>`,
code: r`<c>
for (int leg = 0; leg < 5; leg++)
{
    glPushMatrix();                              // remember the body
    glRotatef(leg * 72.0f, 0.0f, 1.0f, 0.0f);    // face outwards
    glTranslatef(0.0f, 1.6f, 1.15f);             // to the hip
    glRotatef(-hipAngle, 1.0f, 0.0f, 0.0f);
    upperLeg();

    glTranslatef(0.0f, 0.0f, 1.15f);             // along the leg to the knee
    glRotatef(kneeAngle, 1.0f, 0.0f, 0.0f);
    shin();
    glPopMatrix();                               // back to the body
}
</c>
<p>The joint is always: <b>move to the pivot, rotate, then draw the limb starting at the pivot</b>. If you draw the limb centred on the pivot, it swings like a propeller.</p>`,
tryit: r`<ol><li>Set <b>Walk speed</b> to 0 and change <b>Step lift</b>. Find the line in <code>drawThembu</code> that uses it.</li><li>Delete one <code>glPopMatrix</code> in the leg loop. Each leg now starts from the last leg's foot. The console also tells you the stack is not balanced.</li><li>Change the 5 legs to 8. Two numbers need to change: the loop count and 72.</li></ol>`,
bugs: [['Each leg grows out of the previous one', 'A <code>glPopMatrix</code> is missing inside the loop.'], ['The screen goes blank after a second or two', 'Pushes without pops fill the stack and raise <code>GL_STACK_OVERFLOW</code>. Count them.'], ['An arm swings around its middle', 'The limb is centred on the pivot. Move it by half its length after the rotation.']],
demo: r`<p>Give each character one draw function that takes a few numbers: <code>drawThembu(phase, lift)</code> and <code>drawGrace(swing)</code>. Scenes should never set single joints by hand. Poses such as sitting on the plateau can be extra parameters that blend with easing.</p>`,
quiz: [['What does glPushMatrix put on the stack?', ['An identity matrix', 'A copy of the current matrix', 'The projection matrix'], 1, 'A copy. So your drawing carries on from the same place.'], ['In what order do you place a limb?', ['Rotate, go to pivot, draw', 'Go to pivot, rotate, draw', 'Draw, then rotate'], 1, 'Go to the pivot first, so the rotation happens around it.'], ['The hip turns 20° and the knee 30° about the same axis. How much is the shin turned?', ['30°', '50°', '10°'], 1, 'Angles add along the chain.']],
practice: [['Grace holds the feather at 2:24. Where in the code do you draw it?', 'Inside the arm, after the arm rotation and before its <code>glPopMatrix</code>, moved down to the hand. The feather then follows the hand by itself.'], ['How do you make Grace sit on Thembu?', 'Draw Grace between the push and pop that place Thembu, moved up to the top of the body. Grace becomes a child of Thembu.']],
sample: 'thembu' });

add({ id: 'camera', title: 'Camera and projection', short: 'Camera', known: true,
algos: 'View matrix from gluLookAt, perspective frustum, orthographic projection', use: 'Every view, close-ups, 2D overlays',
lede: 'There is no camera in OpenGL. You move the whole world the opposite way, then squeeze it through a lens.',
shots: [[78, 'A wide shot: high camera, far target.', 'Sea and brown brick mountains from above'], [216, 'A low shot from between the legs.', 'Looking between the legs of Thembu across studded stone'], [12, 'A close-up with a long lens.', 'Close view of the face of Grace']],
idea: r`<p>Two matrices make a shot. The <b>view</b> part (first in modelview) says where the camera stands and where it looks. The <b>projection</b> says how wide the lens is.</p>
<p><code>gluLookAt</code> builds the view matrix from three things you can think about: the <em>eye</em>, the <em>centre</em> it looks at, and an <em>up</em> hint. It finds the camera's right, up and back directions with two cross products and then moves the world by −eye.</p>
<p><code>gluPerspective</code> describes a pyramid with the top cut off, the <b>frustum</b>. Things outside it are clipped. A small field of view (25°) is a long lens: flat, calm, good for close-ups of Grace and Thembu. A large one (70°) is a wide lens: deep and dramatic, good for the valley and the low shot at 3:36.</p>
<p><code>glOrtho</code> has no perspective at all. Use it for subtitles, the vignette and fades.</p>`,
maths: r`<p>The camera axes, with eye $E$, centre $C$ and up hint $U$:</p>$$\vec{f} = \frac{C - E}{|C - E|}, \quad \vec{s} = \frac{\vec{f} \times U}{|\vec{f} \times U|}, \quad \vec{u} = \vec{s} \times \vec{f}$$
$$V = \begin{bmatrix} s_x & s_y & s_z & -\vec{s} \cdot E \\ u_x & u_y & u_z & -\vec{u} \cdot E \\ -f_x & -f_y & -f_z & \vec{f} \cdot E \\ 0 & 0 & 0 & 1 \end{bmatrix}$$
<p>The perspective matrix, with $c = 1 / \tan(fov / 2)$, aspect $a$, near $n$ and far $f$:</p>$$P = \begin{bmatrix} \frac{c}{a} & 0 & 0 & 0 \\ 0 & c & 0 & 0 \\ 0 & 0 & \frac{f + n}{n - f} & \frac{2fn}{n - f} \\ 0 & 0 & -1 & 0 \end{bmatrix}$$
<p>The −1 in the last row copies −z into w. After the divide, the height on screen is $c \cdot y / (-z)$. Twice as far means half the size.</p>
<div class="worked"><p><b>Worked example.</b> Grace is 3.2 units tall, the lens is 45°, and you want that height to fill 80% of the picture. How far should the camera be?</p><p>$c = 1/\tan 22.5^{\circ} = 2.414$. The picture is 2 units high in NDC, so 80% is 1.6.</p><p>$2.414 \cdot 3.2 / d = 1.6$ gives $d = 4.83$ units.</p></div>
<p>To <b>orbit</b> a target at distance $r$: $E = C + (r\sin\alpha, \; h, \; r\cos\alpha)$ and let $\alpha$ grow with time.</p>`,
code: r`<c>
// in resize(): the lens
glMatrixMode(GL_PROJECTION);
glLoadIdentity();
gluPerspective(45.0f, (GLfloat)width / (GLfloat)height, 0.1f, 300.0f);

// first thing in render(): the tripod
glMatrixMode(GL_MODELVIEW);
glLoadIdentity();
gluLookAt(eyeX, eyeY, eyeZ,  atX, atY, atZ,  0.0, 1.0, 0.0);
</c>
<p>To zoom during a shot, set the projection again in <code>render</code> with the new field of view. The sample shows <code>gluPerspective</code> written out by hand.</p>`,
tryit: r`<ol><li>Set the field of view to 100° and the distance to 6. Then 20° and 30. The house is about the same size, but the trees behind it are not. Film makers call moving between the two a dolly zoom.</li><li>Use <b>Roll</b>. Only the up vector changes.</li><li>Lower <b>Height</b> to 0.5 for the mood of the low shot at 3:36.</li></ol>`,
bugs: [['The picture is stretched', 'The aspect ratio is wrong. Use <code>(float)width / (float)height</code>. Without the cast, integer division gives 1 for 800/600.'], ['The picture flips when looking straight down', 'The view direction is parallel to the up hint, so the cross product is zero. Use up = (0, 0, −1) for a top view.'], ['Nothing shows after resizing', 'The matrix mode was left on <code>GL_PROJECTION</code>. Always go back to <code>GL_MODELVIEW</code>.']],
demo: r`<p>Keep a small struct per shot: eye from, eye to, centre from, centre to, fov. In <code>render</code>, ease between them with the scene's local time. The storyboard has about forty shots, and most are only this.</p>`,
quiz: [['You want the camera to move right by 2. What happens to the world?', ['It moves right by 2', 'It moves left by 2', 'It rotates'], 1, 'The view matrix is the inverse of the camera placement.'], ['Which lens makes far mountains look larger behind Grace?', ['Small fov from further away', 'Large fov from near', 'Orthographic'], 0, 'Stepping back and zooming in makes near and far sizes more equal.'], ['Why does gluLookAt need an up vector?', ['To know the distance', 'To choose the roll of the camera', 'For lighting'], 1, 'Eye and centre fix the direction, but the camera could still turn about that line.']],
practice: [['Two trees of the same height stand at distance 5 and 20. How do their sizes on screen compare?', 'The near one is 20 / 5 = 4 times as tall.'], ['The camera should look from behind Grace over the shoulder. Grace is at P and faces direction D. Where are eye and centre?', 'Eye = P − 4·D + (0, 3, 0). Centre = P + 4·D + (0, 1.5, 0).']],
sample: 'camera' });

add({ id: 'depth', title: 'The depth buffer and z-fighting', short: 'Depth buffer', known: true,
algos: 'Z-buffer algorithm, depth precision, polygon offset, back-face culling', use: 'Everything solid',
lede: 'Each pixel remembers how far away its colour is. That is all it takes to draw bricks in any order, until two surfaces are too close to tell apart.',
shots: [[123, 'Thin brown strips on green fields: the classic place for z-fighting.', 'Fields seen from above with brown borders between them'], [236, 'Hundreds of overlapping blocks, no sorting needed.', 'Thembu and Grace on stone steps between green blocks']],
idea: r`<p>The old way to hide far things was to sort everything and draw from back to front. The <b>z-buffer</b> replaces that with one comparison per pixel. Next to the colour buffer is a second image that stores depth. <code>glClear</code> fills it with 1, the far plane. A new pixel is written only if its depth is less than (or equal to) the one stored.</p>
<p>The depth is not spread evenly. Because of the divide by w, most of the numbers are used very near the camera. Far away, two surfaces 2 cm apart may get the <em>same</em> number, and tiny rounding differences decide the winner. The picture flickers in stripes. This is <b>z-fighting</b>.</p>
<p>There are three cures. Push the near plane out as far as you can. Leave a real gap between surfaces. Or use <code>glPolygonOffset</code>, which shifts depth values without moving the picture.</p>
<p><b>Back-face culling</b> is separate. Faces that turn away from the camera are skipped before any pixel is made. For closed bricks that removes about half the work.</p>`,
maths: r`<p>The depth stored for a point at distance $d$, with near $n$ and far $f$:</p>$$z_{win} = \frac{f}{f - n} \cdot \left(1 - \frac{n}{d}\right)$$
<p>It is 0 at $d = n$ and 1 at $d = f$. The smallest gap that a buffer with $b$ bits can tell apart at distance $d$ is about:</p>$$\Delta d \approx \frac{d^2}{n \cdot 2^b}$$
<p>The near plane is in the denominator. Make it ten times larger and far precision becomes ten times better. The far plane hardly matters.</p>
<div class="worked"><p><b>Worked example.</b> 24-bit depth, so $2^{24} = 16777216$. A field border at $d = 300$.</p><p>With $n = 0.01$: $\Delta d = 90000 / 167772 = 0.54$ units. A border 0.02 above the field flickers badly.</p><p>With $n = 1$: $\Delta d = 0.0054$ units. The same border is solid.</p></div>
<p>A face is culled when its corners run clockwise on screen. OpenGL finds this from the sign of the area:</p>$$A = \frac{1}{2} \sum_i (x_i y_{i+1} - x_{i+1} y_i)$$`,
code: r`<c>
// ChoosePixelFormat: ask for a depth buffer
pfd.cDepthBits = 24;          // also pfd.cStencilBits = 8, for shadows and sonar

// initialize()
glClearDepth(1.0f);
glEnable(GL_DEPTH_TEST);
glDepthFunc(GL_LEQUAL);
glEnable(GL_CULL_FACE);       // skip faces that look away

// a decal lying on the ground
glEnable(GL_POLYGON_OFFSET_FILL);
glPolygonOffset(-1.0f, -1.0f);
drawFieldBorders();
glDisable(GL_POLYGON_OFFSET_FILL);
</c>`,
tryit: r`<ol><li>At the start zNear is 0.01. Look at the far strips flicker. Drag <b>zNear</b> to 1 and they settle.</li><li>Put zNear back and set the gap to 0. Then tick <b>glPolygonOffset</b>.</li><li>Untick <b>GL_DEPTH_TEST</b>. The boxes now cover each other in drawing order.</li></ol><p>How strong the flicker is depends on your graphics card, because cards differ in depth bits and rounding.</p>`,
bugs: [['Stripes or flicker where two surfaces touch', 'Z-fighting. Raise zNear, add a gap, or use polygon offset.'], ['Only the first frame is right', '<code>GL_DEPTH_BUFFER_BIT</code> is missing from <code>glClear</code>.'], ['Depth test on, but far things cover near ones', 'The window has no depth buffer. Set <code>cDepthBits</code> in the pixel format descriptor.'], ['Some faces are missing after enabling culling', 'Their corners are listed clockwise. Fix the order, do not turn off culling.']],
demo: r`<p>Use zNear = 0.5 or more for the wide shots (valley at 1:20, fields at 2:03) and 0.1 only for close-ups. Set the projection per scene. Ask for 24 depth bits and 8 stencil bits when you make the window, because you will need both.</p>`,
quiz: [['Which change improves far precision most?', ['zFar from 1000 to 500', 'zNear from 0.01 to 0.1', 'GL_LESS instead of GL_LEQUAL'], 1, 'Precision depends on the near plane. The far plane barely enters the formula.'], ['Does the z-buffer need objects sorted?', ['Yes, back to front', 'No, if they are solid', 'Only with lighting on'], 1, 'Solid objects can be drawn in any order. See-through ones cannot.'], ['What does glClearDepth(1.0) mean?', ['Everything starts at the near plane', 'Everything starts at the far plane', 'Depth testing is on'], 1, '1 is the far plane, so anything you draw is nearer and passes.']],
practice: [['near = 1, far = 100. What depth is stored at distance 2?', '$\\frac{100}{99}(1 - \\frac{1}{2}) = 0.505$. Half of the depth range is already used up at distance 2.'], ['You culled back faces and the inside of the glass dome disappeared. Why?', 'From inside you see only back faces. Draw it twice: once culling front faces, once culling back faces.']],
sample: 'depth' });
})(window);
