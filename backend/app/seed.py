"""Seed the database with the same demo content as the original app.

Usage:
    python -m app.seed
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select

from app.db import SessionLocal
from app.models import (
    Difficulty,
    Language,
    MistakePattern,
    Problem,
    Recommendation,
    RecommendationStatus,
    RecommendationType,
    Resource,
    ResourceType,
    Role,
    Submission,
    SubmissionKind,
    TestCase,
    Topic,
    TopicCategory,
    User,
    JobStatus,
)
from app.security import hash_password

TOPICS = [
    ("basics", "Programming Basics", "Input/output, variables, operators, and putting a program together.", "BASICS"),
    ("conditionals", "Conditionals", "Decision making with if/else and boolean logic.", "CONDITIONALS"),
    ("loops", "Loops", "Repeating work with for and while loops, and avoiding infinite loops.", "LOOPS"),
    ("arrays", "Arrays & Lists", "Indexing, traversal, and boundary conditions in arrays and lists.", "ARRAYS"),
    ("strings", "Strings", "Character processing, reversal, counting, and comparison.", "STRINGS"),
    ("recursion", "Recursion", "Base cases, recursive calls, and the call stack.", "RECURSION"),
    ("searching", "Searching", "Linear and binary search on sorted data.", "SEARCHING"),
    ("sorting", "Sorting", "Ordering data and understanding sorting cost.", "SORTING"),
    ("dynamic-programming", "Dynamic Programming", "Breaking problems into overlapping subproblems and reusing results.", "DYNAMIC_PROGRAMMING"),
    ("oop", "Object-Oriented Programming", "Classes, objects, encapsulation, and inheritance.", "OOP"),
    ("complexity", "Time & Space Complexity", "Estimating how algorithms scale with input size.", "COMPLEXITY"),
    ("debugging", "Debugging", "Reading errors, edge cases, and tracing program flow.", "DEBUGGING"),
    ("math", "Math for Programming", "Number theory, arithmetic, and mathematical reasoning.", "MATH"),
    ("dbms", "DBMS", "Relational databases, SQL, normalization, and transactions.", "DBMS"),
]

RESOURCES = [
    ("res-basics-1", "Python for Beginners - full course", "VIDEO", "https://www.youtube.com/@freecodecamp", "freeCodeCamp", "A friendly, hands-on introduction to programming with Python.", "basics", "EASY"),
    ("res-basics-2", "C++ Basics reference", "ARTICLE", "https://en.cppreference.com/w/cpp/language/basic_concepts", "cppreference", "Reference for C++ syntax, types, and statements.", "basics", "EASY"),
    ("res-conditionals-1", "Conditionals and branching", "ARTICLE", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Control_flow_and_error_handling", "MDN", "How if/else and switch work, with examples.", "conditionals", "EASY"),
    ("res-loops-1", "Loops and iteration", "ARTICLE", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Loops_and_iteration", "MDN", "for, while, and do-while loops explained step by step.", "loops", "EASY"),
    ("res-loops-2", "Visualising loops and arrays", "VIDEO", "https://visualgo.net/en", "VisuAlgo", "Interactive visualisations of data structure operations.", "loops", "EASY"),
    ("res-arrays-1", "Array methods and traversal", "ARTICLE", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array", "MDN", "Everything about arrays, including indexing and iteration.", "arrays", "EASY"),
    ("res-arrays-2", "Arrays and boundary conditions", "VIDEO", "https://www.youtube.com/@NeetCode", "NeetCode", "NeetCode's array problem walkthroughs, great for off-by-one practice.", "arrays", "MEDIUM"),
    ("res-strings-1", "Python strings", "ARTICLE", "https://docs.python.org/3/tutorial/introduction.html#strings", "Python Docs", "String indexing, slicing, and methods in Python.", "strings", "EASY"),
    ("res-recursion-1", "Recursion fundamentals", "VIDEO", "https://www.youtube.com/@freecodecamp", "freeCodeCamp", "How recursion works and how to write a base case.", "recursion", "MEDIUM"),
    ("res-searching-1", "Binary search explained", "ARTICLE", "https://www.khanacademy.org/computing/computer-science/algorithms/binary-search/a/binary-search", "Khan Academy", "Why binary search is O(log n) and how to implement it.", "searching", "MEDIUM"),
    ("res-sorting-1", "Sorting algorithms", "ARTICLE", "https://www.khanacademy.org/computing/computer-science/algorithms/sorting-algorithms/a/sorting", "Khan Academy", "Comparison of common sorting algorithms and their complexity.", "sorting", "MEDIUM"),
    ("res-dp-1", "Dynamic programming introduction", "VIDEO", "https://www.youtube.com/@NeetCode", "NeetCode", "Start with Fibonacci and build up to memoisation and tabulation.", "dynamic-programming", "MEDIUM"),
    ("res-oop-1", "Object-oriented programming basics", "ARTICLE", "https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Objects/Object-oriented_programming", "MDN", "Classes, objects, inheritance, and encapsulation.", "oop", "EASY"),
    ("res-complexity-1", "Big-O notation", "ARTICLE", "https://www.khanacademy.org/computing/computer-science/algorithms/asymptotic-notation/a/asymptotic-notation", "Khan Academy", "How to reason about running time as input grows.", "complexity", "MEDIUM"),
    ("res-debugging-1", "Debugging techniques", "ARTICLE", "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Debugging_JavaScript", "MDN", "Practical strategies for finding and fixing bugs.", "debugging", "EASY"),
    ("res-math-1", "Number theory for competitive programming", "ARTICLE", "https://cp-algorithms.com/", "cp-algorithms", "GCD, primes, modular arithmetic and more.", "math", "MEDIUM"),
    ("res-dbms-1", "SQL tutorial", "ARTICLE", "https://www.w3schools.com/sql/", "W3Schools", "Interactive SQL tutorial covering queries, joins, and more.", "dbms", "EASY"),
    ("res-dbms-2", "Database normalization explained", "VIDEO", "https://www.youtube.com/@freecodecamp", "freeCodeCamp", "1NF, 2NF, 3NF and why normalization matters.", "dbms", "MEDIUM"),
]

PROBLEMS = [
    {
        "slug": "sum-of-two-numbers",
        "title": "Sum of Two Numbers",
        "statement": "Read two integers from standard input and print their sum.\n\nThis warm-up problem checks that your program can read input and print output in the expected format.",
        "constraints": "-10^9 <= a, b <= 10^9",
        "difficulty": "EASY",
        "topic": "basics",
        "tags": ["input-output", "arithmetic", "basics"],
        "hints": ["Read both numbers in the same order they appear.", "Print only the sum - no extra words."],
        "starter": {
            "PYTHON": "# Read two integers and print their sum\na, b = map(int, input().split())\nprint(a + b)\n",
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    long long a, b;
    cin >> a >> b;
    cout << a + b << "\n";
    return 0;
}
''',
            "JAVA": r'''import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        long a = sc.nextLong();
        long b = sc.nextLong();
        System.out.println(a + b);
    }
}
''',
        },
        "tests": [
            ("2 3\n", "5", True, "2 + 3 = 5."),
            ("10 20\n", "30", True, None),
            ("-5 5\n", "0", False, None),
            ("1000000000 1000000000\n", "2000000000", False, None),
        ],
    },
    {
        "slug": "even-or-odd",
        "title": "Even or Odd",
        "statement": 'Read a single integer n and print "Even" if it is divisible by 2, otherwise print "Odd".\n\nZero is even.',
        "constraints": "-10^9 <= n <= 10^9",
        "difficulty": "EASY",
        "topic": "conditionals",
        "tags": ["conditionals", "modulo", "basics"],
        "hints": ["The remainder operator (%) tells you whether a number divides evenly.", "Handle negative numbers: in some languages -3 % 2 is -1, which is still non-zero."],
        "starter": {
            "PYTHON": 'n = int(input())\nif n % 2 == 0:\n    print("Even")\nelse:\n    print("Odd")\n',
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    long long n;
    cin >> n;
    cout << (n % 2 == 0 ? "Even" : "Odd") << "\n";
    return 0;
}
''',
            "JAVA": r'''import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        long n = sc.nextLong();
        System.out.println(n % 2 == 0 ? "Even" : "Odd");
    }
}
''',
        },
        "tests": [
            ("4\n", "Even", True, None),
            ("7\n", "Odd", True, None),
            ("0\n", "Even", False, None),
            ("-3\n", "Odd", False, None),
        ],
    },
    {
        "slug": "fizzbuzz",
        "title": "FizzBuzz",
        "statement": 'Print the numbers from 1 to n, one per line. But for multiples of 3 print "Fizz" instead of the number, for multiples of 5 print "Buzz", and for multiples of both 3 and 5 print "FizzBuzz".',
        "constraints": "1 <= n <= 1000",
        "difficulty": "EASY",
        "topic": "loops",
        "tags": ["loops", "conditionals", "modulo"],
        "hints": ["Check divisibility by 15 (both 3 and 5) first.", "Otherwise check 3, then 5, then print the number."],
        "starter": {
            "PYTHON": 'n = int(input())\nfor i in range(1, n + 1):\n    if i % 15 == 0:\n        print("FizzBuzz")\n    elif i % 3 == 0:\n        print("Fizz")\n    elif i % 5 == 0:\n        print("Buzz")\n    else:\n        print(i)\n',
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    for (int i = 1; i <= n; i++) {
        if (i % 15 == 0) cout << "FizzBuzz";
        else if (i % 3 == 0) cout << "Fizz";
        else if (i % 5 == 0) cout << "Buzz";
        else cout << i;
        cout << "\n";
    }
    return 0;
}
''',
        },
        "tests": [
            ("5\n", "1\n2\nFizz\n4\nBuzz", True, "3 becomes Fizz and 5 becomes Buzz."),
            ("15\n", "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz", False, None),
        ],
    },
    {
        "slug": "reverse-string",
        "title": "Reverse a String",
        "statement": "Read one line of text and print it reversed. The line may contain spaces.",
        "constraints": "1 <= length of the line <= 100000",
        "difficulty": "EASY",
        "topic": "strings",
        "tags": ["strings", "two-pointers"],
        "hints": ["Read the entire line, not just the first word.", "You can reverse by swapping characters from both ends."],
        "starter": {
            "PYTHON": "s = input()\nprint(s[::-1])\n",
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    string s;
    getline(cin, s);
    reverse(s.begin(), s.end());
    cout << s << "\n";
    return 0;
}
''',
        },
        "tests": [
            ("hello\n", "olleh", True, None),
            ("CodeMentor\n", "retneMedoC", True, None),
            ("a\n", "a", False, None),
            ("hello world\n", "dlrow olleh", False, None),
        ],
    },
    {
        "slug": "count-vowels",
        "title": "Count Vowels",
        "statement": "Read one line of text and print how many vowels it contains. Vowels are a, e, i, o, u in both uppercase and lowercase.",
        "constraints": "1 <= length of the line <= 100000",
        "difficulty": "EASY",
        "topic": "strings",
        "tags": ["strings", "loops", "case-insensitive"],
        "hints": ["Convert each character to lowercase before comparing.", "A set of vowels is handy for membership checks."],
        "starter": {
            "PYTHON": 's = input().lower()\ncount = 0\nfor ch in s:\n    if ch in "aeiou":\n        count += 1\nprint(count)\n',
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    string s;
    getline(cin, s);
    int count = 0;
    for (char c : s) {
        char l = tolower(c);
        if (l=='a'||l=='e'||l=='i'||l=='o'||l=='u') count++;
    }
    cout << count << "\n";
    return 0;
}
''',
        },
        "tests": [
            ("hello\n", "2", True, None),
            ("AEIOU\n", "5", True, None),
            ("xyz\n", "0", False, None),
            ("Programming is fun\n", "5", False, None),
        ],
    },
    {
        "slug": "factorial",
        "title": "Factorial",
        "statement": "Read a non-negative integer n and print n! (n factorial). By definition, 0! = 1.",
        "constraints": "0 <= n <= 12",
        "difficulty": "EASY",
        "topic": "recursion",
        "tags": ["recursion", "math", "base-case"],
        "hints": ["The base case is 0! = 1.", "Otherwise n! = n * (n-1)!."],
        "starter": {
            "PYTHON": r'''def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

n = int(input())
print(factorial(n))
''',
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

long long factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}

int main() {
    int n;
    cin >> n;
    cout << factorial(n) << "\n";
    return 0;
}
''',
        },
        "tests": [
            ("5\n", "120", True, None),
            ("0\n", "1", True, None),
            ("1\n", "1", False, None),
            ("12\n", "479001600", False, None),
        ],
    },
    {
        "slug": "fibonacci-number",
        "title": "Nth Fibonacci Number",
        "statement": "The Fibonacci sequence starts 0, 1, 1, 2, 3, 5, 8, ... where each number is the sum of the previous two. Read n and print the nth Fibonacci number (with F(0) = 0 and F(1) = 1).",
        "constraints": "0 <= n <= 30",
        "difficulty": "EASY",
        "topic": "dynamic-programming",
        "tags": ["dynamic-programming", "recursion", "memoization"],
        "hints": ["A naive recursive solution recomputes the same values many times.", "Two variables are enough to build the sequence iteratively."],
        "starter": {
            "PYTHON": "n = int(input())\na, b = 0, 1\nfor _ in range(n):\n    a, b = b, a + b\nprint(a)\n",
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long a = 0, b = 1;
    for (int i = 0; i < n; i++) {
        long long next = a + b;
        a = b;
        b = next;
    }
    cout << a << "\n";
    return 0;
}
''',
        },
        "tests": [
            ("10\n", "55", True, None),
            ("0\n", "0", True, None),
            ("1\n", "1", False, None),
            ("30\n", "832040", False, None),
        ],
    },
    {
        "slug": "binary-search",
        "title": "Binary Search",
        "statement": "You are given a sorted array of n distinct integers and a target value. Print the 0-based index of the target, or -1 if it is not present.\n\nInput format:\n- Line 1: n\n- Line 2: n sorted integers separated by spaces\n- Line 3: target",
        "constraints": "1 <= n <= 100000\n-10^9 <= numbers, target <= 10^9",
        "difficulty": "MEDIUM",
        "topic": "searching",
        "tags": ["binary-search", "arrays", "searching"],
        "hints": ["Keep low and high pointers and halve the range each step.", "Be careful with the loop condition and how you update low/high, or you may loop forever."],
        "starter": {
            "PYTHON": r'''n = int(input())
arr = list(map(int, input().split()))
target = int(input())

lo, hi = 0, n - 1
answer = -1
while lo <= hi:
    mid = (lo + hi) // 2
    if arr[mid] == target:
        answer = mid
        break
    elif arr[mid] < target:
        lo = mid + 1
    else:
        hi = mid - 1
print(answer)
''',
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<long long> arr(n);
    for (auto &x : arr) cin >> x;
    long long target;
    cin >> target;
    int lo = 0, hi = n - 1, answer = -1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (arr[mid] == target) { answer = mid; break; }
        else if (arr[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    cout << answer << "\n";
    return 0;
}
''',
        },
        "tests": [
            ("5\n1 3 5 7 9\n5\n", "2", True, None),
            ("5\n1 3 5 7 9\n10\n", "-1", True, None),
            ("5\n1 3 5 7 9\n1\n", "0", False, None),
            ("5\n1 3 5 7 9\n9\n", "4", False, None),
        ],
    },
    {
        "slug": "two-sum-indices",
        "title": "Two Sum (First Pair)",
        "statement": "Given an array of n integers and a target, find the first pair of indices (i, j) with i < j such that arr[i] + arr[j] = target. Print the two 0-based indices separated by a space. If no pair exists, print -1.\n\nInput format:\n- Line 1: n\n- Line 2: n integers\n- Line 3: target\n\nScan i from 0 upward, and for each i scan j from i+1 upward; the first pair found is the expected answer.",
        "constraints": "2 <= n <= 5000\n-10^9 <= numbers, target <= 10^9",
        "difficulty": "MEDIUM",
        "topic": "arrays",
        "tags": ["arrays", "two-pointers", "hash-map"],
        "hints": ["A brute-force double loop is O(n^2) and is enough here.", "Remember to check the boundary: j must stay below n."],
        "starter": {
            "PYTHON": r'''n = int(input())
arr = list(map(int, input().split()))
target = int(input())

found = False
for i in range(n):
    for j in range(i + 1, n):
        if arr[i] + arr[j] == target:
            print(i, j)
            found = True
            break
    if found:
        break

if not found:
    print(-1)
''',
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<long long> arr(n);
    for (auto &x : arr) cin >> x;
    long long target;
    cin >> target;
    for (int i = 0; i < n; i++) {
        for (int j = i + 1; j < n; j++) {
            if (arr[i] + arr[j] == target) {
                cout << i << " " << j << "\n";
                return 0;
            }
        }
    }
    cout << -1 << "\n";
    return 0;
}
''',
        },
        "tests": [
            ("4\n2 7 11 15\n9\n", "0 1", True, None),
            ("3\n3 2 4\n6\n", "1 2", True, None),
            ("3\n1 2 3\n7\n", "-1", False, None),
            ("4\n5 5 3 3\n10\n", "0 1", False, None),
        ],
    },
    {
        "slug": "maximum-subarray",
        "title": "Maximum Subarray Sum",
        "statement": "Given an array of n integers, find the maximum possible sum of a non-empty contiguous subarray.",
        "constraints": "1 <= n <= 100000\n-10^9 <= numbers <= 10^9",
        "difficulty": "MEDIUM",
        "topic": "arrays",
        "tags": ["arrays", "dynamic-programming", "kadane"],
        "hints": ["Kadane's algorithm keeps a running sum and resets it when it becomes worse than starting fresh.", "The answer can be negative if every number is negative."],
        "starter": {
            "PYTHON": r'''n = int(input())
arr = list(map(int, input().split()))

best = arr[0]
current = arr[0]
for i in range(1, n):
    current = max(arr[i], current + arr[i])
    best = max(best, current)
print(best)
''',
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<long long> arr(n);
    for (auto &x : arr) cin >> x;
    long long best = arr[0], current = arr[0];
    for (int i = 1; i < n; i++) {
        current = max(arr[i], current + arr[i]);
        best = max(best, current);
    }
    cout << best << "\n";
    return 0;
}
''',
        },
        "tests": [
            ("9\n-2 1 -3 4 -1 2 1 -5 4\n", "6", True, "The subarray [4, -1, 2, 1] sums to 6."),
            ("1\n5\n", "5", True, None),
            ("3\n-3 -1 -2\n", "-1", False, None),
            ("5\n1 2 3 4 5\n", "15", False, None),
        ],
    },
    {
        "slug": "sort-numbers",
        "title": "Sort the Numbers",
        "statement": "Read n integers and print them in non-decreasing order, separated by single spaces.",
        "constraints": "1 <= n <= 100000\n-10^9 <= numbers <= 10^9",
        "difficulty": "EASY",
        "topic": "sorting",
        "tags": ["sorting", "arrays"],
        "hints": ["Most languages have a built-in sort. Use it.", "Print a single space between numbers, with no trailing spaces required."],
        "starter": {
            "PYTHON": 'n = int(input())\narr = list(map(int, input().split()))\narr.sort()\nprint(" ".join(map(str, arr)))\n',
            "CPP": r'''#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<long long> arr(n);
    for (auto &x : arr) cin >> x;
    sort(arr.begin(), arr.end());
    for (int i = 0; i < n; i++) {
        if (i) cout << " ";
        cout << arr[i];
    }
    cout << "\n";
    return 0;
}
''',
        },
        "tests": [
            ("5\n5 2 9 1 5\n", "1 2 5 5 9", True, None),
            ("3\n-1 0 1\n", "-1 0 1", True, None),
            ("1\n42\n", "42", False, None),
            ("4\n10 9 8 7\n", "7 8 9 10", False, None),
        ],
    },
]

DEMO_SUBMISSIONS = [
    ("sum-of-two-numbers", "PYTHON", "ACCEPTED", "a, b = map(int, input().split())\nprint(a + b)\n", 6, 4, 4, 100),
    ("even-or-odd", "PYTHON", "ACCEPTED", "n = int(input())\nprint('Even' if n % 2 == 0 else 'Odd')\n", 6, 4, 4, 100),
    ("fizzbuzz", "CPP", "WRONG_ANSWER", "// off-by-one loop\nfor (int i = 1; i <= n; i++) { /* ... */ }\n", 5, 1, 2, 50),
    ("reverse-string", "PYTHON", "ACCEPTED", "print(input()[::-1])\n", 4, 4, 4, 100),
    ("two-sum-indices", "PYTHON", "WRONG_ANSWER", "for i in range(n):\n    for j in range(i+1, n+1):\n        if arr[i] + arr[j] == target: print(i, j)\n", 3, 1, 4, 25),
    ("maximum-subarray", "PYTHON", "PARTIAL_SUCCESS", "current = 0\nbest = 0\nfor x in arr:\n    current = max(0, current + x)\n    best = max(best, current)\nprint(best)\n", 2, 3, 4, 75),
    ("binary-search", "PYTHON", "TIME_LIMIT_EXCEEDED", "for i in range(n):\n    if arr[i] == target:\n        print(i)\n", 1, 0, 4, 0),
    ("factorial", "JAVA", "ACCEPTED", "// recursive factorial\n", 0, 4, 4, 100),
]


def _upsert_user(db, *, email: str, name: str, password: str, role: Role, user_id: str, **extra) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user:
        return user
    user = User(
        id=user_id,
        email=email,
        name=name,
        password_hash=hash_password(password),
        role=role,
        **extra,
    )
    db.add(user)
    db.flush()
    return user


def main() -> None:
    with SessionLocal() as db:
        admin = _upsert_user(
            db,
            email="admin@codementor.dev",
            name="Campus Admin",
            password="Admin@12345",
            role=Role.ADMIN,
            user_id="user-admin",
            department="Computer Science",
            batch="Faculty",
            avatar_color="#1f47f5",
            preferred_languages=["PYTHON", "CPP"],
        )
        demo = _upsert_user(
            db,
            email="student@codementor.dev",
            name="Demo Student",
            password="Student@12345",
            role=Role.STUDENT,
            user_id="user-demo",
            department="Computer Science",
            batch="2026",
            bio="Learning DSA one problem at a time.",
            avatar_color="#0ea5e9",
            preferred_languages=["PYTHON", "CPP", "JAVA"],
        )
        _upsert_user(
            db,
            email="aria@codementor.dev",
            name="Aria Sharma",
            password="Student@12345",
            role=Role.STUDENT,
            user_id="user-aria",
            department="Information Technology",
            batch="2027",
            avatar_color="#8b5cf6",
            preferred_languages=["JAVA", "PYTHON"],
        )
        _upsert_user(
            db,
            email="rahul@codementor.dev",
            name="Rahul Verma",
            password="Student@12345",
            role=Role.STUDENT,
            user_id="user-rahul",
            department="Computer Science",
            batch="2026",
            avatar_color="#f59e0b",
            preferred_languages=["C", "CPP"],
        )

        topic_by_slug: dict[str, Topic] = {}
        for slug, name, description, category in TOPICS:
            topic = db.scalar(select(Topic).where(Topic.slug == slug))
            if topic is None:
                topic = Topic(
                    id=f"topic-{slug}",
                    slug=slug,
                    name=name,
                    description=description,
                    category=TopicCategory(category),
                )
                db.add(topic)
            else:
                topic.name = name
                topic.description = description
                topic.category = TopicCategory(category)
            db.flush()
            topic_by_slug[slug] = topic

        for resource_id, title, rtype, url, provider, description, topic_slug, difficulty in RESOURCES:
            resource = db.get(Resource, resource_id)
            if resource is None:
                resource = Resource(id=resource_id)
                db.add(resource)
            resource.title = title
            resource.type = ResourceType(rtype)
            resource.url = url
            resource.provider = provider
            resource.description = description
            resource.topic_id = topic_by_slug[topic_slug].id
            resource.difficulty = Difficulty(difficulty)
        db.flush()

        problem_by_slug: dict[str, Problem] = {}
        for data in PROBLEMS:
            problem = db.scalar(select(Problem).where(Problem.slug == data["slug"]))
            if problem is None:
                problem = Problem(id=f"problem-{data['slug']}", slug=data["slug"])
                db.add(problem)
            problem.title = data["title"]
            problem.statement = data["statement"]
            problem.constraints = data["constraints"]
            problem.difficulty = Difficulty(data["difficulty"])
            problem.topic_id = topic_by_slug[data["topic"]].id
            problem.tags = data["tags"]
            problem.hints = data["hints"]
            problem.starter_code = data["starter"]
            problem.time_limit_ms = 2000
            problem.memory_limit_mb = 256
            problem.is_published = True
            problem.created_by_id = admin.id
            db.flush()

            for existing in list(problem.test_cases):
                db.delete(existing)
            db.flush()
            for index, (test_input, expected, is_sample, explanation) in enumerate(data["tests"]):
                db.add(
                    TestCase(
                        id=f"tc-{data['slug']}-{index}",
                        problem_id=problem.id,
                        input=test_input,
                        expected_output=expected,
                        is_sample=is_sample,
                        order=index + 1,
                        explanation=explanation,
                    )
                )
            db.flush()
            problem_by_slug[data["slug"]] = problem

        existing_submissions = db.scalar(
            select(func.count())
            .select_from(Submission)
            .where(Submission.user_id == demo.id)
        ) or 0
        if existing_submissions == 0:
            now = datetime.now(timezone.utc)
            for slug, language, status, code, days_ago, passed, total, score in DEMO_SUBMISSIONS:
                problem = problem_by_slug.get(slug)
                if not problem:
                    continue
                db.add(
                    Submission(
                        user_id=demo.id,
                        problem_id=problem.id,
                        kind=SubmissionKind.SUBMIT,
                        language=Language(language),
                        source_code=code,
                        status=JobStatus(status),
                        passed_tests=passed,
                        total_tests=total,
                        score=score,
                        execution_time_ms=40 + days_ago * 7,
                        memory_kb=12000,
                        runner="seed",
                        created_at=now - timedelta(days=days_ago),
                    )
                )
            db.flush()

        weak_seeds = [
            ("ARRAYS", "Arrays & Lists", 3),
            ("LOOPS", "Loops", 2),
            ("COMPLEXITY", "Time & Space Complexity", 2),
        ]
        for key, label, count in weak_seeds:
            pattern = db.scalar(
                select(MistakePattern).where(
                    MistakePattern.user_id == demo.id, MistakePattern.key == key
                )
            )
            if pattern is None:
                my_pattern = MistakePattern
                pattern = my_pattern(
                    user_id=demo.id,
                    key=key,
                    category=TopicCategory(key),
                    label=label,
                    count=count,
                )
                db.add(pattern)
            else:
                pattern.count = count
                pattern.label = label
                pattern.last_seen_at = datetime.now(timezone.utc)

        recs = [
            ("rec-demo-arrays-topic", RecommendationType.TOPIC, "Review the core ideas of Arrays & Lists", "You made repeated boundary-condition errors in array traversal. A short review of zero-based indexing will help.", "arrays", None, None, 3),
            ("rec-demo-arrays-resource", RecommendationType.RESOURCE, "Arrays and boundary conditions", "Chosen because you have had repeated array traversal mistakes. This video focuses on off-by-one errors.", "arrays", "res-arrays-2", None, 3),
            ("rec-demo-arrays-problem", RecommendationType.PROBLEM, "Maximum Subarray Sum", "Targeted practice for array traversal at a comfortable difficulty.", "arrays", None, "maximum-subarray", 3),
            ("rec-demo-loops-topic", RecommendationType.TOPIC, "Review the core ideas of Loops", "Repeated loop-boundary issues appeared across two submissions. Focus on loop conditions and counters.", "loops", None, None, 2),
            ("rec-demo-complexity-topic", RecommendationType.TOPIC, "Review the core ideas of Time & Space Complexity", "One solution exceeded the time limit. Learning to estimate Big-O will help you choose efficient approaches.", "complexity", "res-complexity-1", None, 2),
        ]
        for rec_id, rtype, title, reason, topic_slug, resource_id, problem_slug, priority in recs:
            recommendation = db.get(Recommendation, rec_id)
            if recommendation is None:
                recommendation = Recommendation(
                    id=rec_id,
                    user_id=demo.id,
                    type=rtype,
                    status=RecommendationStatus.SUGGESTED,
                )
                db.add(recommendation)
            recommendation.title = title
            recommendation.reason = reason
            recommendation.topic_id = topic_by_slug[topic_slug].id
            recommendation.resource_id = resource_id
            recommendation.problem_id = (
                problem_by_slug[problem_slug].id if problem_slug else None
            )
            recommendation.priority = priority

        db.commit()

    print("Seed complete.")
    print("Admin:   admin@codementor.dev / Admin@12345")
    print("Student: student@codementor.dev / Student@12345")


if __name__ == "__main__":
    main()
