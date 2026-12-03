export interface StudyRoomConfig {
  id: string;
  name: string;
  topic: string;
  description: string;
  difficulty: "Easygoing" | "Focused" | "Stretch";
  language: "PYTHON" | "JAVASCRIPT" | "CPP";
  sourceCode: string;
  previewPeople: { name: string; initials: string; color: string }[];
}

// Fictional identities are used only to illustrate the room cards before joining.
export const STUDY_ROOMS: StudyRoomConfig[] = [
  {
    id: "loop-lab",
    name: "Loop Lab",
    topic: "Arrays & loops",
    description: "Trace the last iteration, test edge cases, and compare ways to scan a list.",
    difficulty: "Easygoing",
    language: "PYTHON",
    sourceCode: "def find_target(items, target):\n    for index, item in enumerate(items):\n        if item == target:\n            return index\n    return -1\n",
    previewPeople: [
      { name: "Ari", initials: "AR", color: "#a296ff" },
      { name: "Mika", initials: "MK", color: "#ff806f" },
      { name: "Jules", initials: "JL", color: "#72bce8" },
    ],
  },
  {
    id: "data-den",
    name: "Data Den",
    topic: "Lists & dictionaries",
    description: "Talk through a data structure choice before you commit it to code.",
    difficulty: "Focused",
    language: "PYTHON",
    sourceCode: "def tally_words(words):\n    counts = {}\n    for word in words:\n        counts[word] = counts.get(word, 0) + 1\n    return counts\n",
    previewPeople: [
      { name: "Sam", initials: "SM", color: "#ffd166" },
      { name: "Noor", initials: "NR", color: "#75d2b1" },
    ],
  },
  {
    id: "syntax-snack",
    name: "Syntax Snack Bar",
    topic: "Programming basics",
    description: "A relaxed place to ask the small syntax question you have been sitting on.",
    difficulty: "Easygoing",
    language: "JAVASCRIPT",
    sourceCode: "function greet(name) {\n  const message = `Hi, ${name}!`;\n  return message;\n}\n",
    previewPeople: [
      { name: "Cam", initials: "CM", color: "#ff9b8c" },
      { name: "Lee", initials: "LE", color: "#9adcf7" },
    ],
  },
  {
    id: "algorithm-corner",
    name: "Algorithm Corner",
    topic: "Search & sort",
    description: "Compare approaches and explain the trade-offs out loud.",
    difficulty: "Stretch",
    language: "CPP",
    sourceCode: "int binarySearch(vector<int>& values, int target) {\n    int left = 0;\n    int right = values.size() - 1;\n    // keep the search window honest\n    return -1;\n}\n",
    previewPeople: [
      { name: "Rae", initials: "RA", color: "#b5aaff" },
      { name: "Dev", initials: "DV", color: "#ff806f" },
      { name: "Toni", initials: "TN", color: "#72bce8" },
      { name: "Jo", initials: "JO", color: "#ffd166" },
    ],
  },
];
