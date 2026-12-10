/* samples5.js - data structures and algorithms */
(function (G) {
const P = G.DSParts, S = G.DSSamples;
const add = (id, title, code) => { S[id] = { title, code: code.trim() + '\n' }; };
const view = P.gl + P.view;

add('complexity', 'Count the work: O(1) to O(n squared)', P.con + `
// Count the important step instead of measuring time, so the result is the same on every machine
long long steps;

int findLinear(const std::vector<int>& v, int want)     // O(n)
{
    for (int i = 0; i < (int)v.size(); i++)
    {
        steps++;
        if (v[i] == want) return i;
    }
    return -1;
}
int findBinary(const std::vector<int>& v, int want)     // O(log n), needs sorted data
{
    int low = 0, high = (int)v.size() - 1;
    while (low <= high)
    {
        steps++;
        int middle = low + (high - low) / 2;
        if (v[middle] == want) return middle;
        if (v[middle] < want) low = middle + 1; else high = middle - 1;
    }
    return -1;
}
int countPairs(const std::vector<int>& v)               // O(n^2): every one with every other
{
    int close = 0;
    for (int i = 0; i < (int)v.size(); i++)
        for (int j = i + 1; j < (int)v.size(); j++)
        {
            steps++;
            if (v[j] - v[i] < 3) close++;
        }
    return close;
}
int main()
{
    printf("%8s %10s %10s %12s\\n", "n", "linear", "binary", "pairs");
    for (int n = 10; n <= 1000; n *= 10)
    {
        std::vector<int> v;
        for (int i = 0; i < n; i++) v.push_back(i * 2);

        steps = 0; findLinear(v, -1);  int a = (int)steps;      // -1 is never there: the worst case
        steps = 0; findBinary(v, -1);  int b = (int)steps;
        steps = 0; countPairs(v);      int c = (int)steps;
        printf("%8d %10d %10d %12d\\n", n, a, b, c);
    }
    printf("\\nAt 60 frames per second you have 16.7 ms. At 10 ns per step that is\\n");
    printf("1,670,000 steps: a million objects once, but only 1,800 objects in pairs.\\n");
    return 0;
}
`);

add('dynarray', 'Write your own vector', P.con + `
// What std::vector<float> does inside
struct FloatArray
{
    float* data;
    int count, capacity, copies;

    FloatArray() : data(nullptr), count(0), capacity(0), copies(0) { }
    ~FloatArray() { delete[] data; }

    void grow(int wanted)
    {
        float* bigger = new float[wanted];
        for (int i = 0; i < count; i++) { bigger[i] = data[i]; copies++; }
        delete[] data;                          // the old block is gone: pointers into it are now invalid
        data = bigger;
        capacity = wanted;
    }
    void push(float value)
    {
        if (count == capacity)
            grow(capacity == 0 ? 4 : capacity * 2);
        data[count] = value;
        count++;
    }
    void removeOrdered(int at)                  // O(n): everything behind moves one step
    {
        for (int i = at; i < count - 1; i++) data[i] = data[i + 1];
        count--;
    }
    void removeSwap(int at)                     // O(1): the last one fills the hole, the order changes
    {
        data[at] = data[count - 1];
        count--;
    }
    void print(const char* name)
    {
        printf("%-14s", name);
        for (int i = 0; i < count; i++) printf("%4.0f", data[i]);
        printf("\\n");
    }
};
int main()
{
    FloatArray* a = new FloatArray();
    int last = -1;
    for (int i = 0; i < 40; i++)
    {
        a->push((float)i);
        if (a->capacity != last) { last = a->capacity; printf("push %2d: capacity is now %d\\n", i + 1, last); }
    }
    printf("40 pushes copied %d values in total: about one per push\\n\\n", a->copies);

    a->count = 8;
    a->print("start");
    a->removeOrdered(2);
    a->print("ordered");
    a->removeSwap(2);
    a->print("swap and pop");
    delete a;
    return 0;
}
`);

add('linkedlist', 'Linked list and free list', P.con + `
struct Node
{
    int value;
    Node* next = nullptr;
};
struct List
{
    Node* head = nullptr;

    void pushFront(int v)
    {
        Node* n = new Node;
        n->value = v;
        n->next = head;
        head = n;
    }
    void reverse()
    {
        Node* done = nullptr;
        while (head)
        {
            Node* rest = head->next;            // remember the rest before the link is changed
            head->next = done;
            done = head;
            head = rest;
        }
        head = done;
    }
    bool remove(int v)
    {
        Node** link = &head;                    // the pointer that leads to the current node
        while (*link)
        {
            if ((*link)->value == v)
            {
                Node* dead = *link;
                *link = dead->next;
                delete dead;
                return true;
            }
            link = &(*link)->next;
        }
        return false;
    }
    void clear() { while (head) { Node* n = head; head = n->next; delete n; } }
    void print(const char* text)
    {
        printf("%-10s", text);
        for (Node* n = head; n; n = n->next) printf("%d -> ", n->value);
        printf("null\\n");
    }
};

// A free list: the empty slots of an array, linked through the slots themselves
#define SLOTS 5
struct Bullet { float x; int next; };
Bullet pool[SLOTS];
int firstFree = 0;

int spawn(float x)
{
    if (firstFree < 0) return -1;
    int i = firstFree;
    firstFree = pool[i].next;                   // O(1), and no call to new
    pool[i].x = x;
    return i;
}
void kill(int i) { pool[i].next = firstFree; firstFree = i; }

int main()
{
    List list;
    for (int i = 5; i >= 1; i--) list.pushFront(i);
    list.print("start");
    list.reverse();
    list.print("reversed");
    list.remove(3);
    list.remove(5);
    list.print("without");
    list.clear();

    for (int i = 0; i < SLOTS; i++) pool[i].next = i + 1 < SLOTS ? i + 1 : -1;
    int a = spawn(1), b = spawn(2), c = spawn(3);
    printf("\\nspawned in slots %d %d %d\\n", a, b, c);
    kill(b);
    kill(a);
    int d = spawn(4), e = spawn(5);
    printf("after two kills the next spawns reuse slots %d and %d\\n", d, e);
    return 0;
}
`);

add('stackqueue', 'Stack, queue and ring buffer', P.con + `
// Stack: the last one in is the first one out. glPushMatrix works like this
struct Stack
{
    std::vector<int> v;
    void push(int x) { v.push_back(x); }
    int pop() { int x = v.back(); v.pop_back(); return x; }
};

// Queue in a ring: a fixed array whose end is joined to its start
#define SIZE 4
struct Ring
{
    int data[SIZE];
    int first = 0, count = 0;

    bool push(int x)
    {
        if (count == SIZE) return false;
        data[(first + count) % SIZE] = x;
        count++;
        return true;
    }
    int pop()
    {
        int x = data[first];
        first = (first + 1) % SIZE;             // step, and wrap at the end
        count--;
        return x;
    }
};

// A stack finds out whether brackets match
bool balanced(const char* text)
{
    std::vector<char> open;
    for (int i = 0; text[i]; i++)
    {
        char c = text[i];
        if (c == '(' || c == '[' || c == '{') open.push_back(c);
        if (c == ')' || c == ']' || c == '}')
        {
            if (open.empty()) return false;
            char o = open.back();
            open.pop_back();
            if ((c == ')' && o != '(') || (c == ']' && o != '[') || (c == '}' && o != '{')) return false;
        }
    }
    return open.empty();
}
int main()
{
    Stack s;
    for (int i = 1; i <= 4; i++) s.push(i);
    printf("stack: ");
    while (!s.v.empty()) printf("%d ", s.pop());

    Ring q;
    printf("\\nqueue: ");
    for (int i = 1; i <= 10; i++)
    {
        if (!q.push(i)) { printf("[full] %d ", q.pop()); q.push(i); }
    }
    while (q.count) printf("%d ", q.pop());

    const char* tests[4] = { "f(a[i], {1, 2})", "(]", "((x)", "{ [ ( ) ] }" };
    printf("\\n");
    for (const char* t : tests) printf("%-18s %s\\n", t, balanced(t) ? "balanced" : "broken");
    return 0;
}
`);

add('hashmap', 'A hash table from an array', P.con + `
#define EMPTY -1
#define DELETED -2

// Text to a number. FNV-1a: mix each letter in, then multiply
unsigned int hashText(const char* text)
{
    unsigned int h = 2166136261u;
    for (int i = 0; text[i]; i++)
    {
        h ^= (unsigned char)text[i];
        h *= 16777619u;
    }
    return h;
}
struct Slot { const char* key; int value; int state; };

struct Table
{
    std::vector<Slot> slots;
    int count = 0, probes = 0;

    void reset(int size)                        // size must be a power of two
    {
        slots.clear();
        for (int i = 0; i < size; i++) slots.push_back({ "", 0, EMPTY });
        count = 0;
    }
    int find(const char* key)
    {
        int mask = (int)slots.size() - 1;
        int i = (int)(hashText(key) & (unsigned int)mask);
        for (int n = 0; n <= mask; n++)
        {
            probes++;
            if (slots[i].state == EMPTY) return -1;                             // a gap: it cannot be further on
            if (slots[i].state >= 0 && strcmp(slots[i].key, key) == 0) return i;
            i = (i + 1) & mask;                                                 // collision: try the next slot
        }
        return -1;
    }
    void set(const char* key, int value)
    {
        int at = find(key);
        if (at >= 0) { slots[at].value = value; return; }
        if ((count + 1) * 10 > (int)slots.size() * 7) grow();                   // keep it under 70 percent full
        int mask = (int)slots.size() - 1;
        int i = (int)(hashText(key) & (unsigned int)mask);
        while (slots[i].state >= 0) i = (i + 1) & mask;
        slots[i] = { key, value, 0 };
        count++;
    }
    void grow()
    {
        std::vector<Slot> old = slots;
        reset((int)old.size() * 2);
        printf("-- grows to %d slots, every key finds a new home\\n", (int)slots.size());
        for (const Slot& s : old) if (s.state >= 0) set(s.key, s.value);
    }
    void print()
    {
        for (int i = 0; i < (int)slots.size(); i++)
            if (slots[i].state >= 0)
                printf("slot %2d  %-10s = %2d   (wanted slot %d)\\n", i, slots[i].key, slots[i].value, (int)(hashText(slots[i].key) & (unsigned int)(slots.size() - 1)));
    }
};
int main()
{
    Table t;
    t.reset(8);
    const char* names[9] = { "tree", "rock", "house", "player", "water", "cloud", "crate", "coin", "torch" };
    for (int i = 0; i < 9; i++) t.set(names[i], i + 1);
    t.print();

    t.probes = 0;
    for (int i = 0; i < 9; i++) t.find(names[i]);
    printf("\\n9 lookups looked at %d slots: %.1f each\\n", t.probes, t.probes / 9.0f);
    printf("player = %d, dragon = %s\\n", t.slots[t.find("player")].value, t.find("dragon") < 0 ? "not there" : "there");
    return 0;
}
`);

add('searching', 'Binary search, three uses', P.con + `
// 1. The first position whose value is not smaller than "want". The most useful form of binary search
int lowerBound(const std::vector<float>& v, float want)
{
    int low = 0, high = (int)v.size();          // the answer is in [low, high]
    while (low < high)
    {
        int middle = low + (high - low) / 2;    // low + high could overflow for huge arrays
        if (v[middle] < want) low = middle + 1; // middle is too small: the answer is right of it
        else high = middle;                     // middle could be the answer: keep it
    }
    return low;
}

// 2. Keyframes: which two surround this time?
struct Key { float time, value; };
float sample(const std::vector<Key>& keys, float t)
{
    if (t <= keys.front().time) return keys.front().value;
    if (t >= keys.back().time) return keys.back().value;
    int low = 0, high = (int)keys.size() - 1;
    while (high - low > 1)
    {
        int middle = (low + high) / 2;
        if (keys[middle].time <= t) low = middle; else high = middle;
    }
    float k = (t - keys[low].time) / (keys[high].time - keys[low].time);
    return keys[low].value + (keys[high].value - keys[low].value) * k;
}

// 3. Search an answer, not an array: the smallest launch speed that reaches a distance
float range(float speed) { return speed * speed / 9.81f; }      // thrown at 45 degrees
float speedFor(float metres)
{
    float low = 0, high = 200;
    for (int i = 0; i < 40; i++)                // each round halves the interval
    {
        float middle = (low + high) / 2;
        if (range(middle) < metres) low = middle; else high = middle;
    }
    return high;
}
int main()
{
    std::vector<float> v = { 1, 3, 3, 3, 7, 9 };
    printf("first 3 at %d, 8 would go to %d, 100 to %d\\n", lowerBound(v, 3), lowerBound(v, 8), lowerBound(v, 100));

    std::vector<Key> keys = { { 0, 0 }, { 2, 10 }, { 3, 4 }, { 6, 4 } };
    for (float t = 0; t <= 6.01f; t += 1.5f) printf("t = %.1f  value = %.2f\\n", t, sample(keys, t));

    printf("to throw 50 m: %.3f m/s, check: %.3f m\\n", speedFor(50), range(speedFor(50)));
    return 0;
}
`);

add('sorting', 'See six sorts at work', view + `
#define N 48
int data[N], work[N];
int order[4000][2];         // every write is recorded: which place, what value
int writes, shown, compares;
int algorithm = 4, speed = 4;

void put(int at, int value) { data[at] = value; if (writes < 4000) { order[writes][0] = at; order[writes][1] = value; writes++; } }
void exchange(int a, int b) { int t = data[a]; put(a, data[b]); put(b, t); }
bool less(int a, int b) { compares++; return a < b; }

void bubbleSort()
{
    for (int end = N - 1; end > 0; end--)
    {
        bool moved = false;
        for (int i = 0; i < end; i++) if (less(data[i + 1], data[i])) { exchange(i, i + 1); moved = true; }
        if (!moved) return;                                 // already sorted
    }
}
void insertionSort()
{
    for (int i = 1; i < N; i++)
    {
        int v = data[i], j = i;
        while (j > 0 && less(v, data[j - 1])) { put(j, data[j - 1]); j--; }
        put(j, v);
    }
}
void selectionSort()
{
    for (int i = 0; i < N - 1; i++)
    {
        int best = i;
        for (int j = i + 1; j < N; j++) if (less(data[j], data[best])) best = j;
        if (best != i) exchange(i, best);
    }
}
void mergeSort(int from, int to)                            // [from, to)
{
    if (to - from < 2) return;
    int middle = (from + to) / 2;
    mergeSort(from, middle);
    mergeSort(middle, to);
    int a = from, b = middle;
    for (int i = from; i < to; i++)
        if (b >= to || (a < middle && !less(data[b], data[a]))) work[i] = data[a++]; else work[i] = data[b++];
    for (int i = from; i < to; i++) put(i, work[i]);
}
void quickSort(int from, int to)                            // [from, to]
{
    if (from >= to) return;
    int pivot = data[(from + to) / 2], i = from, j = to;
    while (i <= j)
    {
        while (less(data[i], pivot)) i++;
        while (less(pivot, data[j])) j--;
        if (i <= j) { exchange(i, j); i++; j--; }
    }
    quickSort(from, j);
    quickSort(i, to);
}
void sink(int i, int n)                                     // heap: move a small value down
{
    for (;;)
    {
        int big = i, l = 2 * i + 1, r = l + 1;
        if (l < n && less(data[big], data[l])) big = l;
        if (r < n && less(data[big], data[r])) big = r;
        if (big == i) return;
        exchange(i, big);
        i = big;
    }
}
void heapSort()
{
    for (int i = N / 2 - 1; i >= 0; i--) sink(i, N);
    for (int n = N - 1; n > 0; n--) { exchange(0, n); sink(0, n); }
}

int start[N];
void restart()
{
    for (int i = 0; i < N; i++) start[i] = i + 1;
    for (int i = N - 1; i > 0; i--) { int j = rand() % (i + 1); std::swap(start[i], start[j]); }     // Fisher-Yates shuffle
    for (int i = 0; i < N; i++) data[i] = start[i];
    writes = compares = 0;
    if (algorithm == 0) bubbleSort();
    if (algorithm == 1) insertionSort();
    if (algorithm == 2) selectionSort();
    if (algorithm == 3) mergeSort(0, N);
    if (algorithm == 4) quickSort(0, N - 1);
    if (algorithm == 5) heapSort();
    for (int i = 0; i < N; i++) data[i] = start[i];         // rewind, then replay the recording
    shown = 0;
}
int initialize(void)
{
    glClearColor(0.09f, 0.10f, 0.13f, 1.0f);
    restart();
    return 0;
}
void render(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();
    int hot = -1;
    for (int k = 0; k < speed && shown < writes; k++)
    {
        hot = order[shown][0];
        data[hot] = order[shown][1];
        shown++;
    }
    for (int i = 0; i < N; i++)
    {
        float h = data[i] * 7.6f / N, t = (float)data[i] / N;
        if (i == hot) rect(0.8f + i * 0.3f, 0.6f, 0.25f, h, 1.0f, 0.95f, 0.6f);
        else rect(0.8f + i * 0.3f, 0.6f, 0.25f, h, 0.25f + 0.65f * t, 0.62f - 0.1f * t, 0.75f - 0.5f * t);
    }
    const char* names[6] = { "bubble  O(n^2)", "insertion  O(n^2)", "selection  O(n^2)", "merge  O(n log n)", "quick  O(n log n)", "heap  O(n log n)" };
    for (int i = 0; i < 6; i++)
        if (ImGui::RadioButton(names[i], &algorithm, i)) restart();
    ImGui::SliderInt("speed", &speed, 1, 30);
    if (ImGui::Button("shuffle")) restart();
    ImGui::Text("%d compares, %d writes", compares, writes);
}
void update(void) { }
`);

add('tree', 'A binary search tree you can grow', view + `
struct Node
{
    int key;
    Node* left = nullptr;
    Node* right = nullptr;
    float x = 8, y = 9;                 // where it is drawn now. It glides to its place
};
Node* root = nullptr;
int count = 0, want = 50, steps = 0;
Node* found = nullptr;

Node* insert(Node* n, int key)
{
    if (n == nullptr) { Node* fresh = new Node; fresh->key = key; count++; return fresh; }
    if (key < n->key) n->left = insert(n->left, key);
    else if (key > n->key) n->right = insert(n->right, key);
    return n;                           // equal: already there
}
Node* search(Node* n, int key)
{
    steps = 0;
    while (n && n->key != key) { steps++; n = key < n->key ? n->left : n->right; }
    return n;
}
Node* smallest(Node* n) { while (n->left) n = n->left; return n; }
Node* erase(Node* n, int key)
{
    if (n == nullptr) return nullptr;
    if (key < n->key) { n->left = erase(n->left, key); return n; }
    if (key > n->key) { n->right = erase(n->right, key); return n; }
    if (n->left && n->right)            // two children: take over the next bigger key, then remove that one
    {
        n->key = smallest(n->right)->key;
        n->right = erase(n->right, n->key);
        return n;
    }
    Node* child = n->left ? n->left : n->right;
    delete n;
    count--;
    return child;
}
int height(Node* n) { return n ? 1 + std::max(height(n->left), height(n->right)) : 0; }

// In-order walk: left, me, right. It visits the keys from small to large
void collect(Node* n, std::vector<int>& out)
{
    if (n == nullptr) return;
    collect(n->left, out);
    out.push_back(n->key);
    collect(n->right, out);
}
void clear(Node* n) { if (n) { clear(n->left); clear(n->right); delete n; } }     // children first

Node* balanced(const std::vector<int>& keys, int from, int to)
{
    if (from >= to) return nullptr;
    int m = (from + to) / 2;            // the middle key becomes the root, so both halves are equal
    Node* n = new Node;
    n->key = keys[m];
    n->left = balanced(keys, from, m);
    n->right = balanced(keys, m + 1, to);
    return n;
}
void draw(Node* n, float x, float y, float spread)
{
    if (n == nullptr) return;
    n->x += (x - n->x) * 0.12f;
    n->y += (y - n->y) * 0.12f;
    if (n->left) line(n->x, n->y, n->left->x, n->left->y, 0.4f, 0.45f, 0.55f);
    if (n->right) line(n->x, n->y, n->right->x, n->right->y, 0.4f, 0.45f, 0.55f);
    draw(n->left, x - spread, y - 1.15f, spread * 0.5f);
    draw(n->right, x + spread, y - 1.15f, spread * 0.5f);
    if (n == found) disc(n->x, n->y, 0.42f, 1.0f, 0.75f, 0.25f);
    else disc(n->x, n->y, 0.38f, 0.18f, 0.42f, 0.60f);
    glColor3f(1, 1, 1);
    number(n->key, n->x, n->y, 0.13f);
}
int initialize(void)
{
    glClearColor(0.09f, 0.10f, 0.13f, 1.0f);
    int first[9] = { 50, 25, 75, 12, 37, 62, 87, 31, 43 };
    for (int k : first) root = insert(root, k);
    return 0;
}
void render(void)
{
    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();
    draw(root, 8, 8.2f, 3.9f);

    ImGui::SliderInt("key", &want, 1, 99);
    if (ImGui::Button("insert")) { root = insert(root, want); found = search(root, want); }
    if (ImGui::Button("find")) { found = search(root, want); if (!found) printf("%d is not in the tree, known after %d steps\\n", want, steps); }
    if (ImGui::Button("erase")) { found = nullptr; root = erase(root, want); }
    if (ImGui::Button("add 1 2 3 4 5 6 7")) { for (int k = 1; k <= 7; k++) root = insert(root, k); }
    if (ImGui::Button("balance"))
    {
        std::vector<int> keys;
        collect(root, keys);
        clear(root);
        found = nullptr;
        root = balanced(keys, 0, (int)keys.size());
    }
    ImGui::Text("%d nodes, height %d, last search %d steps", count, height(root), steps);
}
void update(void) { }
`);

add('heap', 'Priority queue: events in time order', P.con + `
// A binary heap in an array. The children of place i are at 2i + 1 and 2i + 2.
// Rule: no parent is larger than its children, so the smallest is always at place 0
struct Event { float time; const char* name; };

struct Heap
{
    std::vector<Event> v;

    void push(Event e)
    {
        v.push_back(e);                         // add at the end, then let it rise
        int i = (int)v.size() - 1;
        while (i > 0)
        {
            int parent = (i - 1) / 2;
            if (v[parent].time <= v[i].time) break;
            std::swap(v[parent], v[i]);
            i = parent;
        }
    }
    Event pop()
    {
        Event top = v[0];
        v[0] = v.back();                        // the last one goes to the top, then sinks
        v.pop_back();
        int i = 0, n = (int)v.size();
        for (;;)
        {
            int small = i, l = 2 * i + 1, r = l + 1;
            if (l < n && v[l].time < v[small].time) small = l;
            if (r < n && v[r].time < v[small].time) small = r;
            if (small == i) break;
            std::swap(v[i], v[small]);
            i = small;
        }
        return top;
    }
};
int main()
{
    Heap q;                                     // things a game wants to happen later, added in any order
    q.push({ 3.0f, "door closes" });
    q.push({ 0.5f, "spawn enemy" });
    q.push({ 9.0f, "boss arrives" });
    q.push({ 1.2f, "play sound" });
    q.push({ 2.0f, "shield ends" });

    printf("array now: ");
    for (const Event& e : q.v) printf("%.1f ", e.time);
    printf("\\n\\n");

    float now = 0;
    while (!q.v.empty())
    {
        now += 0.5f;                            // the game loop only ever looks at the top
        while (!q.v.empty() && q.v[0].time <= now)
        {
            Event e = q.pop();
            printf("t = %.1f  %s\\n", now, e.name);
            if (e.time < 1) q.push({ now + 2, "spawn enemy again" });
        }
    }
    return 0;
}
`);

add('recursion', 'Recursion, memo table and backtracking', P.con + `
long long calls;

int slow(int n) { calls++; return n < 2 ? n : slow(n - 1) + slow(n - 2); }          // O(1.6^n)

int memo[64];
int fast(int n)                                                                      // O(n): each n is worked out once
{
    calls++;
    if (n < 2) return n;
    if (memo[n]) return memo[n];
    memo[n] = fast(n - 1) + fast(n - 2);
    return memo[n];
}

// Knapsack: the best value that fits in the bag. best[w] = best value with weight limit w
struct Item { const char* name; int weight, value; };
int pack(const std::vector<Item>& items, int limit)
{
    std::vector<int> best(limit + 1, 0);
    for (const Item& it : items)
        for (int w = limit; w >= it.weight; w--)                                     // downwards, so each item is used once
            best[w] = std::max(best[w], best[w - it.weight] + it.value);
    return best[limit];
}

// Backtracking: put 6 queens on a board so that none attacks another
int column[8], solutions;
bool safe(int row)
{
    for (int r = 0; r < row; r++)
        if (column[r] == column[row] || abs(column[r] - column[row]) == row - r) return false;
    return true;
}
void place(int row, int n)
{
    if (row == n)
    {
        if (solutions++ == 0)
            for (int r = 0; r < n; r++) { for (int c = 0; c < n; c++) printf("%s", column[r] == c ? " Q" : " ."); printf("\\n"); }
        return;
    }
    for (int c = 0; c < n; c++) { column[row] = c; if (safe(row)) place(row + 1, n); }   // try, go deeper, come back, try the next
}
int main()
{
    calls = 0; int a = slow(22); printf("fib(22) = %d with %d calls\\n", a, (int)calls);
    calls = 0; int b = fast(22); printf("fib(22) = %d with %d calls\\n\\n", b, (int)calls);

    std::vector<Item> items = { { "sword", 5, 10 }, { "shield", 4, 40 }, { "potion", 6, 30 }, { "map", 3, 50 } };
    printf("best value for a bag of 10: %d\\n\\n", pack(items, 10));

    place(0, 6);
    printf("6 queens: %d solutions\\n", solutions);
    return 0;
}
`);

add('graph', 'Flood a maze: BFS against DFS', view + `
#define W 32
#define H 18
int wall[W * H], dist[W * H], from_[W * H];
std::vector<int> open;              // used as a queue by BFS and as a stack by DFS
int head, mode, speed = 3, start = 1 + W, goal = W * H - 2 - W;
bool finished;

void begin()
{
    for (int i = 0; i < W * H; i++) { dist[i] = -1; from_[i] = -1; }
    open.clear();
    head = 0;
    finished = false;
    open.push_back(start);
    dist[start] = 0;
}
void newMaze()
{
    for (int i = 0; i < W * H; i++)
    {
        int x = i % W, y = i / W;
        wall[i] = x == 0 || y == 0 || x == W - 1 || y == H - 1 || rand() % 100 < 27;
    }
    wall[start] = wall[goal] = 0;
    begin();
}
void step()
{
    if (finished || head >= (int)open.size()) return;
    int cell;
    if (mode == 0) { cell = open[head]; head++; }               // BFS: take the oldest
    else { cell = open.back(); open.pop_back(); }               // DFS: take the newest
    if (cell == goal) { finished = true; return; }

    int next[4] = { 1, -1, W, -W };
    for (int d : next)
    {
        int n = cell + d;
        if (wall[n] || dist[n] >= 0) continue;                  // a wall, or seen before
        dist[n] = dist[cell] + 1;
        from_[n] = cell;                                        // remember the way back
        open.push_back(n);
    }
}
int initialize(void)
{
    glClearColor(0.07f, 0.08f, 0.10f, 1.0f);
    srand(8);
    newMaze();
    return 0;
}
void render(void)
{
    for (int i = 0; i < speed; i++) step();

    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();
    float s = 0.5f;
    for (int i = 0; i < W * H; i++)
    {
        float x = (i % W) * s, y = (i / W) * s;
        if (wall[i]) rect(x, y, s - 0.03f, s - 0.03f, 0.30f, 0.33f, 0.40f);
        else if (dist[i] >= 0)
        {
            float t = dist[i] / 60.0f; t = t - floorf(t);
            rect(x, y, s - 0.03f, s - 0.03f, 0.10f + 0.5f * t, 0.45f + 0.25f * t, 0.62f - 0.35f * t);
        }
    }
    if (finished)
        for (int c = goal; c >= 0; c = from_[c])                // walk back from the goal
            rect((c % W) * s + 0.12f, (c / W) * s + 0.12f, 0.24f, 0.24f, 1.0f, 0.85f, 0.3f);
    disc((start % W) * s + 0.25f, (start / W) * s + 0.25f, 0.2f, 0.3f, 0.9f, 0.4f);
    disc((goal % W) * s + 0.25f, (goal / W) * s + 0.25f, 0.2f, 0.95f, 0.35f, 0.3f);

    if (ImGui::RadioButton("breadth first (queue)", &mode, 0)) begin();
    if (ImGui::RadioButton("depth first (stack)", &mode, 1)) begin();
    ImGui::SliderInt("steps per frame", &speed, 1, 20);
    if (ImGui::Button("again")) begin();
    if (ImGui::Button("new maze")) newMaze();
    if (finished) ImGui::Text("path length %d", dist[goal]);
    else if (head >= (int)open.size()) ImGui::Text("no way through");
}
void update(void) { }
`);

add('astar', 'A* finds a path around walls you draw', view + `
#define W 32
#define H 18
#define NEVER 1000000.0f
int wall[W * H], closed[W * H], from_[W * H];
float cost[W * H];                              // the real cost from the start
struct Item { float f; int cell; };
std::vector<Item> heap;                         // smallest f on top
int start = 2 + W * 9, goal = W - 3 + W * 9, speed = 4, visited;
bool finished;
float weight = 1.0f;                            // 0 is Dijkstra, 1 is A*, more is greedy
int brush = 1, was = -1;

void push(float f, int cell)
{
    heap.push_back({ f, cell });
    int i = (int)heap.size() - 1;
    while (i > 0 && heap[(i - 1) / 2].f > heap[i].f) { std::swap(heap[(i - 1) / 2], heap[i]); i = (i - 1) / 2; }
}
int pop()
{
    int cell = heap[0].cell;
    heap[0] = heap.back();
    heap.pop_back();
    int i = 0, n = (int)heap.size();
    for (;;)
    {
        int s = i, l = 2 * i + 1, r = l + 1;
        if (l < n && heap[l].f < heap[s].f) s = l;
        if (r < n && heap[r].f < heap[s].f) s = r;
        if (s == i) return cell;
        std::swap(heap[i], heap[s]);
        i = s;
    }
}
float guess(int cell)                           // straight moves and diagonals, never more than the truth
{
    float dx = fabsf((float)(cell % W - goal % W)), dy = fabsf((float)(cell / W - goal / W));
    return std::max(dx, dy) + 0.414f * std::min(dx, dy);
}
void begin()
{
    for (int i = 0; i < W * H; i++) { cost[i] = NEVER; closed[i] = 0; from_[i] = -1; }
    heap.clear();
    finished = false;
    visited = 0;
    cost[start] = 0;
    push(guess(start) * weight, start);
}
void step()
{
    if (finished || heap.empty()) return;
    int cell = pop();
    if (closed[cell]) return;                   // an old entry: a better way here was found meanwhile
    closed[cell] = 1;
    visited++;
    if (cell == goal) { finished = true; return; }
    int x = cell % W, y = cell / W;
    for (int dy = -1; dy <= 1; dy++)
        for (int dx = -1; dx <= 1; dx++)
        {
            int nx = x + dx, ny = y + dy, n = nx + ny * W;
            if ((dx == 0 && dy == 0) || nx < 0 || ny < 0 || nx >= W || ny >= H || wall[n]) continue;
            if (dx && dy && (wall[x + dx + y * W] || wall[x + ny * W])) continue;       // do not cut corners
            float c = cost[cell] + (dx && dy ? 1.414f : 1.0f);
            if (c < cost[n]) { cost[n] = c; from_[n] = cell; push(c + guess(n) * weight, n); }
        }
}
int initialize(void)
{
    glClearColor(0.07f, 0.08f, 0.10f, 1.0f);
    for (int y = 3; y < 16; y++) wall[14 + y * W] = 1;
    for (int x = 8; x < 14; x++) wall[x + 15 * W] = wall[x + 3 * W] = 1;
    for (int y = 0; y < 11; y++) wall[21 + y * W] = 1;
    begin();
    return 0;
}
void render(void)
{
    int mx = (int)(worldMouseX() * 2), my = (int)(worldMouseY() * 2), m = mx + my * W;
    if (mouseDown() && mx >= 0 && my >= 0 && mx < W && my < H && m != start && m != goal)
    {
        if (was < 0) brush = !wall[m];          // the first cell decides: draw or wipe
        if (was != m) { wall[m] = brush; begin(); }
        was = m;
    }
    else if (!mouseDown()) was = -1;
    for (int i = 0; i < speed; i++) step();

    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();
    float s = 0.5f;
    for (int i = 0; i < W * H; i++)
    {
        float x = (i % W) * s, y = (i / W) * s;
        if (wall[i]) rect(x, y, s - 0.03f, s - 0.03f, 0.55f, 0.50f, 0.42f);
        else if (closed[i]) rect(x, y, s - 0.03f, s - 0.03f, 0.15f, 0.32f + cost[i] * 0.008f, 0.55f);
        else if (cost[i] < NEVER) rect(x, y, s - 0.03f, s - 0.03f, 0.25f, 0.55f, 0.45f);
        else rect(x, y, s - 0.03f, s - 0.03f, 0.11f, 0.12f, 0.15f);
    }
    if (finished)
        for (int c = goal; from_[c] >= 0; c = from_[c])
        {
            glLineWidth(4);
            line((c % W) * s + 0.25f, (c / W) * s + 0.25f, (from_[c] % W) * s + 0.25f, (from_[c] / W) * s + 0.25f, 1.0f, 0.85f, 0.3f);
            glLineWidth(1);
        }
    disc((start % W) * s + 0.25f, (start / W) * s + 0.25f, 0.22f, 0.3f, 0.9f, 0.4f);
    disc((goal % W) * s + 0.25f, (goal / W) * s + 0.25f, 0.22f, 0.95f, 0.35f, 0.3f);

    if (ImGui::SliderFloat("guess weight", &weight, 0.0f, 3.0f)) begin();
    ImGui::SliderInt("steps per frame", &speed, 1, 20);
    if (ImGui::Button("clear walls")) { for (int i = 0; i < W * H; i++) wall[i] = 0; begin(); }
    ImGui::Text("visited %d cells", visited);
    if (finished) ImGui::Text("path cost %.1f", cost[goal]);
    ImGui::Text("drag on the picture to draw walls");
}
void update(void) { }
`);

add('spatial', 'Spatial hash: find neighbours fast', view + `
#define MOST 900
#define GX 32
#define GY 18
struct Ball { float x, y, vx, vy; int next; };          // next: the following ball in the same cell
Ball balls[MOST];
int cell[GX * GY];                                      // first ball of each cell, or -1
int count = 400, tests, method = 1;
float radius = 0.1f;

int initialize(void)
{
    glClearColor(0.07f, 0.08f, 0.10f, 1.0f);
    for (int i = 0; i < MOST; i++)
    {
        balls[i].x = 0.5f + (rand() % 1000) * 0.015f;
        balls[i].y = 0.5f + (rand() % 1000) * 0.008f;
        balls[i].vx = (rand() % 200 - 100) * 0.015f;
        balls[i].vy = (rand() % 200 - 100) * 0.015f;
    }
    return 0;
}
void collide(Ball& a, Ball& b)
{
    tests++;
    float dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, r = radius * 2;
    if (d2 >= r * r || d2 < 0.000001f) return;
    float d = sqrtf(d2), nx = dx / d, ny = dy / d, push = (r - d) * 0.5f;
    a.x -= nx * push; a.y -= ny * push;
    b.x += nx * push; b.y += ny * push;
    float along = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (along > 0) return;                              // already moving apart
    a.vx += along * nx; a.vy += along * ny;             // equal masses swap the speed along the line
    b.vx -= along * nx; b.vy -= along * ny;
}
void render(void)
{
    float dt = std::min(getDelta(), 0.03f);
    tests = 0;
    for (int i = 0; i < count; i++)
    {
        Ball& b = balls[i];
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < radius) { b.x = radius; b.vx = fabsf(b.vx); }
        if (b.x > 16 - radius) { b.x = 16 - radius; b.vx = -fabsf(b.vx); }
        if (b.y < radius) { b.y = radius; b.vy = fabsf(b.vy); }
        if (b.y > 9 - radius) { b.y = 9 - radius; b.vy = -fabsf(b.vy); }
    }
    if (method == 0)                                    // O(n^2): everyone with everyone
    {
        for (int i = 0; i < count; i++) for (int j = i + 1; j < count; j++) collide(balls[i], balls[j]);
    }
    else                                                // grid: only the nine cells around you
    {
        for (int c = 0; c < GX * GY; c++) cell[c] = -1;
        for (int i = 0; i < count; i++)
        {
            int cx = (int)(balls[i].x * 2), cy = (int)(balls[i].y * 2);
            cx = std::max(0, std::min(GX - 1, cx)); cy = std::max(0, std::min(GY - 1, cy));
            // everything already in the grid came before me, so each pair is tested once
            for (int y = std::max(0, cy - 1); y <= std::min(GY - 1, cy + 1); y++)
                for (int x = std::max(0, cx - 1); x <= std::min(GX - 1, cx + 1); x++)
                    for (int j = cell[x + y * GX]; j >= 0; j = balls[j].next) collide(balls[j], balls[i]);
            balls[i].next = cell[cx + cy * GX];
            cell[cx + cy * GX] = i;
        }
    }
    glClear(GL_COLOR_BUFFER_BIT);
    glLoadIdentity();
    if (method == 1)
    {
        for (int x = 0; x <= GX; x++) line(x * 0.5f, 0, x * 0.5f, 9, 0.14f, 0.16f, 0.20f);
        for (int y = 0; y <= GY; y++) line(0, y * 0.5f, 16, y * 0.5f, 0.14f, 0.16f, 0.20f);
    }
    glPointSize(radius * 2 * winHeight() / 9.0f);
    glEnable(GL_POINT_SMOOTH);
    glBegin(GL_POINTS);
    for (int i = 0; i < count; i++)
    {
        float s = sqrtf(balls[i].vx * balls[i].vx + balls[i].vy * balls[i].vy) * 0.4f;
        glColor3f(0.25f + s, 0.60f, 0.95f - s);
        glVertex2f(balls[i].x, balls[i].y);
    }
    glEnd();

    ImGui::RadioButton("test every pair", &method, 0);
    ImGui::RadioButton("grid", &method, 1);
    ImGui::SliderInt("balls", &count, 10, MOST);
    ImGui::Text("%d pair tests per frame", tests);
}
void update(void) { }
`);
})(typeof window !== 'undefined' ? window : globalThis);
