/* lessons4.js - data structures and algorithms */
(function (G) {
const r = String.raw, add = (part, l) => G.DSLessons.push(Object.assign({ part, shots: [] }, l));

/* ================= DATA STRUCTURES ================= */
add('data', { id: 'complexity', title: 'Counting work: Big O', short: 'Big O',
algos: 'Growth rates, worst case, amortised cost', use: 'Choosing between two ways before you write either',
lede: 'Big O tells you what happens to the work when the data grows. It is how you know that a loop is fine for 100 trees and a disaster for 10,000.',
idea: r`<p>Do not count seconds. Seconds depend on the computer. Count the <b>step that repeats most</b>, and ask how that count grows with the number of items, $n$.</p>
<ul><li><b>O(1)</b>: the same work for any size. Reading <code>a[i]</code>.</li><li><b>O(log n)</b>: one more step each time the data doubles. Binary search.</li><li><b>O(n)</b>: look at each item once. Drawing all objects.</li><li><b>O(n log n)</b>: the best general sorting.</li><li><b>O(n²)</b>: each item with each other item. Simple collision tests.</li></ul>
<p>Constants are dropped. $3n + 20$ and $n$ are both O(n), because at large sizes only the shape of the curve matters. Constants still matter in practice: for 20 items, a simple loop over an array beats almost every clever structure.</p>
<p><b>Amortised</b> means averaged over many calls. Pushing into a vector is usually one step and now and then a large copy. Over many pushes the average stays constant.</p>`,
maths: r`<p>The pair loop runs its inner part this many times:</p>$$(n-1) + (n-2) + ... + 1 = \frac{n(n-1)}{2}$$
<p>For halving, ask how often $n$ can be divided by 2 until 1 is left:</p>$$\frac{n}{2^k} = 1 \quad \text{so} \quad k = \log_2 n$$
<div class="worked"><p><b>Worked example.</b> A frame at 60 fps has 16.7 ms. One simple step costs about 10 ns, so you can afford about 1.67 million steps.</p><p>One pass over $n$ objects: $n$ up to 1,670,000.</p><p>All pairs: $n^2/2 = 1.67 \cdot 10^6$ gives $n \approx 1{,}800$.</p><p>Binary search in a million items: $\log_2 10^6 \approx 20$ steps.</p></div>`,
code: r`<p>Read the loops from the outside in and multiply:</p><c>
for (int i = 0; i < n; i++)            // n times
    for (int j = i + 1; j < n; j++)    // about n / 2 times on average
        test(a[i], a[j]);              // so n * n / 2: O(n^2)

for (int size = n; size > 1; size /= 2)   // log n times
    work();

for (Object& o : objects)              // n times
    find(names, o.name);               // a hidden loop! O(n) inside O(n) is O(n^2)
</c><p>The third one is the trap. The function call looks like one step, but it contains a loop.</p>`,
tryit: r`<ol><li>Run it and compare the columns. When n grows 10 times, linear grows 10 times, pairs about 100 times, and binary adds 3 or 4.</li><li>Change the search from <code>-1</code> to <code>0</code>. Linear search now finds it at once. That is the best case, and it tells you little.</li><li>Raise the limit to 3000 and watch how long the pairs take.</li></ol>`,
bugs: [['Fast in the test, slow in the real scene', 'You tested with 10 objects. An O(n²) loop hides at that size. Test with the largest scene you plan to have.'], ['Slower after the clever change', 'For small n, constants win. An array of 30 items that sits together in memory is faster than a tree.'], ['A loop you did not see', '<code>strlen</code>, <code>std::find</code> and <code>erase</code> all loop inside. <code>for (i = 0; i &lt; strlen(s); i++)</code> is O(n²).']],
engine: r`<p>The Profiler tab shows <b>Pairs tested</b>. The physics finds possible contacts with a grid, so 60 balls need about 480 tests. All pairs would need 1,770.</p>`,
quiz: [['A function does 5n² + 100n + 7 steps. Which Big O?', ['O(n)', 'O(n²)', 'O(5n²)'], 1, 'Only the fastest growing part counts, without its constant.'], ['The data doubles. How does an O(log n) search change?', ['It takes one more step', 'It takes twice as long', 'It takes four times as long'], 0, 'One more halving is enough.'], ['Why is pushing to a vector called amortised O(1)?', ['It never copies', 'Copies are rare enough that the average stays constant', 'The compiler removes the copy'], 1, 'With doubling, n pushes copy fewer than 2n items in total.']],
practice: [['What is the cost of checking each of n players against each of m bullets?', 'O(n · m). It is only n² when both lists have the same size.'], ['A loop halves i each round, and inside it a second loop runs i times. Total?', 'n + n/2 + n/4 + ... is less than 2n, so O(n), not O(n log n).']],
sample: 'complexity' });

add('data', { id: 'dynarray', title: 'Dynamic arrays: how std::vector works', short: 'Dynamic arrays',
algos: 'Doubling growth, swap and pop, cache lines', use: 'Every list in a game: meshes, particles, objects',
lede: 'The array is the most useful structure there is. A vector is an array that moves to a larger home when it is full. Write one once and you will never misuse it again.',
idea: r`<p>A dynamic array has three parts: a pointer to the <b>data</b>, the <b>size</b> (how many are used) and the <b>capacity</b> (how many fit). When size reaches capacity, it asks for a larger block, copies everything and frees the old one.</p>
<p>The trick is to <b>double</b> the capacity. If you grew by 10 each time, filling a large array would copy again and again.</p>
<p>Arrays are fast for a second reason: the processor reads memory in <b>cache lines</b> of 64 bytes. When you touch item 0, items 1, 2 and 3 usually come along for free. A walk through an array is the fastest loop a computer can do.</p>
<p>Removing from the middle has two forms. Keep the order and move everything behind it, or let the last item fill the hole. The second is O(1), and for particles or bullets nobody cares about the order.</p>`,
maths: r`<p>Start at capacity 1 and double. Copies for $n$ pushes:</p>$$1 + 2 + 4 + ... + \frac{n}{2} \lt n$$
<p>So on average there is less than one copy for each push. Growing by a fixed step $s$ instead costs</p>$$s + 2s + 3s + ... \approx \frac{n^2}{2s}$$
<div class="worked"><p><b>Worked example.</b> 10,000 pushes.</p><p>Doubling: fewer than 16,384 copies.</p><p>Growing by 10: about $10000^2 / 20 = 5{,}000{,}000$ copies.</p></div>
<p>The address of item $i$ is one multiplication and one addition, which is why access is O(1):</p>$$address = start + i \cdot sizeof(T)$$`,
code: r`<c>
std::vector<Vertex> v;
v.reserve(36);                      // you know the size: no copies at all
for (...) v.push_back(corner);

glBufferData(GL_ARRAY_BUFFER, v.size() * sizeof(Vertex), v.data(), GL_STATIC_DRAW);

bullets[i] = bullets.back();        // remove i without keeping the order
bullets.pop_back();
</c><p><code>resize(n)</code> makes n items. <code>reserve(n)</code> only makes room, and the size stays the same. Mixing them up is the most common mistake.</p>`,
tryit: r`<ol><li>Change <code>capacity * 2</code> to <code>capacity + 4</code> and read the number of copies.</li><li>Keep a pointer <code>float* p = &amp;a->data[0];</code> before the loop and print <code>*p</code> after it. The IDE tells you that the memory was freed.</li><li>Write <code>insert(int at, float value)</code>. Start from the back.</li></ol>`,
bugs: [['Crash or garbage after push_back', 'A pointer, reference or iterator into the vector was kept while it grew. The old block is gone. Keep the index instead.'], ['Half of the array is zero', 'You called <code>resize(n)</code> and then <code>push_back</code> n times. The new items came after the n empty ones. Use <code>reserve</code>.'], ['An item is skipped while removing', 'After swap and pop, index i holds a new item. Do not increase i, or loop backwards.']],
engine: r`<p>Component pools in <code>scene.h</code> are vectors with swap and pop. Because their items can move, the engine never stores a pointer to a component. It stores an entity handle and asks again.</p>`,
quiz: [['A vector has size 8 and capacity 8. What does push_back do?', ['Writes after the end', 'Gets a larger block, copies, then adds', 'Returns an error'], 1, 'That is why old pointers become invalid.'], ['What is special about v.reserve(100)?', ['size() becomes 100', 'Nothing can be added beyond 100', 'Room for 100, size() unchanged'], 2, 'Reading v[0] after it is still an error.'], ['Why swap and pop for particles?', ['Removal costs the same for any size', 'It keeps the order', 'It saves memory'], 0, 'One copy instead of moving everything behind.']],
practice: [['Remove every negative number from a vector in one pass, keeping the order.', 'Keep a write position w = 0. For each item that stays, <code>v[w++] = v[i]</code>. At the end <code>v.resize(w)</code>. It is O(n), while erase in a loop is O(n²).'], ['sizeof(Vertex) is 24. How many vertices does one 64-byte cache line hold?', 'Two whole ones, 2.67 on average.']],
sample: 'dynarray' });

add('data', { id: 'linkedlist', title: 'Linked lists and free lists', short: 'Linked lists',
algos: 'Pointers to pointers, reversal, free list', use: 'Pools of bullets, memory allocators, undo chains',
lede: 'A list is a chain of nodes that each know the next one. It is the best exercise for pointers. Inside game engines it lives on in one clever form: the free list.',
idea: r`<p>Each <b>node</b> holds a value and the address of the next node. The last one holds <code>nullptr</code>. The list itself is only the address of the first node.</p>
<p>Adding at the front is O(1): point the new node at the old first one, then move the head. Finding the 500th item means following 500 pointers, and each jump may go somewhere else in memory. That is slow for the cache, so games rarely use lists for data they loop over.</p>
<p>The <b>free list</b> is different. Take an array of slots. Every empty slot has no useful data, so use it to store the index of the next empty slot. Now "give me an empty slot" and "this slot is empty again" are both two assignments, and nothing is ever searched.</p>`,
maths: r`<p>Cost compared with an array, for $n$ items:</p>
<table><tr><th></th><th>Array</th><th>List</th></tr><tr><td>Read item $i$</td><td>O(1)</td><td>O(n)</td></tr><tr><td>Insert at the front</td><td>O(n)</td><td>O(1)</td></tr><tr><td>Remove, when you hold the link</td><td>O(n), or O(1) with a swap</td><td>O(1)</td></tr></table>
<p>Memory for each item, with a 4-byte value and 8-byte pointers: the array needs 4 bytes. A node needs $4 + 4 + 8 = 16$ bytes, because the pointer must start at a multiple of 8.</p>
<div class="worked"><p><b>Worked example.</b> A cache miss costs about 100 ns and a hit about 1 ns.</p><p>10,000 list nodes spread over memory: up to 1 ms. The same 10,000 integers in an array: $10000 \cdot 4 / 64 = 625$ cache lines, and the processor fetches them ahead of time. Well under 0.1 ms.</p></div>`,
code: r`<p>The elegant way to remove is a <b>pointer to the link</b>. It makes the first node an ordinary case:</p><c>
void removeValue(Node*& head, int value)
{
    for (Node** link = &head; *link; link = &(*link)->next)
        if ((*link)->value == value)
        {
            Node* dead = *link;
            *link = dead->next;     // works for the head and for any other node
            delete dead;
            return;
        }
}
</c><p><code>link</code> is the address of the pointer that leads to the current node. It is either <code>&amp;head</code> or the <code>next</code> field of the node before.</p>`,
tryit: r`<ol><li>Step through <code>reverse</code> on paper with three nodes before you run it.</li><li>Remove the line <code>list.clear();</code>. The last console line shows that the heap still holds nodes: a memory leak.</li><li>Change <code>SLOTS</code> to 2. The third spawn returns -1, and the program must handle it.</li></ol>`,
bugs: [['The rest of the list disappears', 'You changed <code>next</code> before saving it. Save the old value first.'], ['Crash at the end of the loop', 'You read <code>n-&gt;next</code> after <code>delete n</code>. Take the next pointer, then delete.'], ['The same bullet is used twice', 'A slot was put into the free list two times. Check that it is alive before freeing it.']],
engine: r`<p>The scene keeps empty entity slots and reuses the last one first. Destroying an entity raises the generation number of its slot, so an old handle is recognised. See <code>Scene::create</code> in <code>scene.cpp</code>.</p>`,
quiz: [['Why are lists slow to loop over?', ['Each node can be far away in memory', 'Pointers are larger than integers', 'They need recursion'], 0, 'The processor waits for memory at almost every step.'], ['Where does a free list store its links?', ['In a second array', 'Inside the empty slots', 'In the pointer of the owner'], 1, 'The empty slots have space that nobody uses.'], ['What does Node** link point to?', ['The value of a node', 'The previous node', 'The pointer that leads to the current node'], 2, 'That is why head needs no special case.']],
practice: [['Find the middle of a list in one pass.', 'Move one pointer by one node and another by two. When the fast one reaches the end, the slow one is in the middle.'], ['How do you find out whether a list has a loop in it?', 'The same two pointers. If the fast one ever meets the slow one again, there is a loop.']],
sample: 'linkedlist' });

add('data', { id: 'stackqueue', title: 'Stacks, queues and ring buffers', short: 'Stacks and queues',
algos: 'LIFO, FIFO, wrap-around index', use: 'Matrix stack, undo, input events, logs',
lede: 'A stack gives back the newest item, a queue gives back the oldest. You already use a stack in every frame: glPushMatrix.',
idea: r`<p>A <b>stack</b> is a pile of plates. Push on top, pop from the top. Anything nested is a stack: function calls, brackets, matrices of parent and child, undo steps.</p>
<p>A <b>queue</b> is a line of people. Join at the end, leave at the front. Anything that must stay in order is a queue: input events, tasks, network messages, breadth-first search.</p>
<p>Removing from the front of an array moves everything, so a queue uses a trick: the <b>ring buffer</b>. Let the start move instead of the data. When an index reaches the end of the array, it goes back to 0. A ring with a fixed size never allocates memory and is the standard for audio, logs and frame-time graphs.</p>`,
maths: r`<p>With capacity $N$, first index $f$ and count $c$:</p>$$push: \; a[(f + c) \bmod N] = x, \; c = c + 1$$ $$pop: \; x = a[f], \; f = (f + 1) \bmod N, \; c = c - 1$$
<p>If $N$ is a power of two, the remainder is a single AND:</p>$$i \bmod N = i \; \& \; (N - 1)$$
<div class="worked"><p><b>Worked example.</b> $N = 4$, $f = 3$, $c = 2$.</p><p>The items are at places 3 and $(3 + 1) \bmod 4 = 0$. The next push goes to $(3 + 2) \bmod 4 = 1$.</p></div>`,
code: r`<c>
// the matrix stack that OpenGL 1 has inside, written by hand
std::vector<Mat4> stack = { identity() };

void push()            { stack.push_back(stack.back()); }   // copy the top
void pop()             { stack.pop_back(); }
void apply(Mat4 m)     { stack.back() = stack.back() * m; }
</c><p>C++ also has <code>std::stack</code>, <code>std::queue</code> and <code>std::deque</code>. Most games use a plain vector as the stack and write the ring by hand, because both are a few lines.</p>`,
tryit: r`<ol><li>Change <code>SIZE</code> to 3 and follow the output of the queue on paper.</li><li>Change the ring so that a full ring overwrites the oldest value. That is how a log keeps the last 1000 lines.</li><li>Add <code>&lt;</code> and <code>&gt;</code> to the bracket test.</li></ol>`,
bugs: [['GL_STACK_OVERFLOW', 'More <code>glPushMatrix</code> than <code>glPopMatrix</code>. The stack has 32 places and grows a little in each frame.'], ['The ring looks empty when it is full', 'First equals last in both cases. Store the count, or leave one place unused.'], ['Crash on pop', 'Pop on an empty stack. Test first. In a vector, <code>back()</code> of an empty one is undefined.']],
engine: r`<p>The Console panel is a ring of log lines (<code>core.h</code>). Undo and redo are two stacks of scene snapshots. The graph in the Profiler is a ring of the last 180 frame times.</p>`,
quiz: [['Push 1, 2, 3 on a stack and pop twice. What did you get?', ['1 then 2', '3 then 2', '3 then 1'], 1, 'The newest comes first.'], ['Capacity 8, first 6, count 3. Where does the next push go?', ['1', '9', '0'], 0, '(6 + 3) mod 8 = 1.'], ['Which structure fits keyboard events?', ['Stack', 'Queue', 'Either'], 1, 'Keys must arrive in the order in which they were pressed.']],
practice: [['Build a queue from two stacks.', 'Push on stack A. To pop, take from B. When B is empty, move all of A to B first, which turns the order around.'], ['Keep the average of the last 60 frame times without adding 60 numbers.', 'Keep a running sum. Subtract the value that the ring overwrites and add the new one.']],
sample: 'stackqueue' });

add('data', { id: 'hashmap', title: 'Hash tables: find anything by name', short: 'Hash tables',
algos: 'FNV-1a, open addressing, load factor', use: 'Textures by file name, uniforms by name, grid cells',
lede: 'A hash table turns a name into an array index. Looking up one texture among ten thousand takes about two steps.',
idea: r`<p>Arrays are fast because an index leads straight to the data. A <b>hash function</b> makes an index from anything: it mixes the letters of a name into a large number that looks random. The remainder by the table size is the slot.</p>
<p>Two names can land in the same slot. That is a <b>collision</b>, and it is normal. With <b>open addressing</b> you try the next slot until you find the name or an empty place.</p>
<p>The table must not get too full. When more than about 70% of the slots are used, the chains become long. Then make a table twice as large and insert everything again.</p>
<p>In C++ this is <code>std::unordered_map</code>. Its cousin <code>std::map</code> is a tree: slower, but it keeps the keys in order.</p>`,
maths: r`<p>FNV-1a starts at 2166136261. For each letter $c$:</p>$$h = (h \oplus c) \cdot 16777619 \bmod 2^{32}$$ $$slot = h \bmod N$$
<p>With load factor $\alpha = count / N$, a search that finds its key with linear probing looks at about this many slots:</p>$$\frac{1}{2}\left(1 + \frac{1}{1 - \alpha}\right)$$
<div class="worked"><p><b>Worked example.</b></p><p>$\alpha = 0.5$: $(1 + 2) / 2 = 1.5$ slots.</p><p>$\alpha = 0.7$: $(1 + 3.33) / 2 = 2.2$ slots.</p><p>$\alpha = 0.95$: $(1 + 20) / 2 = 10.5$ slots. This is why you grow early.</p></div>`,
code: r`<c>
#include <unordered_map>
std::unordered_map<std::string, GLuint> textures;

GLuint getTexture(const std::string& file)
{
    auto it = textures.find(file);
    if (it != textures.end())
        return it->second;                 // already loaded
    return textures[file] = loadTexture(file);
}
</c><p>The IDE does not know <code>unordered_map</code>, so the program here builds the table itself. It is about 40 lines.</p>`,
tryit: r`<ol><li>Look at the output: five keys want slot 0 or 1 after growing. Follow how they spread out.</li><li>Change the limit from <code>7</code> to <code>10</code>, so that the table may fill up completely. Compare the slots per lookup.</li><li>Return <code>text[0]</code> from <code>hashText</code>. A bad hash makes everything pile up.</li></ol>`,
bugs: [['A key is there, but find does not see it', 'You deleted an entry by marking it empty. The search stops at the gap. Use a separate mark for deleted slots.'], ['Two equal names are not found as equal', 'You compared pointers instead of text. Use <code>strcmp</code> or <code>std::string</code>.'], ['A pointer into the table is broken', 'The table grew and moved everything. Keep the key, or store handles.']],
engine: r`<p><code>assets.cpp</code> finds meshes and textures by name, so a forest of 60 trees loads <code>tree.obj</code> once. The physics hashes grid cells in the same way, from three integers instead of text.</p>`,
quiz: [['What happens with two keys in the same slot?', ['The first is lost', 'The second looks for the next free slot', 'The program stops'], 1, 'Collisions are part of the design.'], ['When should the table grow?', ['When it is completely full', 'At about 70% full', 'Each time you add'], 1, 'Search time explodes near 100%.'], ['You need all names in alphabetical order. Which one?', ['std::unordered_map', 'std::map', 'A plain array of slots'], 1, 'A hash destroys the order on purpose.']],
practice: [['Make a hash for a 3D grid cell (x, y, z).', '<code>(x * 73856093) ^ (y * 19349663) ^ (z * 83492791)</code>. The large primes keep neighbouring cells apart.'], ['Count how often each word appears in a text.', 'One pass: <code>count[word]++</code> with a hash map. O(n) for the whole text.']],
sample: 'hashmap' });

add('data', { id: 'tree', title: 'Trees: search, order and balance', short: 'Trees',
algos: 'Binary search tree, traversals, height', use: 'Scene hierarchies, BVH, menus, compilers',
lede: 'A tree splits the data at every step. If both sides are equally large, twenty steps are enough for a million items. If they are not, the tree is only a slow list.',
idea: r`<p>In a <b>binary search tree</b> each node has a key. Smaller keys are on the left, larger ones on the right. To search, compare and go to one side. The other side is thrown away.</p>
<p>The <b>height</b> decides everything. Insert keys in random order and the tree is bushy. Insert 1, 2, 3, 4 and every node goes to the right. Real libraries use trees that repair themselves, such as red-black trees. Here you can press <b>balance</b> and rebuild it from the sorted keys.</p>
<p>Trees are walked with <b>recursion</b>. The place where you handle the node gives the walk its name:</p><ul><li><b>Pre-order</b>: me, then children. Drawing a hierarchy: the parent's matrix must exist first.</li><li><b>In-order</b>: left, me, right. Gives the keys sorted.</li><li><b>Post-order</b>: children, then me. Deleting: free the children before the parent.</li></ul>`,
maths: r`<p>A full tree of height $h$ holds</p>$$1 + 2 + 4 + ... + 2^{h-1} = 2^h - 1$$
<p>nodes, so a balanced tree with $n$ nodes has height</p>$$h = \lceil \log_2(n + 1) \rceil$$
<div class="worked"><p><b>Worked example.</b> $n = 1000$ keys.</p><p>Balanced: $\log_2 1001 = 9.97$, so height 10.</p><p>Random order: about $2 \ln n \approx 14$ steps for an average search.</p><p>Sorted order: height 1000.</p></div>`,
code: r`<c>
Node* search(Node* n, int key)
{
    while (n && n->key != key)
        n = key < n->key ? n->left : n->right;
    return n;                        // nullptr if it is not there
}
void draw(Node* n)                   // pre-order, as in a scene
{
    push(); apply(n->local);
    drawMesh(n);
    for (Node* child : n->children) draw(child);
    pop();
}
</c><p>Removing a node with two children needs a trick: copy the next larger key into it. That is the leftmost node of its right side. Then remove that one, which has at most one child.</p>`,
tryit: r`<ol><li>Press <b>add 1 2 3 4 5 6 7</b> and watch the left side become a chain. Read the height. Then press <b>balance</b>.</li><li>Erase 50, the root. Which key takes its place, and why that one?</li><li>Find 43 and count the steps. Compare with a list of all keys.</li></ol>`,
bugs: [['Stack overflow', 'The recursion has no stop for <code>nullptr</code>, or the tree is a chain of 100,000 nodes.'], ['A part of the tree is lost after insert', 'The result of the recursive call was not stored: <code>n-&gt;left = insert(n-&gt;left, key)</code>.'], ['The tree is as slow as a list', 'The keys came in sorted order. Shuffle them, balance, or use <code>std::map</code>.']],
engine: r`<p>The Hierarchy panel is a tree walked in pre-order, and <code>Scene::updateWorld</code> walks the same tree to multiply matrices. Deleting an object deletes its children first.</p>`,
quiz: [['Which walk visits a search tree in sorted order?', ['Pre-order', 'In-order', 'Post-order'], 1, 'All smaller keys are on the left, so left first, then me.'], ['Which walk do you use to free the memory?', ['Pre-order', 'In-order', 'Post-order'], 2, 'After deleting the parent you could not reach the children.'], ['How high is a balanced tree with 127 nodes?', ['7', '64', '127'], 0, '2⁷ − 1 = 127.']],
practice: [['Write a function that counts the nodes.', '<code>int count(Node* n) { return n ? 1 + count(n-&gt;left) + count(n-&gt;right) : 0; }</code>'], ['How do you check that a tree is a valid search tree?', 'Pass down a lower and an upper limit. Each key must lie between them. Comparing only with the direct children is not enough.']],
sample: 'tree' });

add('data', { id: 'heap', title: 'Heaps and priority queues', short: 'Priority queues',
algos: 'Binary heap in an array, sift up and down', use: 'Timed events, A*, streaming the nearest chunk',
lede: 'Sometimes you do not need everything sorted. You only need the smallest one, now, again and again. A heap does exactly that.',
idea: r`<p>A <b>binary heap</b> is a tree with one rule: no parent is larger than its children. So the smallest item is always at the top. Left and right children have no order between them, and that is why it is cheaper than sorting.</p>
<p>It needs no pointers. Write the tree row by row into an array, and the children of place $i$ are at $2i + 1$ and $2i + 2$.</p>
<ul><li><b>Push</b>: put the item at the end and let it rise while it is smaller than its parent.</li><li><b>Pop</b>: take the top, put the last item there, and let it sink towards the smaller child.</li></ul>
<p>Each move goes up or down one path, so both cost O(log n).</p>`,
maths: r`$$parent(i) = \left\lfloor \frac{i - 1}{2} \right\rfloor, \quad left(i) = 2i + 1, \quad right(i) = 2i + 2$$
<p>Compared with other ways, for $n$ waiting items:</p>
<table><tr><th></th><th>Push</th><th>Pop the smallest</th></tr><tr><td>Unsorted array</td><td>O(1)</td><td>O(n)</td></tr><tr><td>Sorted array</td><td>O(n)</td><td>O(1)</td></tr><tr><td>Heap</td><td>O(log n)</td><td>O(log n)</td></tr></table>
<div class="worked"><p><b>Worked example.</b> Array: 2, 5, 3, 9, 6. Push 1.</p><p>It lands at place 5. Its parent is at $(5-1)/2 = 2$, value 3. Swap. Now at place 2, parent at place 0, value 2. Swap.</p><p>Result: 1, 5, 2, 9, 6, 3. Two swaps.</p></div>`,
code: r`<c>
#include <queue>
// std::priority_queue gives the LARGEST first. For the smallest, turn the comparison around:
std::priority_queue<float, std::vector<float>, std::greater<float>> events;

events.push(3.0f);
while (!events.empty() && events.top() <= now)
{
    run(events.top());
    events.pop();
}
</c><p>The loop looks only at the top. With ten thousand waiting events, a frame in which nothing happens costs one comparison.</p>`,
tryit: r`<ol><li>Print the array after each push and draw it as a tree.</li><li>Turn both comparisons around. Now the latest event comes first.</li><li>Let <b>spawn enemy again</b> push itself once more, until t is 9. Events that create events are how many games schedule things.</li></ol>`,
bugs: [['The order is wrong after pop', 'You swapped with the first child that is smaller. It must be the smaller of both children.'], ['Items with the same priority change places', 'A heap is not stable. Add a counter and compare it when the priorities are equal.'], ['You changed a priority and the heap broke', 'The item must move. The easy way is to push it again and ignore the old entry when it comes out, as A* does.']],
engine: r`<p>The renderer sorts its whole draw list, because it needs all of it. A heap is the better tool when you only take the first few, such as the 16 most important lights out of hundreds.</p>`,
quiz: [['Where is the smallest item of a min-heap?', ['At place 0', 'At the last place', 'It must be searched'], 0, 'Every path upwards only gets smaller.'], ['What are the children of place 3?', ['4 and 5', '6 and 7', '7 and 8'], 2, '2 · 3 + 1 and 2 · 3 + 2.'], ['Is the array of a heap sorted?', ['Yes', 'No, only each parent and child are in order', 'Only the first half'], 1, 'For example 1, 5, 2 is a valid heap.']],
practice: [['Find the 10 largest of a million numbers without sorting all.', 'Keep a min-heap of 10. For each number, if it is larger than the top, pop and push. O(n log 10).'], ['Build a heap from n unordered items faster than n pushes.', 'Sink every item from the middle down to place 0. It is O(n), because most items are near the bottom and sink only a little.']],
sample: 'heap' });

/* ================= ALGORITHMS ================= */
add('algo', { id: 'searching', title: 'Binary search, and what else it finds', short: 'Binary search',
algos: 'Lower bound, keyframe lookup, search on the answer', use: 'Animation keys, level of detail, solving for a value',
lede: 'Open a dictionary in the middle and throw away half. This small idea finds keyframes, sorts draw calls into groups and solves equations that you cannot solve by hand.',
idea: r`<p>The data must be <b>sorted</b>. Look at the middle. If it is too small, the answer is on the right, otherwise on the left. Each look halves what is left.</p>
<p>The version worth learning is the <b>lower bound</b>: the first position whose value is not smaller than the one you want. It also answers "where would I insert this?" and "how many are smaller?".</p>
<p>The idea is larger than arrays. Whenever a question has the answers <i>no, no, no, yes, yes, yes</i> along a line, you can search for the switch. What is the smallest launch speed that reaches the target? What is the largest shadow resolution that still runs at 60 fps?</p>`,
maths: r`<p>After $k$ looks, $n / 2^k$ items remain. So</p>$$k = \lceil \log_2 n \rceil$$
<p>For a number between $a$ and $b$ with error $e$:</p>$$k = \log_2 \frac{b - a}{e}$$
<div class="worked"><p><b>Worked example.</b> Keyframes at 0, 2, 3, 6 seconds, time 4.5.</p><p>low = 0, high = 3. Middle 1: key 2 ≤ 4.5, so low = 1. Middle 2: key 3 ≤ 4.5, so low = 2. They are neighbours, stop.</p><p>Blend factor: $(4.5 - 3) / (6 - 3) = 0.5$.</p></div>`,
code: r`<c>
#include <algorithm>
auto it = std::lower_bound(keys.begin(), keys.end(), t,
                           [](const Key& k, float t) { return k.time < t; });
int next = (int)(it - keys.begin());
</c><p>In your own version, always decide what <code>low</code> and <code>high</code> mean and keep it true in each round. In <code>lowerBound</code> the rule is: everything before <code>low</code> is too small, and everything from <code>high</code> on is large enough.</p>`,
tryit: r`<ol><li>Search for 0 and for 9. Check both ends, because that is where binary searches break.</li><li>Change <code>&lt;</code> to <code>&lt;=</code> in <code>lowerBound</code>. You get the upper bound: the first value that is larger. The difference of both is how often a value appears.</li><li>Find the speed for 120 m, and lower the number of rounds to 10. How exact is it now?</li></ol>`,
bugs: [['It never stops', '<code>low = middle</code> with two items left does not move. Use <code>low = middle + 1</code>, or stop when they are neighbours.'], ['Wrong results now and then', 'The array is not sorted, or it is sorted by another rule than the one you compare with.'], ['Negative middle for huge arrays', '<code>(low + high) / 2</code> overflowed. Write <code>low + (high - low) / 2</code>.']],
engine: r`<p>The renderer sorts draw items by mesh and material, so equal ones lie next to each other and become one instanced call. Finding such groups in a sorted list is the same idea as a lower and an upper bound.</p>`,
quiz: [['How many looks for 1,000,000 sorted items?', ['About 20', 'About 1,000', 'About 500,000'], 0, '2²⁰ is a little over a million.'], ['lowerBound of 4 in {1, 3, 7, 9}?', ['1', '2', '3'], 1, '7 at place 2 is the first value that is not smaller than 4.'], ['When can you search an answer by halving?', ['When the answers are whole numbers', 'When the test changes from no to yes only once', 'Always'], 1, 'With several switches you could throw away the right half.']],
practice: [['Compute the square root of 10 with binary search.', 'low = 0, high = 10. If m · m &lt; 10 then low = m, else high = m. After 30 rounds you have about 8 correct digits.'], ['Time always moves forward in your animation. Can you avoid the search?', 'Yes. Remember the last key and look whether the next one is reached. That is O(1) for each frame. Search only after a jump.']],
sample: 'searching' });

add('algo', { id: 'sorting', title: 'Sorting: six ways, and when to use them', short: 'Sorting',
algos: 'Insertion, merge, quick, heap sort, stability', use: 'Transparent objects back to front, draw call batches',
lede: 'Transparent things must be drawn from back to front, and draw calls should be grouped by material. Both are sorting. Watch six algorithms do the same job.',
idea: r`<p>The simple ones compare neighbours and take O(n²):</p><ul><li><b>Bubble</b>: swap neighbours until nothing moves. For learning only.</li><li><b>Selection</b>: find the smallest, put it first, repeat. Few writes.</li><li><b>Insertion</b>: take the next item and slide it into place, like a hand of cards. On data that is <b>almost sorted</b> it is nearly O(n), and from one frame to the next your particles are almost sorted.</li></ul>
<p>The fast ones divide the problem and take O(n log n):</p><ul><li><b>Merge</b>: sort both halves, then zip them together. Stable, needs a second array.</li><li><b>Quick</b>: choose a pivot, put small ones left and large ones right, repeat on both sides. Fastest in practice, in place.</li><li><b>Heap</b>: build a heap and pop the largest again and again. Never worse than O(n log n).</li></ul>
<p>A sort is <b>stable</b> when equal items keep their order. If you sort by depth and then by material with a stable sort, items of one material are still sorted by depth.</p>`,
maths: r`<p>Divide and conquer splits $n$ items into two halves and needs $n$ steps to join them:</p>$$T(n) = 2 \, T\left(\frac{n}{2}\right) + n \quad \Rightarrow \quad T(n) = n \log_2 n$$
<p>There are $\log_2 n$ levels, and each level touches all $n$ items once.</p>
<div class="worked"><p><b>Worked example.</b> $n = 48$, as in the program.</p><p>Bubble: up to $48 \cdot 47 / 2 = 1128$ compares.</p><p>Merge: at most $48 \cdot \log_2 48 \approx 268$.</p><p>For $n = 10000$: 50 million against 133 thousand.</p></div>`,
code: r`<c>
#include <algorithm>
std::sort(items.begin(), items.end(),
          [](const Item& a, const Item& b) { return a.depth > b.depth; });   // far first

// Sort small keys, not large objects. One 64-bit key can hold everything:
uint64_t key = (uint64_t)material << 32 | (uint64_t)mesh << 16 | depthBits;
</c><p>In real code use <code>std::sort</code>, or <code>std::stable_sort</code> when the order of equal items matters. The comparison must be strict: use <code>&lt;</code>, never <code>&lt;=</code>.</p>`,
tryit: r`<ol><li>Run each one at speed 1. You will recognise every algorithm by its pattern.</li><li>Compare the number of compares and writes of <b>selection</b> and <b>insertion</b>.</li><li>In <code>restart</code>, shuffle only 4 times instead of N. Insertion sort now beats them all.</li></ol>`,
bugs: [['Crash inside std::sort', 'The comparison says a &lt; b and b &lt; a for the same pair. Usually it is <code>&lt;=</code>, or a NaN in the data.'], ['Glass flickers', 'Two panes have almost the same depth and change places each frame. Sort by the centre of the object and add its index as a second key.'], ['Quick sort is very slow on sorted data', 'The pivot is always the first item. Take the middle one, or a random one.']],
engine: r`<p><code>renderer.cpp</code> gives each visible object a key made of mesh and texture and sorts the list. Objects with the same key become one instanced draw call. The sample scene draws about 75 objects with about 20 calls.</p>`,
quiz: [['Particles moved a little since the last frame. Which sort is a good choice?', ['Heap sort', 'Insertion sort', 'Selection sort'], 1, 'On almost sorted data it needs only a few steps.'], ['What does stable mean?', ['It never fails', 'Equal items keep their order', 'It uses no extra memory'], 1, 'Important when you sort by two things in two passes.'], ['Why does merge sort need n log n steps?', ['log n levels with n steps each', 'n levels with log n steps', 'It sorts twice'], 0, 'Halving gives log n levels.']],
practice: [['Sort a million pixels by brightness, 0 to 255, in O(n).', 'Counting sort. Count how many there are of each value, then write them out in order. No comparison at all.'], ['Why not sort transparent triangles with the depth buffer?', 'The depth buffer keeps only the nearest one. Blending needs all of them, in order.']],
sample: 'sorting' });

add('algo', { id: 'recursion', title: 'Recursion, dynamic programming, backtracking', short: 'Recursion and DP',
algos: 'Call stack, memo table, knapsack, N queens', use: 'Scene trees, fractals, puzzles, planning',
lede: 'Solve a problem by solving a smaller one of the same kind. Then learn to never solve the same small one twice.',
idea: r`<p>A recursive function needs two things: a <b>base case</b> that answers at once, and a step that gets <b>closer</b> to it. Each call has its own local variables on the call stack.</p>
<p>The plain Fibonacci function works out the same values again and again. <code>fib(22)</code> makes 57,313 calls. Store each answer in a table, and 43 calls are enough. That is <b>dynamic programming</b>: recursion plus memory. It works when the same small problems come back.</p>
<p>You can also fill the table from the small end without any recursion. The knapsack in the program does that: for each item and each weight, is it better with the item or without it?</p>
<p><b>Backtracking</b> tries a choice, goes deeper, and takes the choice back when it fails. Sudoku, mazes and placing rooms in a level all work this way.</p>`,
maths: r`$$fib(n) = fib(n-1) + fib(n-2), \quad fib(0) = 0, \; fib(1) = 1$$
<p>Without a table the number of calls grows like $1.618^n$. With a table it is $2n - 1$.</p>
<p>Knapsack, where item $i$ has weight $w_i$ and value $v_i$:</p>$$best(i, W) = max(best(i-1, W), \; best(i-1, W - w_i) + v_i)$$
<div class="worked"><p><b>Worked example.</b> Bag of 10. Sword 5 kg, value 10. Shield 4 kg, 40. Potion 6 kg, 30. Map 3 kg, 50.</p><p>Map and shield: 7 kg, value 90. Map and potion: 9 kg, value 80. All pairs with the sword are worth less, and any three are too heavy. Best: 90.</p></div>`,
code: r`<c>
// fractal tree: recursion that you can see
void branch(int depth, float length)
{
    if (depth == 0) return;                 // base case
    drawLine(length);
    glTranslatef(0, length, 0);
    for (float angle : { -25.0f, 25.0f })
    {
        glPushMatrix();
        glRotatef(angle, 0, 0, 1);
        branch(depth - 1, length * 0.7f);   // smaller problem
        glPopMatrix();
    }
}
</c>`,
tryit: r`<ol><li>Change 22 to 26. Multiply the calls by $1.618^4 \approx 6.9$ and check.</li><li>Change the loop in <code>pack</code> to run upwards. Now each item can be used many times: the bag fills with three maps.</li><li>Place 8 queens instead of 6. There are 92 solutions.</li></ol>`,
bugs: [['Stack overflow', 'The base case is missing, or the step does not get closer to it. Each call takes stack space, and Windows gives you 1 MB.'], ['The memo gives wrong answers', 'The table was not cleared, or the answer depends on something that is not part of the index.'], ['Backtracking leaves rubbish behind', 'The choice was not taken back before trying the next one.']],
engine: r`<p>Duplicating an object and saving a prefab both start with a small recursive function that collects an object and everything below it (<code>scene.cpp</code>). Trees of objects and recursion belong together.</p>`,
quiz: [['What must every recursive function have?', ['A loop', 'A base case', 'A global variable'], 1, 'Without it the calls never end.'], ['When does a memo table help?', ['When the same small problem appears many times', 'When the recursion is deep', 'Always'], 0, 'If every call is different, the table is never read.'], ['Why does the knapsack loop run downwards?', ['It is faster', 'So each item is counted once', 'To avoid negative weights'], 1, 'Upwards, best[w − weight] could already contain this item.']],
practice: [['How many ways can you climb n stairs with steps of 1 or 2?', 'ways(n) = ways(n−1) + ways(n−2). It is Fibonacci.'], ['Write flood fill without recursion.', 'Use your own stack: push the first cell. While it is not empty, pop one, fill it, push its neighbours that need filling.']],
sample: 'recursion' });

add('algo', { id: 'graph', title: 'Graphs: breadth first and depth first', short: 'Graph search',
algos: 'BFS, DFS, flood fill, parent links', use: 'Level connectivity, flood fill, dependency order',
lede: 'Rooms with doors, tiles with neighbours, tasks that need other tasks: all are graphs. Two searches explore any of them, and they differ in one line.',
idea: r`<p>A <b>graph</b> is a set of nodes with connections. A tile map is a graph that you do not need to store: the neighbours of a tile are computed.</p>
<p>Both searches keep a list of places that were seen but not visited yet:</p><ul><li><b>Breadth first</b> takes the <b>oldest</b> one: a queue. It spreads like a wave, so the first time it reaches a place, it did so on a shortest path.</li><li><b>Depth first</b> takes the <b>newest</b> one: a stack. It runs down one corridor to the end and then comes back. It finds a way, usually not the shortest. It is good for "is there a way at all?" and for cycles.</li></ul>
<p>Mark a place as seen when you <b>add</b> it, and store where you came from. At the goal, follow these links back to get the path.</p>`,
maths: r`<p>Every node is visited once and every connection is looked at once in each direction:</p>$$cost = O(V + E)$$
<p>On a grid with $W \cdot H$ tiles and 4 neighbours: $V = WH$, $E \approx 2WH$. The distance of a new tile $n$ reached from tile $c$:</p>$$dist(n) = dist(c) + 1$$
<div class="worked"><p><b>Worked example.</b> A tile at $(x, y)$ in a map of width $W = 32$ has index $y \cdot W + x$.</p><p>Tile (5, 3): $3 \cdot 32 + 5 = 101$. Its neighbours are 100, 102, 69 and 133.</p></div>`,
code: r`<c>
std::vector<int> open = { start };          // both searches use the same code
seen[start] = true;
size_t head = 0;
while (head < open.size())
{
    int cell = open[head++];                // BFS.  For DFS: cell = open.back(); open.pop_back();
    for (int n : neighbours(cell))
        if (!seen[n])
        {
            seen[n] = true;                 // when it is added, not when it is taken out
            cameFrom[n] = cell;
            open.push_back(n);
        }
}
</c>`,
tryit: r`<ol><li>Run breadth first at speed 1. The colour bands are places with the same distance.</li><li>Switch to depth first and compare the path length.</li><li>Press <b>new maze</b> until there is no way through. How does the program notice?</li></ol>`,
bugs: [['The queue grows without end', 'Places are marked when they are taken out, so the same one is added many times.'], ['The search jumps to the other side of the map', 'Cell + 1 at the right edge is the first cell of the next row. Surround the map with walls, or check x.'], ['The path is drawn backwards', 'You follow the links from the goal. Reverse the list.']],
engine: r`<p>The hierarchy uses this idea when you drag an object onto another: the editor walks up from the new parent and refuses the move if it meets the dragged object. Otherwise the tree would become a circle.</p>`,
quiz: [['Which search finds a shortest path when all steps cost the same?', ['Breadth first', 'Depth first', 'Both'], 0, 'It reaches places in order of distance.'], ['What turns breadth first into depth first?', ['A stack instead of a queue', 'Eight neighbours instead of four', 'Recursion instead of a loop'], 0, 'Newest instead of oldest. Recursion is only another way to have a stack.'], ['When do you mark a node as seen?', ['When you take it out', 'When you add it', 'At the end'], 1, 'Otherwise it can be in the list several times.']],
practice: [['Find all separate islands of a map.', 'Go over all tiles. For each land tile that was not seen, count one island and flood fill it.'], ['Assets depend on other assets. In which order do you load them?', 'Topological order: depth first, and add an asset to the list after all its dependencies were added. If you meet one that is still in progress, there is a circle.']],
sample: 'graph' });

add('algo', { id: 'astar', title: 'A* pathfinding', short: 'A* pathfinding',
algos: 'Dijkstra, heuristic, priority queue', use: 'Enemies and units that walk around walls',
lede: 'Breadth-first search spreads in all directions. A* has an idea where the goal is and looks there first. It is what moves the characters in most games.',
idea: r`<p>Every place gets two numbers. <b>g</b> is the real cost from the start. <b>h</b> is a guess of the cost that is left. Always continue with the place where $f = g + h$ is smallest.</p>
<p>The guess is called a <b>heuristic</b>. If it never says more than the truth, the path that A* finds is a best one.</p>
<ul><li>Guess 0: the algorithm is <b>Dijkstra</b>. Always right, visits a lot.</li><li>Guess exact: it walks straight to the goal.</li><li>Guess too large: fast and greedy, and the path may be longer than needed.</li></ul>
<p>The open places live in a <b>priority queue</b>. When you find a cheaper way to a place, add it a second time. The old entry comes out later and is ignored, because the place is closed by then.</p>`,
maths: r`$$f(n) = g(n) + h(n)$$
<p>On a grid with 8 directions, a straight step costs 1 and a diagonal step $\sqrt{2}$. With $dx$ and $dy$ as distances to the goal, the exact cost without walls is:</p>$$h = max(dx, dy) + (\sqrt{2} - 1) \cdot min(dx, dy)$$
<p>With 4 directions use $h = dx + dy$.</p>
<div class="worked"><p><b>Worked example.</b> From (2, 9) to (8, 6): $dx = 6$, $dy = 3$.</p><p>$h = 6 + 0.414 \cdot 3 = 7.24$: three diagonal steps ($4.24$) and three straight ones ($3$).</p></div>`,
code: r`<c>
while (!open.empty())
{
    int cell = popSmallest(open);
    if (closed[cell]) continue;            // an old entry
    closed[cell] = true;
    if (cell == goal) break;
    for (each neighbour n)
    {
        float c = cost[cell] + stepCost(cell, n);
        if (c < cost[n])                   // a better way to n
        {
            cost[n] = c;
            cameFrom[n] = cell;
            push(open, c + guess(n), n);
        }
    }
}
</c><p>Step costs do not have to be equal. Mud can cost 3 and a road 0.5. Then lower the guess, so that it never promises too much: multiply it by the cheapest step.</p>`,
tryit: r`<ol><li>Set the guess weight to 0, 1 and 3. Compare the visited cells and the cost of the path.</li><li>Draw a wall across the map with one gap.</li><li>Draw a dead end in front of the goal. This is the case in which a good guess does not help much.</li></ol>`,
bugs: [['The path is not the shortest', 'The guess is too high. With diagonals, dx + dy is more than the truth.'], ['Units walk through the corners of walls', 'A diagonal step is only allowed when both tiles beside it are free.'], ['The game stops for a moment when many units start', 'Share the work over several frames, or let the whole group use one search from the goal: a flow field.']],
engine: r`<p>The engine's <b>Chase Player</b> script walks straight at you and gets stuck behind walls. Adding a grid and A* is the best first extension you can write. The <a href="#/engine">engine page</a> has the code.</p>`,
quiz: [['What is A* with h = 0?', ['Breadth first', 'Dijkstra', 'Greedy search'], 1, 'Only the real cost decides.'], ['When is the path sure to be a best one?', ['When h never says more than the real cost', 'When h is larger than g', 'Always'], 0, 'Such a guess is called admissible.'], ['Why does the same cell appear twice in the queue?', ['It is a bug', 'A cheaper way was found later', 'It has two neighbours'], 1, 'The first one to come out is the cheaper one.']],
practice: [['The path on a grid looks like stairs. How do you smooth it?', 'From your position, test the straight line to each later point of the path, and skip to the farthest one you can see.'], ['300 zombies chase one player. One search for each?', 'No. Run Dijkstra once from the player over the map and store for each tile the direction to its cheapest neighbour. All zombies read the same field.']],
sample: 'astar' });

add('algo', { id: 'spatial', title: 'Spatial grids, hashes and quadtrees', short: 'Spatial structures',
algos: 'Uniform grid, spatial hash, quadtree, BVH', use: 'Collision broad phase, neighbours, ray casts',
lede: 'Most objects are far away from each other. A spatial structure lets you ask only the neighbours, and 900 balls become easy.',
idea: r`<p>Testing every pair is O(n²). But a ball in the left corner can never touch one in the right corner. So sort the objects by <b>place</b> first.</p>
<p>The <b>uniform grid</b> is the simplest: divide the world into cells a little larger than the objects, put each object into its cell, and test only the 9 cells around it (27 in 3D). Rebuild it in every frame. That is cheap.</p>
<p>A <b>spatial hash</b> is a grid without borders: the cell numbers go through a hash function into a table, so the world may be as large as you like.</p>
<p>When sizes are very different or objects come in clusters, use a tree. A <b>quadtree</b> splits a square into four when it holds too many (an <b>octree</b> in 3D). A <b>BVH</b> groups objects in boxes inside boxes and is the standard for ray tracing.</p>`,
maths: r`$$cell_x = \left\lfloor \frac{x}{s} \right\rfloor, \quad cell_y = \left\lfloor \frac{y}{s} \right\rfloor$$
<p>With $n$ objects spread over $C$ cells, each object meets about $9n / C$ others:</p>$$tests \approx \frac{n}{2} \cdot \frac{9n}{C}$$
<div class="worked"><p><b>Worked example.</b> $n = 400$, $C = 32 \cdot 18 = 576$.</p><p>All pairs: $400 \cdot 399 / 2 = 79{,}800$.</p><p>Grid: $200 \cdot 9 \cdot 400 / 576 = 1{,}250$. That is 64 times less.</p></div>`,
code: r`<p>Each cell stores the first object, and each object stores the next one in its cell. It is a linked list inside two arrays, with no memory to allocate:</p><c>
for (int c = 0; c < cells; c++) first[c] = -1;
for (int i = 0; i < count; i++)
{
    int c = cellOf(objects[i]);
    objects[i].next = first[c];
    first[c] = i;
}
for (int j = first[c]; j >= 0; j = objects[j].next)
    test(i, j);
</c>`,
tryit: r`<ol><li>Compare the number of tests with both methods, then move <b>balls</b> to 900.</li><li>Set <code>radius</code> to 0.3. Balls are now larger than half a cell, and some contacts are missed. What is the rule for the cell size?</li><li>Measure: with <b>test every pair</b>, at how many balls does it stop being smooth on your computer?</li></ol>`,
bugs: [['Objects pass through each other at cell borders', 'You test only your own cell. Include the neighbours.'], ['Every contact is handled twice', 'A finds B and B finds A. Test while you insert, or only when i &lt; j.'], ['Negative positions end up in the wrong cell', '<code>(int)(-0.3f)</code> is 0, not -1. Use <code>floorf</code>.']],
engine: r`<p><code>physics.cpp</code> hashes each collider into the cells it covers, with cells of 2.5 m, and tests only bodies that share a cell. Open <code>physics.scene</code>, press Play, and read <b>Pairs tested</b> in the Profiler.</p>`,
quiz: [['How large should a cell be?', ['As small as possible', 'At least as large as the largest object', 'One cell for each object'], 1, 'Then everything you can touch is in the 9 cells around you.'], ['When is a tree better than a grid?', ['When objects have very different sizes or form clusters', 'When there are few objects', 'In 2D'], 0, 'A grid is best for many things of a similar size.'], ['What is in the cell array of the program?', ['All objects of the cell', 'The first object, which leads to the next one', 'The number of objects'], 1, 'A linked list through the objects.']],
practice: [['Find the nearest enemy to the player with the grid.', 'Search the cells around the player in rings. Stop when the best distance is smaller than the distance to the next ring.'], ['How do you cast a ray through a grid?', 'Step from cell to cell along the ray. On each axis, keep the distance to the next border and always cross the nearer one. This is the DDA algorithm.']],
sample: 'spatial' });
})(typeof window !== 'undefined' ? window : globalThis);
