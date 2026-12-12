/* lessons5.js - modern OpenGL */
(function (G) {
const r = String.raw, add = (part, l) => G.DSLessons.push(Object.assign({ part, shots: [] }, l));

add('modern', { id: 'shaders', title: 'Shaders and buffers: the modern pipeline', short: 'Shaders and buffers',
algos: 'Vertex and fragment shaders, VBO, VAO, interpolation', use: 'Everything after OpenGL 2, and every engine',
lede: 'In fixed-function OpenGL you switch features on. In modern OpenGL you send bytes and write the two small programs that turn them into a picture.',
idea: r`<p>A <b>vertex buffer</b> (VBO) is a block of bytes in graphics memory. OpenGL does not know what they mean. <code>glVertexAttribPointer</code> explains it: attribute 0 is two floats, starting at byte 0, with a step of 20 bytes from one corner to the next. A <b>vertex array object</b> (VAO) remembers these explanations, so you bind one name later.</p>
<p>The <b>vertex shader</b> runs once for each corner and must write <code>gl_Position</code>. The <b>fragment shader</b> runs once for each covered pixel and writes a colour. Between them the rasteriser blends every <code>out</code> value over the triangle.</p>
<p>What each old call became:</p>
<table><tr><th>Fixed-function</th><th>Modern</th></tr><tr><td><code>glBegin</code>, <code>glVertex3f</code></td><td>VBO and <code>glDrawArrays</code></td></tr><tr><td><code>glRotatef</code>, <code>gluPerspective</code></td><td>your own matrices, sent as uniforms</td></tr><tr><td><code>glLightfv</code>, <code>glMaterialfv</code></td><td>a few lines in the fragment shader</td></tr><tr><td><code>glTexEnv</code>, <code>glFog</code></td><td>the same</td></tr><tr><td>Display lists</td><td>VBO and VAO</td></tr></table>`,
maths: r`<p>With barycentric weights $a + b + c = 1$, a value inside the triangle is</p>$$v = a v_1 + b v_2 + c v_3$$
<p>(with perspective, OpenGL divides by $w$ first, so textures do not bend). The address of attribute $k$ for vertex $i$:</p>$$address = start + i \cdot stride + offset_k$$
<div class="worked"><p><b>Worked example.</b> Each vertex: x, y, r, g, b as floats. Stride $5 \cdot 4 = 20$ bytes. Colour offset $2 \cdot 4 = 8$ bytes.</p><p>The colour of vertex 2 starts at byte $2 \cdot 20 + 8 = 48$.</p></div>`,
code: r`<p>On Windows the header <code>GL.h</code> stops at OpenGL 1.1. All newer functions must be asked from the driver. <code>gl_loader.h</code> does this with one list:</p><c>
glCreateShader = (PFNGLCREATESHADERPROC)wglGetProcAddress("glCreateShader");
</c><p>Then, once at the start:</p><c>
glGenVertexArrays(1, &vao);
glBindVertexArray(vao);                   // first: it records what follows
glGenBuffers(1, &vbo);
glBindBuffer(GL_ARRAY_BUFFER, vbo);
glBufferData(GL_ARRAY_BUFFER, sizeof(data), data, GL_STATIC_DRAW);
glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 20, (void*)0);
glEnableVertexAttribArray(0);
</c><p>And in each frame only <code>glUseProgram</code>, <code>glBindVertexArray</code>, <code>glDrawArrays</code>.</p>`,
tryit: r`<ol><li>Change <code>outColor</code> to <code>vec4(1.0 - vColor, 1.0)</code>.</li><li>Add a fourth corner and draw with <code>GL_TRIANGLE_STRIP</code> and 4 vertices.</li><li>Delete the semicolon after <code>vColor = color</code> and read the compile log in the console.</li></ol>`,
bugs: [['Black window, no error', 'Print the shader log and the link log. Then check that a VAO is bound and that each attribute is enabled.'], ['Triangles like an explosion', 'Stride or offset is wrong. Use <code>sizeof</code> and count the floats again.'], ['Crash at glCreateShader', 'The function pointer is null. Load it after <code>wglMakeCurrent</code>, not before.']],
engine: r`<p>The engine uses one vertex layout for everything: position, normal, uv, colour (<code>assets.h</code>). With only one layout, no draw call can have the wrong one.</p>`,
quiz: [['Where does glVertexAttribPointer store its result?', ['In the VBO', 'In the bound VAO', 'In the shader'], 1, 'So bind the VAO first.'], ['A triangle covers 5,000 pixels. How often do the shaders run?', ['Vertex 3, fragment 5,000', 'Vertex 5,000, fragment 5,000', 'Vertex 1, fragment 3'], 0, 'This is why heavy work belongs in the vertex shader when it can.'], ['Who blends vColor between the corners?', ['The vertex shader', 'The rasteriser', 'The fragment shader'], 1, 'It happens between the two programs.']],
practice: [['Draw a square with an index buffer.', 'Four vertices, indices 0 1 2 0 2 3 in a <code>GL_ELEMENT_ARRAY_BUFFER</code>, then <code>glDrawElements(GL_TRIANGLES, 6, GL_UNSIGNED_INT, 0)</code>.'], ['How much memory does a mesh with 10,000 vertices need with position, normal and uv?', '10,000 · (3 + 3 + 2) · 4 = 320,000 bytes.']],
sample: 'shaders' });

add('modern', { id: 'uniforms', title: 'Matrices and light in your own shader', short: 'Uniforms and light',
algos: 'Model, view, projection, Blinn-Phong, normal matrix', use: 'The base shader of any 3D program',
lede: 'glRotatef and glLight are gone. You keep the matrices yourself, send them as uniforms, and write the light formula that you already know.',
idea: r`<p>A <b>uniform</b> is a value that is the same for all corners and pixels of one draw call: a matrix, a colour, the time. You set it from C++ between two draws.</p>
<p>Three matrices do the work. <b>Model</b> moves the object into the world. <b>View</b> moves the world in front of the camera. <b>Projection</b> makes far things small. OpenGL 1 had the first two glued together in one matrix. Separate ones let you compute the light in world space, which is much easier to think about.</p>
<p>The light is computed <b>for each pixel</b> here, not for each corner as in fixed-function. A large wall made of two triangles can now have a round highlight in the middle.</p>`,
maths: r`$$p_{clip} = P \cdot V \cdot M \cdot p$$
<p>Read it from right to left. Blinn-Phong with normal $n$, light $l$, view $v$:</p>$$h = \frac{l + v}{\lVert l + v \rVert}, \quad color = k_d \, max(n \cdot l, 0) + k_s \, max(n \cdot h, 0)^s$$
<p>Normals need their own matrix when the scale is not equal on all axes:</p>$$N = (M^{-1})^T$$
<div class="worked"><p><b>Worked example.</b> Scale an object by (2, 1, 1). A slope has the normal (0.7, 0.7, 0).</p><p>With $M$: (1.4, 0.7), tilted the wrong way. With $(M^{-1})^T$: (0.35, 0.7), normalised (0.45, 0.89). The slope got flatter, so the normal must point more upwards. Right.</p></div>`,
code: r`<c>
glUseProgram(program);                           // first, then the uniforms
GLint at = glGetUniformLocation(program, "model");  // ask once and keep the number
glUniformMatrix4fv(at, 1, GL_FALSE, model.m);    // GL_FALSE: stored column by column
glUniform3f(colorAt, 0.9f, 0.5f, 0.2f);
glDrawArrays(GL_TRIANGLES, 0, 36);
</c><p>In the shader:</p><c>
vWorld = (model * vec4(position, 1.0)).xyz;
vNormal = mat3(transpose(inverse(model))) * normal;
gl_Position = viewProjection * vec4(vWorld, 1.0);
</c>`,
tryit: r`<ol><li>Set shininess to 2, then to 120.</li><li>Swap <code>rotate</code> and <code>translate</code> in <code>drawCube</code>. The boxes now circle around the middle.</li><li>Make the sun orange: multiply the diffuse part by <code>vec3(1.0, 0.7, 0.4)</code>.</li></ol>`,
bugs: [['Uniforms have no effect', '<code>glUniform</code> changes the program that is in use. Call <code>glUseProgram</code> before it.'], ['glGetUniformLocation returns -1', 'The name is wrong, or the compiler removed the uniform because the result does not depend on it.'], ['Light moves with the object', 'The normal was not transformed by the model matrix.']],
engine: r`<p>The lit shader in <code>renderer.cpp</code> has the same shape, with one sun, 16 point lights, fog and shadows added. The per-object values come from an instance buffer instead of uniforms.</p>`,
quiz: [['In P · V · M · p, what is applied first?', ['P', 'V', 'M'], 2, 'The matrix next to the point comes first.'], ['Why is h cheaper to use than the reflected ray?', ['It needs no normal', 'It needs no reflect, and it behaves better at low angles', 'It is always 1'], 1, 'That is what Blinn added to Phong.'], ['When can you use mat3(model) for normals?', ['Always', 'When the scale is equal on all axes', 'Never'], 1, 'Then only the length is wrong, and normalize fixes it.']],
practice: [['Add fog to the fragment shader.', '<code>float f = exp(-density * distance(eye, vWorld)); color = mix(fogColor, color, f);</code>'], ['Add a point light at position p with range R.', 'l = normalize(p − vWorld), d = distance. Multiply by <code>pow(clamp(1.0 - pow(d / R, 4.0), 0.0, 1.0), 2.0) / (d * d + 1.0)</code>.']],
sample: 'uniforms' });

add('modern', { id: 'framebuffer', title: 'Framebuffers and post-processing', short: 'Post-processing',
algos: 'Render to texture, Gaussian blur, bloom, tone mapping', use: 'Bloom, blur, colour grading, the Scene panel of an editor',
lede: 'Draw the scene into a texture instead of the window. Now the whole picture is data, and you can blur it, tint it or put it on a television inside the game.',
idea: r`<p>A <b>framebuffer object</b> (FBO) is a screen of your own. You attach a texture for colour and a buffer for depth, bind it, and draw as usual. Afterwards bind 0, the window, and draw one big triangle with that texture. Its fragment shader is your <b>post-process</b>.</p>
<p>If the texture stores <b>floating point</b> numbers, brightness may go above 1. Then you know which parts are really bright, and you can build two effects:</p>
<ul><li><b>Bloom</b>: take what is brighter than a limit, blur it, add it to the picture. Lamps and fire seem to shine.</li><li><b>Tone mapping</b>: press the large range into 0 to 1 with a curve, as film does, instead of cutting it off.</li></ul>
<p>An editor with a Scene panel uses the same trick: the 3D view is a texture, and ImGui draws it with <code>ImGui::Image</code>.</p>`,
maths: r`<p>Gaussian weight for an offset of $(x, y)$ pixels:</p>$$w = e^{-\frac{x^2 + y^2}{2 \sigma^2}}$$
<p>Because $e^{a+b} = e^a e^b$, a blur of size $n \times n$ can be done as one row pass and one column pass: $2n$ reads instead of $n^2$.</p>
<p>The simplest tone curve (Reinhard), and brightness as the eye sees it:</p>$$c' = \frac{c}{1 + c}, \quad Y = 0.2126 R + 0.7152 G + 0.0722 B$$
<div class="worked"><p><b>Worked example.</b> Values 0.5, 1 and 4 become 0.33, 0.5 and 0.8. Cutting off would give 0.5, 1 and 1, and the fire loses all its detail.</p><p>A 15 × 15 blur: 225 reads for each pixel, or 30 in two passes.</p></div>`,
code: r`<c>
glGenFramebuffers(1, &fbo);
glBindFramebuffer(GL_FRAMEBUFFER, fbo);
glBindTexture(GL_TEXTURE_2D, color);
glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA16F, w, h, 0, GL_RGBA, GL_FLOAT, NULL);
glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, color, 0);
glBindRenderbuffer(GL_RENDERBUFFER, depth);
glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH_COMPONENT24, w, h);
glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, depth);
if (glCheckFramebufferStatus(GL_FRAMEBUFFER) != GL_FRAMEBUFFER_COMPLETE) printf("not complete\n");
</c><p>Make both again in <code>resize</code>, because they must fit the window.</p>`,
tryit: r`<ol><li>Go through the five effects and move <b>strength</b>.</li><li>Write effect 5: a sepia tone. Multiply the grey value by <code>vec3(1.1, 0.95, 0.75)</code>.</li><li>Make the picture from large blocks: <code>vec2 u = floor(uv * 80.0) / 80.0;</code> and read the scene at <code>u</code>.</li></ol>`,
bugs: [['A black picture', 'The framebuffer is not complete. Check the status. All parts must have the same size.'], ['Only a corner of the screen is filled', '<code>glViewport</code> still has the size of the other target.'], ['Strange noise or a warning', 'You read a texture while drawing into it. Use a second one.']],
engine: r`<p>Scene and Game are two FBOs (<code>renderer.cpp</code>, <code>Target</code>). The bloom reads the small mip levels of the HDR picture, which are blurred already, and an ACES curve does the tone mapping.</p>`,
quiz: [['Why GL_RGBA16F and not GL_RGBA8?', ['It is faster', 'It can store values above 1', 'It has more pixels'], 1, 'Bloom and tone mapping need to know how bright something really is.'], ['Why can a Gaussian blur be split into two passes?', ['The weight is a product of an x part and a y part', 'The GPU has two cores', 'It is only an approximation'], 0, 'The result is exactly the same.'], ['What do you bind to draw to the window again?', ['The VAO 0', 'Framebuffer 0', 'Texture 0'], 1, 'And set the viewport back.']],
practice: [['Draw the scene at half size and enlarge it. What do you gain?', 'A quarter of the pixels to shade. Many games do this when the frame rate drops.'], ['Build Strider\'s sonar view as a post-process.', 'Read the depth texture at four neighbours. A large difference means an edge: draw it white. Multiply the rest by grey and by <code>0.8 + 0.2 * sin(y)</code> for the scan lines.']],
sample: 'framebuffer' });

add('modern', { id: 'shadowmap', title: 'Shadow maps', short: 'Shadow maps',
algos: 'Depth pass, light space, bias, PCF', use: 'Sun and spot light shadows in nearly every game',
lede: 'Ask the sun what it can see. Whatever the sun cannot see is in shadow.',
idea: r`<p>First pass: put the camera at the sun and draw the scene, but keep only the <b>depth</b>. This texture is the shadow map. Each texel knows how far the light gets in that direction.</p>
<p>Second pass: draw from the real camera. For each pixel compute where it lies in the sun's picture. If it is farther from the sun than the stored depth, something else is in front of it: shadow.</p>
<p>Unlike the flattened shadows of fixed-function OpenGL, this works on every surface. It has two well-known weak points:</p>
<ul><li><b>Shadow acne</b>: stripes, because a surface shadows itself when the numbers are not exact. A small <b>bias</b> helps.</li><li><b>Hard steps</b>: each texel covers a piece of ground. Testing several neighbours and averaging gives soft edges. This is <b>PCF</b>.</li></ul>`,
maths: r`$$s = \frac{1}{2} \cdot P_{sun} V_{sun} \, p + \frac{1}{2}$$ $$lit = \begin{cases} 1 & s_z - bias \le map(s_x, s_y) \\ 0 & \text{otherwise} \end{cases}$$
<p>PCF averages the <b>results</b> of 9 tests, not the depths:</p>$$lit = \frac{1}{9} \sum_{i=-1}^{1} \sum_{j=-1}^{1} test(s + (i, j) \cdot texel)$$
<div class="worked"><p><b>Worked example.</b> The map has 1024 texels and covers 12 m. One texel is $12 / 1024 = 1.2$ cm wide.</p><p>On a slope of 45° the depth changes by about 1.2 cm inside one texel. With a depth range of 20 m, the bias must be at least about $0.012 / 20 = 0.0006$.</p></div>`,
code: r`<c>
glViewport(0, 0, SIZE, SIZE);
glBindFramebuffer(GL_FRAMEBUFFER, shadowFbo);
glClear(GL_DEPTH_BUFFER_BIT);
drawScene(depthProgram);                    // from the sun

glViewport(0, 0, W, H);
glBindFramebuffer(GL_FRAMEBUFFER, 0);
glActiveTexture(GL_TEXTURE0);
glBindTexture(GL_TEXTURE_2D, shadowMap);
drawScene(program);                         // from the camera, reads the map
</c><p>The sun has parallel rays, so its projection is <code>ortho</code>. A spot light uses <code>perspective</code>.</p>`,
tryit: r`<ol><li>Set the bias to 0 and look at the stripes. Then set it to the maximum: shadows come loose from their objects.</li><li>Change <code>SIZE</code> to 128 and switch <b>soft edges</b> on and off.</li><li>Lower the sun and watch the shadows grow.</li></ol>`,
bugs: [['Everything is in shadow', 'The depth pass wrote nothing, or the clear was forgotten. Show the map on a square to look at it.'], ['Striped surfaces', 'Shadow acne. Raise the bias a little, or draw only back faces into the map.'], ['Shadows end at an invisible line', 'You left the area that the map covers. Points outside should count as lit.']],
engine: r`<p>The engine fits a 2048 map around the area in front of the camera. The bias depends on the angle between surface and sun: more on steep ones. Untick <b>cast shadow</b> on a Mesh Renderer to leave an object out.</p>`,
quiz: [['What does the shadow map store?', ['The colour of the light', 'The distance from the light to the nearest surface', 'Which objects are in shadow'], 1, 'One depth for each direction.'], ['Why does PCF not simply blur the map?', ['It would be slower', 'The average of depths is a depth where nothing is', 'Textures cannot be blurred'], 1, 'So you average the yes and no answers.'], ['Which projection does the sun use?', ['Perspective', 'Orthographic', 'None'], 1, 'Its rays are parallel.']],
practice: [['Large world, near shadows are blocky. What do large games do?', 'Cascades: several maps, a small area in high detail near the camera and larger areas behind it.'], ['A point light shines in all directions. How many maps?', 'Six, one for each side of a cube map.']],
sample: 'shadowmap' });

add('modern', { id: 'instancing', title: 'Instancing: thousands with one call', short: 'Instancing',
algos: 'Attribute divisor, batching, draw call cost', use: 'Grass, trees, crowds, bricks, particles',
lede: 'A draw call costs the processor time, no matter how small the object is. Instancing draws the same mesh twenty thousand times with one call.',
idea: r`<p>The graphics card can draw millions of triangles. What it cannot do is receive them in tiny portions. Each draw call makes the driver check and prepare a lot, and a few thousand calls fill the frame.</p>
<p>With <b>instancing</b> you send the mesh once and a second buffer with the things that differ: position, turn, size, colour. <code>glVertexAttribDivisor(1, 1)</code> tells OpenGL to move to the next value of attribute 1 once for each instance, not for each vertex.</p>
<p>The movement happens in the vertex shader. In the sample, each blade bends with a sine wave that depends on its place, so the wind rolls over the field while the processor does nothing.</p>`,
maths: r`<p>A simple cost model, with $c$ the cost of one call and $v$ the cost of one vertex:</p>$$t_{calls} = n \, (c + m \, v), \quad t_{instanced} = c + n \, m \, v$$
<p>Sway of a blade at $(x, z)$ and height $y$ from 0 to 1:</p>$$sway = \sin(2t + 0.6x + 0.4z) \cdot wind \cdot y^2$$
<p>The square keeps the root still and bends the tip most.</p>
<div class="worked"><p><b>Worked example.</b> $n = 20{,}000$ blades with $m = 3$ vertices, $c = 5$ µs, $v = 0.001$ µs.</p><p>One call each: $20000 \cdot 5 = 100{,}000$ µs = 100 ms. Instanced: $5 + 60 = 65$ µs.</p></div>`,
code: r`<c>
struct Instance { float x, z, turn, height; };

glBindBuffer(GL_ARRAY_BUFFER, instanceBuffer);
glBufferData(GL_ARRAY_BUFFER, all.size() * sizeof(Instance), all.data(), GL_STATIC_DRAW);
glVertexAttribPointer(1, 4, GL_FLOAT, GL_FALSE, sizeof(Instance), (void*)0);
glEnableVertexAttribArray(1);
glVertexAttribDivisor(1, 1);                // the important line

glDrawArraysInstanced(GL_TRIANGLES, 0, 3, count);
</c><p>A matrix as an attribute takes four places in a row, one <code>vec4</code> for each column. <code>gl_InstanceID</code> gives the number of the instance inside the shader.</p>`,
tryit: r`<ol><li>Move <b>blades</b> from 100 to 20,000 and watch the frame time.</li><li>Change <code>blade.y * blade.y</code> to <code>blade.y</code>. The grass now tilts like cardboard.</li><li>Colour each blade a little differently: pass <code>place.z / 6.28</code> to the fragment shader.</li></ol>`,
bugs: [['Only one is visible, or all are in one place', 'The divisor is missing, or it was set for the wrong attribute.'], ['Garbage after the first few', 'The buffer has fewer instances than you draw.'], ['No gain at all', 'The fragment shader is the limit. Draw smaller, or make it simpler.']],
engine: r`<p>The engine batches by itself. It sorts objects by mesh and texture, writes matrices and colours into one buffer, and draws each group with one call. Open the Profiler: about 20 calls for the whole island.</p>`,
quiz: [['What does a divisor of 1 mean?', ['One value for each vertex', 'One value for each instance', 'One value for each frame'], 1, '0 is the normal setting: once for each vertex.'], ['Which scene gains most?', ['One character with 100,000 triangles', '5,000 bricks with 12 triangles', 'A full-screen blur'], 1, 'Many small equal objects.'], ['Where does the wind run?', ['In the C++ loop', 'In the vertex shader', 'In the instance buffer'], 1, 'The buffer never changes.']],
practice: [['The bricks have 5 different colours. How many draw calls?', 'One. Put the colour into the instance data.'], ['How do you combine instancing with culling?', 'Write only the visible instances into the buffer in each frame, with <code>GL_DYNAMIC_DRAW</code>.']],
sample: 'instancing' });

add('modern', { id: 'pbr', title: 'Physically based shading', short: 'Physically based shading',
algos: 'GGX, Fresnel, Smith, linear colour', use: 'The material model of Unity, Unreal and Blender',
lede: 'Two sliders, metallic and roughness, describe almost any material. Behind them stands one rule: a surface never sends out more light than it receives.',
idea: r`<p>Look at any surface closely enough and it is made of tiny mirrors, <b>microfacets</b>. On a smooth surface they all point the same way and you get a small, bright highlight. On a rough one they point everywhere, and the same light spreads over a large, dim area.</p>
<p>Three factors describe them:</p><ul><li><b>D</b>: how many mirrors face halfway between light and eye. Gives the highlight its size.</li><li><b>G</b>: how many are hidden behind their neighbours. Darkens rough edges.</li><li><b>F</b>: how strongly they reflect. Everything reflects more at a flat angle, like a lake in the evening. This is <b>Fresnel</b>.</li></ul>
<p><b>Metals</b> reflect in their own colour and have no diffuse part. <b>Non-metals</b> reflect about 4% in white, and the rest enters the surface and comes out with its colour.</p>
<p>All sums must be done in <b>linear</b> light. A picture file stores sRGB, so convert it first, and convert back at the end.</p>`,
maths: r`$$f = \frac{D \cdot G \cdot F}{4 \, (n \cdot v)(n \cdot l)}, \quad light = \left( \frac{color}{\pi} + f \right) \cdot L \cdot (n \cdot l)$$
$$D = \frac{a^2}{\pi \left( (n \cdot h)^2 (a^2 - 1) + 1 \right)^2}, \quad a = roughness^2$$
$$F = F_0 + (1 - F_0)(1 - v \cdot h)^5$$
<div class="worked"><p><b>Worked example.</b> Plastic, $F_0 = 0.04$.</p><p>Looking straight down, $v \cdot h = 1$: $F = 0.04$.</p><p>Flat angle, $v \cdot h = 0.1$: $0.04 + 0.96 \cdot 0.9^5 = 0.61$. Fifteen times more.</p><p>Highlight in the centre, $n \cdot h = 1$: $D = 1 / (\pi a^2)$. Roughness 0.2 gives $a = 0.04$ and $D = 199$. Roughness 0.8 gives $a = 0.64$ and $D = 0.78$.</p></div>`,
code: r`<c>
vec3 color = pow(picked, vec3(2.2));                 // sRGB to linear
vec3 f0 = mix(vec3(0.04), color, metallic);
vec3 F = fresnel(vh, f0);
vec3 specular = F * D * G / (4.0 * nv * nl);
vec3 diffuse = (1.0 - F) * (1.0 - metallic) * color / PI;   // what is not reflected goes in
vec3 light = (diffuse + specular) * sun * nl;
outColor = vec4(pow(light / (light + 1.0), vec3(1.0 / 2.2)), 1.0);
</c><p>The factor <code>1.0 - F</code> is the promise that no light is invented.</p>`,
tryit: r`<ol><li>Pick a blue colour. Compare the top row, metal, with the bottom row, plastic. Look at the colour of the highlights.</li><li>Remove the <code>pow</code> in the last line. The picture becomes dark and too strong in contrast.</li><li>Set <code>vec3(0.04)</code> to <code>vec3(0.5)</code>. The plastic now looks like metal.</li></ol>`,
bugs: [['Metal looks black', 'Metals show only what they reflect. They need an environment: a sky colour or a cube map.'], ['White or black dots', 'A division by zero. Keep n · v and n · l above 0.001.'], ['Washed-out colours', 'Gamma was applied twice, or a texture in sRGB was used as if it were linear.']],
engine: r`<p>The same formulas are in the lit shader of <code>renderer.cpp</code>. The row of five golden balls in the sample scene shows roughness from low to high. Select one and drag <b>roughness</b> in the Inspector.</p>`,
quiz: [['What colour is the highlight on red plastic under white light?', ['Red', 'White', 'Black'], 1, 'Only metals colour their reflection.'], ['Roughness goes up. What happens to the highlight?', ['Larger and dimmer', 'Larger and brighter', 'Smaller'], 0, 'The same energy on a larger area.'], ['Why pow(color, 2.2)?', ['For more contrast', 'To get linear light before adding', 'To avoid negative values'], 1, '0.5 in a picture file is only about 0.22 of the light.']],
practice: [['Give values for gold, rubber and wet stone.', 'Gold: colour (1, 0.71, 0.29), metallic 1, roughness 0.3. Rubber: dark, 0, 0.9. Wet stone: its colour a little darker, 0, 0.15.'], ['Why is a half-metal, 0.5, rarely right?', 'Real surfaces are one or the other. Values in between are only useful where a texture blends from rust to steel.']],
sample: 'pbr' });
})(typeof window !== 'undefined' ? window : globalThis);
