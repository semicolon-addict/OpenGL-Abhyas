/* gldocs.js - one line per function: signature | what it does | lesson.
   Used by the editor's help strip, autocomplete and the reference page. */
window.GL_DOCS = (() => {
const raw = `
glBegin(mode)|Starts a primitive: GL_POINTS, GL_LINES, GL_LINE_STRIP, GL_LINE_LOOP, GL_TRIANGLES, GL_TRIANGLE_STRIP, GL_TRIANGLE_FAN, GL_QUADS, GL_QUAD_STRIP or GL_POLYGON.|pipeline
glEnd()|Ends the primitive that glBegin started and sends it down the pipeline.|pipeline
glVertex3f(x, y, z)|Sends one corner. It picks up the current colour, normal and texture coordinate.|pipeline
glVertex2f(x, y)|The same as glVertex3f with z = 0.|pipeline
glVertex3fv(array)|Sends one corner from an array of three floats.|pipeline
glColor3f(r, g, b)|Sets the current colour, each part from 0 to 1. It stays until you change it.|pipeline
glColor4f(r, g, b, a)|Sets the current colour with alpha. Alpha only matters when GL_BLEND or GL_ALPHA_TEST is on.|blending
glColor3fv(array)|Sets the current colour from an array of three floats.|pipeline
glClear(mask)|Wipes buffers: GL_COLOR_BUFFER_BIT, GL_DEPTH_BUFFER_BIT, GL_STENCIL_BUFFER_BIT.|pipeline
glClearColor(r, g, b, a)|The colour glClear fills the screen with. Match it to the fog colour.|pipeline
glClearDepth(depth)|The depth glClear writes. 1.0 is the far plane.|depth
glClearStencil(value)|The value glClear writes into the stencil buffer.|shadows
glViewport(x, y, width, height)|Which part of the window to draw into, in pixels.|camera
glMatrixMode(mode)|Chooses the stack that matrix calls change: GL_MODELVIEW, GL_PROJECTION or GL_TEXTURE.|transforms
glLoadIdentity()|Replaces the current matrix with the identity.|transforms
glLoadMatrixf(m)|Replaces the current matrix with 16 floats, column by column.|transforms
glMultMatrixf(m)|Multiplies the current matrix on the right by 16 floats, column by column.|transforms
glTranslatef(x, y, z)|Moves the local axes.|transforms
glRotatef(angle, x, y, z)|Turns the local axes by an angle in degrees around the axis (x, y, z).|transforms
glScalef(x, y, z)|Stretches the local axes. It also scales normals, so turn on GL_NORMALIZE.|transforms
glPushMatrix()|Saves a copy of the current matrix on the stack.|hierarchy
glPopMatrix()|Goes back to the last saved matrix.|hierarchy
glGetFloatv(name, array)|Reads state back, for example GL_MODELVIEW_MATRIX into 16 floats.|transforms
glOrtho(left, right, bottom, top, near, far)|Projection without perspective. Use it for 2D overlays and text.|camera
glFrustum(left, right, bottom, top, near, far)|General perspective projection. gluPerspective builds on it.|camera
gluPerspective(fovy, aspect, near, far)|Perspective from a vertical angle in degrees. near must be above 0.|camera
gluLookAt(ex, ey, ez, cx, cy, cz, ux, uy, uz)|Places the camera at e, looking at c, with u pointing up.|camera
gluProject(x, y, z, model, proj, view, &wx, &wy, &wz)|Finds where a 3D point lands on the window.|camera
glEnable(cap)|Turns a feature on, such as GL_DEPTH_TEST, GL_LIGHTING, GL_BLEND, GL_FOG or GL_TEXTURE_2D.|pipeline
glDisable(cap)|Turns a feature off.|pipeline
glDepthFunc(func)|How a new depth is compared with the stored one. GL_LESS or GL_LEQUAL keeps what is nearer.|depth
glDepthMask(flag)|GL_FALSE tests depth but does not write it. Use it for glass, rain and glow.|blending
glPolygonOffset(factor, units)|Pushes a polygon's depth slightly, which stops z-fighting. Needs GL_POLYGON_OFFSET_FILL.|depth
glCullFace(face)|Which side GL_CULL_FACE throws away, usually GL_BACK.|voxels
glFrontFace(dir)|Which winding counts as the front. GL_CCW is the default.|voxels
glShadeModel(mode)|GL_SMOOTH blends vertex colours across a face. GL_FLAT uses one colour.|lighting
glPolygonMode(face, mode)|GL_FILL, GL_LINE for wireframe or GL_POINT.|sonar
glLineWidth(pixels)|Width of lines in pixels.|sonar
glPointSize(pixels)|Size of points in pixels.|particles
glNormal3f(x, y, z)|The direction the surface faces at the next vertex. It should have length 1.|lighting
glLightfv(light, name, array)|Sets a light's GL_POSITION, GL_AMBIENT, GL_DIFFUSE or GL_SPECULAR. The current modelview matrix moves the position.|lighting
glLightf(light, name, value)|Sets one number on a light: attenuation, or the spot cutoff and exponent.|lighting
glLightModelfv(name, array)|Sets GL_LIGHT_MODEL_AMBIENT, the light that is everywhere.|lighting
glLightModeli(name, value)|GL_LIGHT_MODEL_TWO_SIDE and GL_LIGHT_MODEL_LOCAL_VIEWER switches.|lighting
glMaterialfv(face, name, array)|How a surface answers light: ambient, diffuse, specular, emission.|lighting
glMaterialf(face, name, value)|GL_SHININESS, from 0 (wide highlight) to 128 (tight highlight).|lighting
glColorMaterial(face, mode)|Makes glColor set the material. Call it before glEnable(GL_COLOR_MATERIAL).|lighting
glGenTextures(n, ids)|Gives you n unused texture names.|textures
glBindTexture(target, id)|Makes a texture the current one.|textures
glTexImage2D(target, level, internal, w, h, border, format, type, pixels)|Uploads an image to the current texture.|textures
gluBuild2DMipmaps(target, internal, w, h, format, type, pixels)|Uploads an image with all its smaller versions.|textures
glTexParameteri(target, name, value)|Sets filtering (GL_TEXTURE_MIN_FILTER, MAG_FILTER) and wrapping (WRAP_S, WRAP_T).|textures
glTexCoord2f(s, t)|Which point of the picture belongs to the next vertex.|textures
glTexEnvi(target, name, mode)|How texture and colour combine: GL_MODULATE, GL_REPLACE, GL_DECAL or GL_ADD.|textures
glPixelStorei(name, value)|Set GL_UNPACK_ALIGNMENT to 1 when rows are not a multiple of 4 bytes.|textures
glCopyTexImage2D(target, level, internal, x, y, w, h, border)|Copies part of the screen into the current texture.|montage
glCopyTexSubImage2D(target, level, xo, yo, x, y, w, h)|Copies the screen into a texture that already has a size. Faster than glCopyTexImage2D.|montage
glReadPixels(x, y, w, h, format, type, pixels)|Copies the screen back to your program. Slow, because the CPU waits for the GPU.|montage
glBlendFunc(src, dst)|Final colour = source x src + screen x dst. Needs GL_BLEND.|blending
glAlphaFunc(func, ref)|With GL_ALPHA_TEST, throws pixels away by alpha. Good for leaves and fences.|blending
glFogf(name, value)|Sets GL_FOG_DENSITY, GL_FOG_START or GL_FOG_END.|fog
glFogi(name, value)|Sets GL_FOG_MODE to GL_LINEAR, GL_EXP or GL_EXP2.|fog
glFogfv(name, array)|Sets GL_FOG_COLOR.|fog
glStencilFunc(func, ref, mask)|The test each pixel must pass against the stencil buffer.|shadows
glStencilOp(sfail, zfail, zpass)|What to do to the stencil value after the tests.|shadows
glColorMask(r, g, b, a)|Chooses which colour channels can be written.|shadows
glClipPlane(plane, equation)|Cuts away everything on one side of a plane.|shadows
glGenLists(n)|Reserves n display list names and returns the first.|voxels
glNewList(id, mode)|Starts recording calls into a display list.|voxels
glEndList()|Stops recording.|voxels
glCallList(id)|Replays a display list.|voxels
glVertexPointer(size, type, stride, pointer)|Points OpenGL at an array of positions.|director
glDrawArrays(mode, first, count)|Draws from the enabled arrays in order.|director
glDrawElements(mode, count, type, indices)|Draws from the enabled arrays using an index list.|director
glRectf(x1, y1, x2, y2)|Draws a flat rectangle. Handy for fades.|montage
glHint(target, mode)|Asks for GL_NICEST or GL_FASTEST. The driver may ignore it.|pipeline
glGetError()|Returns the first error since the last call, or GL_NO_ERROR.|pipeline
gluNewQuadric()|Creates the settings object that GLU shapes need. Do it once in initialize.|lighting
gluSphere(quadric, radius, slices, stacks)|Draws a sphere with normals, poles on the z axis.|lighting
gluCylinder(quadric, base, top, height, slices, stacks)|Draws a tube or cone along +z. The ends are open.|hierarchy
gluDisk(quadric, inner, outer, slices, loops)|Draws a disc or ring in the xy plane. Use it to cap a cylinder.|hierarchy
getTime()|Sandbox helper: seconds since start. In study.h it uses QueryPerformanceCounter.|easing
keyDown(key)|Sandbox helper: 1 while a key is held, such as VK_LEFT or 'A'.|easing
loadTextTexture(text, pixels, &tex, &w, &h)|Sandbox helper: draws text into a texture. study.h has the Windows version.|text
stbi_load(file, &w, &h, &n, channels)|Loads an image. In the sandbox the file "heightmap.png" (128 × 128 grey) is available.|terrain
glCreateShader(type)|Makes an empty shader: GL_VERTEX_SHADER or GL_FRAGMENT_SHADER.|shaders
glShaderSource(shader, 1, &text, NULL)|Gives the GLSL text to a shader.|shaders
glCompileShader(shader)|Compiles it. Then ask for GL_COMPILE_STATUS and read the log.|shaders
glGetShaderInfoLog(shader, size, NULL, buffer)|The error messages of the GLSL compiler.|shaders
glCreateProgram()|Makes an empty program. Attach two shaders and link it.|shaders
glAttachShader(program, shader)|Adds a compiled shader to a program.|shaders
glLinkProgram(program)|Joins the shaders. The out values of one must match the in values of the other.|shaders
glUseProgram(program)|All following draws use this program. 0 goes back to fixed-function.|shaders
glGenBuffers(n, array)|Makes n buffer names.|shaders
glBindBuffer(target, buffer)|GL_ARRAY_BUFFER for vertices, GL_ELEMENT_ARRAY_BUFFER for indices.|shaders
glBufferData(target, bytes, data, usage)|Copies bytes into graphics memory. GL_STATIC_DRAW or GL_DYNAMIC_DRAW.|shaders
glBufferSubData(target, offset, bytes, data)|Replaces a part of a buffer.|instancing
glGenVertexArrays(n, array)|Makes vertex array objects. They remember the layout of the attributes.|shaders
glBindVertexArray(vao)|Records or restores a vertex layout.|shaders
glVertexAttribPointer(index, size, type, normalized, stride, offset)|Explains where an attribute lies in the bound buffer.|shaders
glEnableVertexAttribArray(index)|Switches an attribute on. Forgetting it gives a constant value.|shaders
glVertexAttribDivisor(index, divisor)|1: the attribute moves on once for each instance.|instancing
glDrawArraysInstanced(mode, first, count, instances)|Draws the same vertices many times in one call.|instancing
glDrawElementsInstanced(mode, count, type, indices, instances)|The same with an index buffer.|instancing
glGetUniformLocation(program, name)|The number of a uniform, or -1. Ask once and keep it.|uniforms
glUniform1f(location, v)|Sets a float uniform of the program in use.|uniforms
glUniform1i(location, v)|Sets an int, a bool, or the texture unit of a sampler.|uniforms
glUniform3f(location, x, y, z)|Sets a vec3 uniform.|uniforms
glUniformMatrix4fv(location, count, transpose, array)|Sets a mat4. Use GL_FALSE when it is stored column by column.|uniforms
glActiveTexture(unit)|Chooses the texture unit for the next glBindTexture: GL_TEXTURE0, GL_TEXTURE1, ...|framebuffer
glGenFramebuffers(n, array)|Makes framebuffer objects.|framebuffer
glBindFramebuffer(target, fbo)|Draw into this one from now on. 0 is the window.|framebuffer
glFramebufferTexture2D(target, attachment, textureTarget, texture, level)|Lets the framebuffer draw into a texture.|framebuffer
glCheckFramebufferStatus(target)|GL_FRAMEBUFFER_COMPLETE if it can be used.|framebuffer
glGenRenderbuffers(n, array)|Makes buffers that can be drawn into but not read in a shader. Good for depth.|framebuffer
glRenderbufferStorage(target, format, w, h)|Gives a renderbuffer its size and format.|framebuffer
glFramebufferRenderbuffer(target, attachment, renderTarget, buffer)|Attaches a renderbuffer, usually as depth.|framebuffer
glDrawBuffers(n, array)|Chooses the colour attachments that the fragment shader writes to.|shadowmap
ImGui::Begin(name)|Opens a window. Always call End, even if it returns false.|editorui
ImGui::Text(format, ...)|One line of text, with the same format as printf.|editorui
ImGui::Button(label)|Draws a button. True in the frame in which it was clicked.|editorui
ImGui::Checkbox(label, &value)|True when the value was changed.|editorui
ImGui::SliderFloat(label, &value, min, max)|A slider that writes into your variable.|editorui
ImGui::DragFloat3(label, &value.x, speed)|Three numbers you change by dragging. Good for positions.|editorui
ImGui::ColorEdit3(label, &color.x)|Edits an RGB colour from 0 to 1.|editorui
ImGui::Selectable(label, selected)|One row of a list. True when it was clicked.|editorui
ImGui::TreeNode(label)|An entry that opens and closes. Call TreePop if it returned true.|editorui
ImGui::CollapsingHeader(label)|A heading that hides what follows. Good for components.|editorui
ImGui::PushID(id)|Makes the labels that follow unique. Close with PopID.|editorui
qsort(array, count, size, compare)|The sort of the C library. compare returns less than 0, 0 or more than 0.|sorting
`.trim().split('\n');
const docs = {};
for (const l of raw) { const [sig, text, lesson] = l.split('|'); docs[sig.slice(0, sig.indexOf('('))] = { sig, text, lesson }; }
return docs;
})();
