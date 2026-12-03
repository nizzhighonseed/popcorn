TOPIC_LABELS: dict[str, str] = {
    "BASICS": "Programming Basics",
    "SYNTAX": "Syntax",
    "LOOPS": "Loops",
    "CONDITIONALS": "Conditionals",
    "ARRAYS": "Arrays",
    "STRINGS": "Strings",
    "RECURSION": "Recursion",
    "OOP": "Object-Oriented Programming",
    "DSA": "Data Structures & Algorithms",
    "ALGORITHMS": "Algorithms",
    "SEARCHING": "Searching",
    "SORTING": "Sorting",
    "TREES": "Trees",
    "GRAPHS": "Graphs",
    "DYNAMIC_PROGRAMMING": "Dynamic Programming",
    "DBMS": "DBMS",
    "COMPLEXITY": "Time & Space Complexity",
    "DEBUGGING": "Debugging",
    "MATH": "Math",
}

DIFFICULTY_RANK = {"EASY": 0, "MEDIUM": 1, "HARD": 2}

LANGUAGE_LABELS = {
    "C": "C (C11)",
    "CPP": "C++ 17",
    "JAVA": "Java 17",
    "PYTHON": "Python 3",
    "JAVASCRIPT": "JavaScript (Node)",
    "CSHARP": "C#",
}

DEFAULT_SOURCES = {
    "PYTHON": (
        "import sys\n\n"
        "def solve():\n"
        "    data = sys.stdin.read()\n"
        "    # Your code here\n"
        "    pass\n\n"
        'if __name__ == "__main__":\n'
        "    solve()\n"
    ),
    "CPP": (
        "#include <bits/stdc++.h>\n"
        "using namespace std;\n\n"
        "int main() {\n"
        "    ios::sync_with_stdio(false);\n"
        "    cin.tie(nullptr);\n"
        "    // Your code here\n"
        "    return 0;\n"
        "}\n"
    ),
    "C": "#include <stdio.h>\n\nint main(void) {\n    // Your code here\n    return 0;\n}\n",
    "JAVA": (
        "import java.util.*;\n\n"
        "public class Main {\n"
        "    public static void main(String[] args) {\n"
        "        Scanner sc = new Scanner(System.in);\n"
        "        // Your code here\n"
        "    }\n"
        "}\n"
    ),
    "JAVASCRIPT": (
        'const fs = require("fs");\n\n'
        "function solve(input) {\n"
        "  // Your code here\n"
        '  return "";\n'
        "}\n\n"
        'const data = fs.readFileSync(0, "utf8");\n'
        'process.stdout.write(String(solve(data)) + "\\n");\n'
    ),
    "CSHARP": (
        "using System;\n\n"
        "public class Program {\n"
        "    public static void Main() {\n"
        "        // Your code here\n"
        "    }\n"
        "}\n"
    ),
}
