import { readFileSync } from "node:fs";
import crypto from "node:crypto";
import { pool } from "../src/database/client.js";

if (!pool) {
  throw new Error("DATABASE_URL must be configured before seeding platform content.");
}

const personalityModule = JSON.parse(
  readFileSync(new URL("../src/data/personalityModule.json", import.meta.url), "utf8"),
);

const CODING_PROBLEMS = [
  {
    topicSlug: "arrays-basics-searching",
    slug: "two-sum-indices",
    title: "Two Sum",
    difficulty: "EASY",
    description: "Given an integer array `nums` and an integer `target`, return the indices of the two distinct elements whose sum equals `target`. Assume each input has exactly one solution.",
    constraints: "2 <= nums.length <= 10^5\n-10^9 <= nums[i], target <= 10^9",
    examples: [
      { input: "nums = [2, 7, 11, 15], target = 9", output: "[0, 1]", explanation: "nums[0] + nums[1] = 2 + 7 = 9." },
      { input: "nums = [3, 2, 4], target = 6", output: "[1, 2]", explanation: "nums[1] + nums[2] = 2 + 4 = 6." },
    ],
    starterCode: {
      JavaScript: "function twoSum(nums, target) {\n  // Write your solution\n}\n",
      Python: "def two_sum(nums, target):\n    # Write your solution\n    pass\n",
      Java: "class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        return new int[]{};\n    }\n}\n",
      "C++": "vector<int> twoSum(vector<int>& nums, int target) {\n    return {};\n}\n",
    },
    hints: [
      "Think about what value you need to pair with the current element `num`.",
      "Can a hash map store previously seen numbers and their indices for O(1) lookup?",
    ],
    expectedComplexity: "Time: O(n) | Space: O(n)",
  },
  {
    topicSlug: "strings-manipulation-patterns",
    slug: "valid-palindrome-check",
    title: "Valid Palindrome",
    difficulty: "EASY",
    description: "Given a string `s`, return `true` if it reads the same forward and backward after converting all uppercase letters into lowercase letters and removing all non-alphanumeric characters.",
    constraints: "1 <= s.length <= 2 * 10^5\nString consists of printable ASCII characters.",
    examples: [
      { input: 's = "A man, a plan, a canal: Panama"', output: "true", explanation: '"amanaplanacanalpanama" is a palindrome.' },
      { input: 's = "race a car"', output: "false", explanation: '"raceacar" is not a palindrome.' },
    ],
    starterCode: {
      JavaScript: "function isPalindrome(s) {\n  // Use two pointers\n}\n",
      Python: "def is_palindrome(s):\n    pass\n",
      Java: "class Solution {\n    public boolean isPalindrome(String s) {\n        return false;\n    }\n}\n",
    },
    hints: [
      "Place one pointer at the start and one at the end of the string.",
      "Skip non-alphanumeric characters before comparing lowercase values.",
    ],
    expectedComplexity: "Time: O(n) | Space: O(1)",
  },
  {
    topicSlug: "binary-search-variants",
    slug: "first-last-position-sorted",
    title: "Search Insert Position",
    difficulty: "EASY",
    description: "Given a sorted array of distinct integers and a `target` value, return the index if the target is found. If not, return the index where it would be inserted in sorted order.",
    constraints: "1 <= nums.length <= 10^4\nMust run in O(log n) time complexity.",
    examples: [
      { input: "nums = [1, 3, 5, 6], target = 5", output: "2" },
      { input: "nums = [1, 3, 5, 6], target = 2", output: "1" },
    ],
    starterCode: {
      JavaScript: "function searchInsert(nums, target) {\n  // Write O(log n) binary search\n}\n",
      Python: "def search_insert(nums, target):\n    pass\n",
    },
    hints: [
      "Track `left = 0` and `right = nums.length - 1`.",
      "When the loop ends without finding `target`, `left` holds the exact insertion index.",
    ],
    expectedComplexity: "Time: O(log n) | Space: O(1)",
  },
  {
    topicSlug: "sliding-window-two-pointers",
    slug: "longest-substring-unique",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "MEDIUM",
    description: "Given a string `s`, find the length of the longest substring that contains no duplicate characters.",
    constraints: "0 <= s.length <= 5 * 10^4",
    examples: [
      { input: 's = "abcabcbb"', output: "3", explanation: 'The answer is "abc", length 3.' },
      { input: 's = "bbbbb"', output: "1" },
    ],
    starterCode: {
      JavaScript: "function lengthOfLongestSubstring(s) {\n  // Maintain a sliding window\n}\n",
      Python: "def length_of_longest_substring(s):\n    pass\n",
    },
    hints: [
      "Expand the right boundary one character at a time while tracking seen character indices.",
      "When a duplicate falls inside the current window, advance `left` past its previous index.",
    ],
    expectedComplexity: "Time: O(n) | Space: O(min(n, charset))",
  },
  {
    topicSlug: "stacks-queues-implementation-applications",
    slug: "balanced-parentheses",
    title: "Valid Parentheses",
    difficulty: "EASY",
    description: "Given a string `s` containing only `(`, `)`, `{`, `}`, `[`, and `]`, determine whether the brackets are closed in the correct order.",
    constraints: "1 <= s.length <= 10^4",
    examples: [
      { input: 's = "({[]})"', output: "true" },
      { input: 's = "([)]"', output: "false" },
    ],
    starterCode: {
      JavaScript: "function isValid(s) {\n  // Use a stack\n}\n",
      Python: "def is_valid(s):\n    pass\n",
    },
    hints: [
      "Push opening brackets onto a stack.",
      "When encountering a closing bracket, confirm the top of the stack holds its matching opener.",
    ],
    expectedComplexity: "Time: O(n) | Space: O(n)",
  },
  {
    topicSlug: "dynamic-programming-fundamentals",
    slug: "climbing-stairs-ways",
    title: "Climbing Stairs",
    difficulty: "EASY",
    description: "You are climbing a staircase of `n` steps. Each time you can climb 1 or 2 steps. Return how many distinct ways you can reach the top.",
    constraints: "1 <= n <= 45",
    examples: [
      { input: "n = 3", output: "3", explanation: "1+1+1, 1+2, or 2+1." },
      { input: "n = 2", output: "2" },
    ],
    starterCode: {
      JavaScript: "function climbStairs(n) {\n  // Dynamic programming / Fibonacci recurrence\n}\n",
      Python: "def climb_stairs(n):\n    pass\n",
    },
    hints: [
      "To reach step `i`, your last move was either from `i - 1` or `i - 2`.",
      "Optimize space by keeping only the previous two values instead of an entire array.",
    ],
    expectedComplexity: "Time: O(n) | Space: O(1)",
  },
];

const COMPANY_PROFILES = [
  {
    slug: "tcs",
    industry: "IT Services & Consulting",
    difficulty: "MEDIUM",
    overview: "Structured campus hiring focusing on quantitative aptitude, verbal reasoning, programming logic, and hands-on coding fundamentals.",
    hiringPattern: "Online Aptitude + Coding Round → Technical Interview → Managerial / HR Interview",
    focusAreas: ["Quantitative Aptitude", "Logical Reasoning", "Data Structures & Algorithms", "SQL & DBMS", "Communication"],
    rounds: [
      { name: "Online Assessment", description: "Timed numerical, verbal, reasoning, and coding problem solving." },
      { name: "Technical Interview", description: "Core CS concepts (OOP, DBMS, OS), coding walk-through, and academic projects." },
      { name: "HR & Managerial", description: "Role fit, teamwork scenarios, flexibility, and communication clarity." },
    ],
    checklist: [
      { key: "aptitude", label: "Practice timed quantitative & logical reasoning sets" },
      { key: "coding", label: "Solve arrays, strings, and basic DP problems" },
      { key: "cs-core", label: "Revise OOP, DBMS normalization, and SQL joins" },
      { key: "projects", label: "Prepare a clear 2-minute explanation of your main project" },
      { key: "hr", label: "Rehearse common behavioral and teamwork answers" },
    ],
    resources: [
      { label: "Aptitude Learning Domain", path: "/roadmap" },
      { label: "Coding Practice Workspace", path: "/coding" },
      { label: "Mock Interview Practice", path: "/interviews" },
    ],
  },
  {
    slug: "infosys",
    industry: "IT Services & Digital Consulting",
    difficulty: "MEDIUM",
    overview: "Campus preparation emphasizes analytical reasoning, pseudocode debugging, verbal accuracy, and structured problem solving.",
    hiringPattern: "Aptitude & Pseudocode Test → Technical Interview → HR Interview",
    focusAreas: ["Logical Deduction", "Pseudocode Analysis", "Verbal Ability", "Core Programming", "SQL"],
    rounds: [
      { name: "Online Test", description: "Reasoning, mathematical ability, verbal ability, and pseudocode puzzles." },
      { name: "Technical Interview", description: "Project architecture, language fundamentals, and database queries." },
      { name: "HR Discussion", description: "Communication, adaptability, and career goals." },
    ],
    checklist: [
      { key: "pseudocode", label: "Review loops, recursion, and bit-manipulation output tracing" },
      { key: "reasoning", label: "Practice syllogisms, blood relations, and coding-decoding" },
      { key: "verbal", label: "Refresh grammar and reading comprehension" },
      { key: "dbms", label: "Practice SQL aggregations and indexing basics" },
      { key: "mock", label: "Complete one mock interview session" },
    ],
    resources: [
      { label: "Aptitude & Communication Roadmap", path: "/roadmap" },
      { label: "Timed Assessments", path: "/assessments" },
    ],
  },
  {
    slug: "capgemini",
    industry: "IT Services & Engineering",
    difficulty: "MEDIUM",
    overview: "Balanced evaluation combining pseudocode logic, English communication, game-based cognitive reasoning, and technical fundamentals.",
    hiringPattern: "Pseudocode & English Test → Cognitive / Technical Assessment → Interview",
    focusAreas: ["Pseudocode", "English Communication", "Data Structures", "Problem Solving", "Teamwork"],
    rounds: [
      { name: "Technical & Pseudocode", description: "Code tracing, OOP concepts, and basic DSA MCQs." },
      { name: "Communication Round", description: "Reading, listening, and structured speaking fluency." },
      { name: "Interview", description: "Hands-on project discussion and behavioral fit." },
    ],
    checklist: [
      { key: "pseudo", label: "Trace C/Java/Python pseudocode accurately under time pressure" },
      { key: "comm", label: "Practice reading and speaking clarity exercises" },
      { key: "dsa", label: "Review stacks, queues, arrays, and sorting" },
      { key: "project", label: "Prepare trade-offs and design decisions from your projects" },
    ],
    resources: [
      { label: "Communication Practice", path: "/roadmap" },
      { label: "Coding Practice", path: "/coding" },
    ],
  },
  {
    slug: "hcltech",
    industry: "Technology & Engineering Services",
    difficulty: "MEDIUM",
    overview: "Focuses on strong fundamentals in aptitude, computer networks, operating systems, DBMS, and clean coding.",
    hiringPattern: "Aptitude & Technical Online Test → Technical Interview → HR Interview",
    focusAreas: ["OS & Networks", "DBMS & SQL", "Aptitude", "Programming Basics", "Communication"],
    rounds: [
      { name: "Online Assessment", description: "Quantitative aptitude, logical reasoning, and CS fundamentals." },
      { name: "Technical Round", description: "OOP, memory management, SQL queries, and problem solving." },
      { name: "HR Round", description: "Work ethic, collaboration, and career expectations." },
    ],
    checklist: [
      { key: "aptitude", label: "Practice averages, algebra, and logical puzzles" },
      { key: "core", label: "Revise OS processes, threads, and TCP/IP basics" },
      { key: "coding", label: "Complete 3 array/string coding problems" },
      { key: "behavioral", label: "Review STAR-method behavioral stories" },
    ],
    resources: [
      { label: "Learning Roadmap", path: "/roadmap" },
      { label: "Assessments", path: "/assessments" },
    ],
  },
  {
    slug: "cognizant",
    industry: "IT Services & Consulting",
    difficulty: "MEDIUM",
    overview: "Evaluates communication fluency, analytical reasoning, SQL, and practical coding ability for early-career engineering roles.",
    hiringPattern: "Communication & Aptitude → Technical / Coding Test → Interview",
    focusAreas: ["SQL & Databases", "Core Java / Python / JS", "Aptitude", "Verbal Fluency", "Debugging"],
    rounds: [
      { name: "Communication Assessment", description: "Grammar, listening comprehension, and spoken clarity." },
      { name: "Technical Assessment", description: "Aptitude, SQL queries, and coding problems." },
      { name: "Technical + HR Interview", description: "End-to-end project walk-through and fundamental questions." },
    ],
    checklist: [
      { key: "sql", label: "Practice GROUP BY, HAVING, subqueries, and joins" },
      { key: "code", label: "Solve string and sliding-window problems" },
      { key: "comm", label: "Rehearse clear, concise spoken responses" },
      { key: "resume", label: "Align project bullet points with measurable contributions" },
    ],
    resources: [
      { label: "Coding Practice", path: "/coding" },
      { label: "AI Mock Interview", path: "/interviews" },
    ],
  },
  {
    slug: "wipro",
    industry: "IT Services & Consulting",
    difficulty: "MEDIUM",
    overview: "Tests foundational quantitative aptitude, logical reasoning, written communication, and programming basics.",
    hiringPattern: "Online Aptitude + Written Communication + Coding → Interview",
    focusAreas: ["Quantitative Aptitude", "Written Communication", "Basic DSA", "OOP Principles", "SQL"],
    rounds: [
      { name: "Online Test", description: "Aptitude, logical reasoning, verbal ability, and essay writing." },
      { name: "Coding Section", description: "Array, string, or math-based programming tasks." },
      { name: "Interview", description: "Core fundamentals and teamwork discussion." },
    ],
    checklist: [
      { key: "essay", label: "Practice structured short essay writing (intro, body, conclusion)" },
      { key: "quant", label: "Drill time-bound arithmetic and algebra problems" },
      { key: "coding", label: "Solve 3 beginner coding problems cleanly" },
      { key: "interview", label: "Review OOP pillars and project challenges" },
    ],
    resources: [
      { label: "Practice & Learn", path: "/practice" },
      { label: "Timed Assessments", path: "/assessments" },
    ],
  },
  {
    slug: "deloitte",
    industry: "Consulting & Advisory",
    difficulty: "MEDIUM",
    overview: "Emphasizes structured business thinking, analytical accuracy, communication, and situational judgment alongside technical literacy.",
    hiringPattern: "Aptitude & Verbal Assessment → Technical / Case Interview → HR Interview",
    focusAreas: ["Analytical Reasoning", "Business Communication", "Situational Judgment", "SQL & Analytics", "Problem Structuring"],
    rounds: [
      { name: "Online Assessment", description: "Quantitative, logical reasoning, verbal, and technical MCQs." },
      { name: "Interview", description: "Structured problem-solving, project impact, and stakeholder communication." },
      { name: "Final Fit", description: "Leadership habits, values alignment, and collaboration." },
    ],
    checklist: [
      { key: "personality", label: "Complete Personality & soft-skills lessons" },
      { key: "case", label: "Practice structuring ambiguous problem statements" },
      { key: "comm", label: "Polish concise business-focused project summaries" },
      { key: "sql", label: "Review analytical SQL and data basics" },
    ],
    resources: [
      { label: "Personality Lessons", path: "/practice" },
      { label: "Mock Interview", path: "/interviews" },
    ],
  },
  {
    slug: "accenture",
    industry: "IT Consulting & Managed Services",
    difficulty: "MEDIUM",
    overview: "Covers cognitive ability, technical pseudocode, MS Office / cloud basics, communication, and practical coding rounds.",
    hiringPattern: "Cognitive & Technical Test → Coding Round → Communication → Interview",
    focusAreas: ["Cognitive Ability", "Pseudocode", "Cloud & Networking Basics", "Coding", "Communication"],
    rounds: [
      { name: "Cognitive & Technical", description: "Abstract reasoning, English ability, pseudocode, and cloud/network MCQs." },
      { name: "Coding Assessment", description: "Two hands-on programming problems." },
      { name: "Interview", description: "Project deep dive, adaptability, and collaboration." },
    ],
    checklist: [
      { key: "cloud", label: "Review cloud service models (IaaS/PaaS/SaaS) and networking basics" },
      { key: "pseudo", label: "Practice pseudocode tracing" },
      { key: "coding", label: "Practice arrays, hash maps, and string parsing" },
      { key: "comm", label: "Run a mock behavioral interview" },
    ],
    resources: [
      { label: "Learning Roadmap", path: "/roadmap" },
      { label: "Coding Practice", path: "/coding" },
    ],
  },
  {
    slug: "ibm",
    industry: "Enterprise Software, Cloud & AI",
    difficulty: "HARD",
    overview: "Places strong emphasis on algorithmic thinking, software engineering fundamentals, distributed systems awareness, and clear communication.",
    hiringPattern: "Coding Assessment → Technical Interview → Behavioral / Hiring Manager Interview",
    focusAreas: ["Algorithms & Complexity", "REST APIs & Backend", "Cloud & DevOps", "Databases", "Behavioral Fit"],
    rounds: [
      { name: "Coding Assessment", description: "Algorithmic problems requiring clean edge-case handling and optimal complexity." },
      { name: "Technical Interview", description: "System concepts, APIs, testing, debugging, and project architecture." },
      { name: "Behavioral Interview", description: "Ownership, learning agility, and teamwork scenarios." },
    ],
    checklist: [
      { key: "algo", label: "Practice sliding window, binary search, and DP patterns" },
      { key: "api", label: "Review REST principles, HTTP status codes, and API security" },
      { key: "complexity", label: "Practice time and space complexity justifications" },
      { key: "star", label: "Prepare 3 concrete STAR examples from team projects" },
    ],
    resources: [
      { label: "Coding Practice Workspace", path: "/coding" },
      { label: "AI Mock Interview", path: "/interviews" },
    ],
  },
];

const ACHIEVEMENTS = [
  {
    slug: "first-lesson-complete",
    title: "First Step",
    description: "Complete your first guided learning lesson.",
    category: "Learning",
    icon: "bookOpen",
    metricKey: "completed_lessons",
    threshold: 1,
    sortOrder: 0,
  },
  {
    slug: "lesson-streak-3",
    title: "Consistent Learner",
    description: "Complete 3 guided learning lessons.",
    category: "Learning",
    icon: "layers",
    metricKey: "completed_lessons",
    threshold: 3,
    sortOrder: 1,
  },
  {
    slug: "first-assessment",
    title: "Exam Ready",
    description: "Submit your first formal or practice assessment.",
    category: "Assessments",
    icon: "assessment",
    metricKey: "submitted_assessments",
    threshold: 1,
    sortOrder: 2,
  },
  {
    slug: "assessments-3",
    title: "Dedicated Tester",
    description: "Complete 3 assessments.",
    category: "Assessments",
    icon: "target",
    metricKey: "submitted_assessments",
    threshold: 3,
    sortOrder: 3,
  },
  {
    slug: "high-scorer",
    title: "High Achiever",
    description: "Score 80% or higher on any submitted assessment.",
    category: "Performance",
    icon: "achievement",
    metricKey: "high_score_assessments",
    threshold: 1,
    sortOrder: 4,
  },
  {
    slug: "first-coding-save",
    title: "Problem Solver",
    description: "Submit your first coding solution in Coding Practice.",
    category: "Coding",
    icon: "code",
    metricKey: "coding_submissions",
    threshold: 1,
    sortOrder: 5,
  },
  {
    slug: "first-mock-interview",
    title: "Interview Pioneer",
    description: "Complete a mock interview session.",
    category: "Interviews",
    icon: "interview",
    metricKey: "completed_interviews",
    threshold: 1,
    sortOrder: 6,
  },
  {
    slug: "company-prep-5",
    title: "Company Focused",
    description: "Complete 5 company preparation checklist items.",
    category: "Companies",
    icon: "company",
    metricKey: "company_checklist_items",
    threshold: 5,
    sortOrder: 7,
  },
];

const STARTER_ASSESSMENTS = [
  {
    topicSlug: "algebra",
    title: "Algebra Fundamentals — Timed Examination",
    description: "Core linear equations, quadratics, ratios, and algebraic identities for placement aptitude.",
    difficulty: "EASY",
    examMode: "FORMAL",
    timeLimitSeconds: 600,
    negativeMarks: 0.25,
    passingPercentage: 60,
    proctoringEnabled: true,
    questions: [
      {
        questionType: "SINGLE_MCQ",
        difficulty: "EASY",
        prompt: "If 3x + 7 = 22, what is the value of x?",
        options: [{ id: "a", label: "3" }, { id: "b", label: "5" }, { id: "c", label: "6" }, { id: "d", label: "7" }],
        correctAnswer: "b",
        explanation: "Subtract 7 from both sides to get 3x = 15, then divide by 3 to obtain x = 5.",
        conceptTags: ["linear-equations"],
        marks: 1,
      },
      {
        questionType: "SINGLE_MCQ",
        difficulty: "EASY",
        prompt: "If a + b = 10 and a - b = 4, what is the value of a × b?",
        options: [{ id: "a", label: "18" }, { id: "b", label: "21" }, { id: "c", label: "24" }, { id: "d", label: "28" }],
        correctAnswer: "b",
        explanation: "Adding the two equations gives 2a = 14 ⇒ a = 7, so b = 3. Therefore a × b = 21.",
        conceptTags: ["simultaneous-equations"],
        marks: 1,
      },
      {
        questionType: "NUMERICAL",
        difficulty: "MEDIUM",
        prompt: "What is the positive root of the quadratic equation x² - 5x - 14 = 0?",
        options: null,
        correctAnswer: 7,
        tolerance: 0.01,
        explanation: "Factoring gives (x - 7)(x + 2) = 0, so the roots are 7 and -2. The positive root is 7.",
        conceptTags: ["quadratics"],
        marks: 2,
      },
      {
        questionType: "TRUE_FALSE",
        difficulty: "EASY",
        prompt: "For any real numbers a and b, (a + b)² is equal to a² + b².",
        options: null,
        correctAnswer: false,
        explanation: "(a + b)² = a² + 2ab + b², so the statement is false unless ab = 0.",
        conceptTags: ["algebraic-identities"],
        marks: 1,
      },
      {
        questionType: "SINGLE_MCQ",
        difficulty: "MEDIUM",
        prompt: "The ratio of two numbers is 3:5 and their sum is 64. What is the larger number?",
        options: [{ id: "a", label: "24" }, { id: "b", label: "32" }, { id: "c", label: "40" }, { id: "d", label: "48" }],
        correctAnswer: "c",
        explanation: "Total parts = 3 + 5 = 8. One part = 64 / 8 = 8. Larger number = 5 × 8 = 40.",
        conceptTags: ["ratios"],
        marks: 1,
      },
    ],
  },
  {
    topicSlug: "agile-project-management",
    title: "Agile & Project Habits — Practice Quiz",
    description: "Flexible untimed practice check covering sprint habits, dependencies, and feedback cycles.",
    difficulty: "EASY",
    examMode: "PRACTICE",
    timeLimitSeconds: null,
    negativeMarks: 0,
    passingPercentage: 60,
    proctoringEnabled: false,
    questions: [
      {
        questionType: "SINGLE_MCQ",
        difficulty: "EASY",
        prompt: "What is the primary purpose of keeping work-in-progress small on a task board?",
        options: [
          { id: "a", label: "To reduce team meetings completely" },
          { id: "b", label: "To finish tasks faster and expose blockers early" },
          { id: "c", label: "To avoid assigning clear owners" },
          { id: "d", label: "To eliminate the need for review" },
        ],
        correctAnswer: "b",
        explanation: "Limiting work-in-progress helps teams complete work steadily and spot bottlenecks immediately.",
        conceptTags: ["workflow", "kanban"],
        marks: 1,
      },
      {
        questionType: "MULTIPLE_SELECT",
        difficulty: "MEDIUM",
        prompt: "Which statements reflect effective short-cycle team check-ins?",
        options: [
          { id: "a", label: "Highlight what moved forward" },
          { id: "b", label: "Surface blockers early" },
          { id: "c", label: "Blame individuals for changing estimates" },
          { id: "d", label: "Clarify the next concrete step" },
        ],
        correctAnswer: ["a", "b", "d"],
        explanation: "Effective check-ins align progress, blockers, and next steps without blame.",
        conceptTags: ["check-ins", "collaboration"],
        marks: 2,
      },
      {
        questionType: "TRUE_FALSE",
        difficulty: "EASY",
        prompt: "A retrospective focuses on how the team worked together to identify improvements for the next cycle.",
        options: null,
        correctAnswer: true,
        explanation: "Reviews inspect the deliverable; retrospectives inspect the team's process for continuous improvement.",
        conceptTags: ["retrospective"],
        marks: 1,
      },
    ],
  },
];

function hashQuestion(nodeId, type, prompt) {
  return crypto
    .createHash("sha256")
    .update(`${nodeId}::${type}::${prompt.toLowerCase().replace(/\s+/g, " ").trim()}`)
    .digest("hex");
}

const client = await pool.connect();
try {
  await client.query("BEGIN");

  // 1. Seed Personality lessons into learning_topics & learning_lessons
  const topicNodesRes = await client.query(
    `SELECT id, slug, node_type FROM roadmap_nodes WHERE is_published = TRUE`,
  );
  const nodeBySlug = new Map(topicNodesRes.rows.map((r) => [r.slug, r]));

  let seededTopics = 0;
  let seededLessons = 0;
  for (const topic of personalityModule.topics) {
    const node = nodeBySlug.get(topic.slug);
    if (!node) continue;

    const overviewJson = { overview: topic.overview, objectives: topic.objectives };
    const topicRes = await client.query(
      `INSERT INTO learning_topics (roadmap_node_id, overview_json, is_published)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (roadmap_node_id) DO UPDATE
         SET overview_json = EXCLUDED.overview_json, is_published = TRUE, updated_at = NOW()
       RETURNING id`,
      [node.id, JSON.stringify(overviewJson)],
    );
    const learningTopicId = topicRes.rows[0].id;
    seededTopics += 1;

    for (const lesson of topic.lessons) {
      await client.query(
        `INSERT INTO learning_lessons
           (learning_topic_id, slug, title, sort_order, content_json, evaluation_json, is_published)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         ON CONFLICT (learning_topic_id, slug) DO UPDATE
           SET title = EXCLUDED.title,
               sort_order = EXCLUDED.sort_order,
               content_json = EXCLUDED.content_json,
               evaluation_json = EXCLUDED.evaluation_json,
               is_published = TRUE,
               updated_at = NOW()`,
        [
          learningTopicId,
          lesson.slug,
          lesson.title,
          lesson.sortOrder,
          JSON.stringify(lesson.content),
          JSON.stringify(lesson.evaluation),
        ],
      );
      seededLessons += 1;
    }
  }

  // 2. Seed Coding Problems
  let seededProblems = 0;
  for (const p of CODING_PROBLEMS) {
    const node = nodeBySlug.get(p.topicSlug);
    if (!node) continue;
    await client.query(
      `INSERT INTO coding_problems
         (roadmap_node_id, slug, title, difficulty, description, constraints, examples_json, starter_code_json, hints_json, expected_complexity, is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE)
       ON CONFLICT (slug) DO UPDATE
         SET title = EXCLUDED.title,
             difficulty = EXCLUDED.difficulty,
             description = EXCLUDED.description,
             constraints = EXCLUDED.constraints,
             examples_json = EXCLUDED.examples_json,
             starter_code_json = EXCLUDED.starter_code_json,
             hints_json = EXCLUDED.hints_json,
             expected_complexity = EXCLUDED.expected_complexity,
             updated_at = NOW()`,
      [
        node.id,
        p.slug,
        p.title,
        p.difficulty,
        p.description,
        p.constraints,
        JSON.stringify(p.examples),
        JSON.stringify(p.starterCode),
        JSON.stringify(p.hints),
        p.expectedComplexity,
      ],
    );
    seededProblems += 1;
  }

  // 3. Seed Company Profiles
  let seededCompanies = 0;
  for (const c of COMPANY_PROFILES) {
    const node = nodeBySlug.get(c.slug);
    if (!node) continue;
    await client.query(
      `INSERT INTO company_profiles
         (roadmap_node_id, slug, industry, overview, hiring_pattern, difficulty, focus_areas_json, rounds_json, checklist_json, resources_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (slug) DO UPDATE
         SET industry = EXCLUDED.industry,
             overview = EXCLUDED.overview,
             hiring_pattern = EXCLUDED.hiring_pattern,
             difficulty = EXCLUDED.difficulty,
             focus_areas_json = EXCLUDED.focus_areas_json,
             rounds_json = EXCLUDED.rounds_json,
             checklist_json = EXCLUDED.checklist_json,
             resources_json = EXCLUDED.resources_json,
             updated_at = NOW()`,
      [
        node.id,
        c.slug,
        c.industry,
        c.overview,
        c.hiringPattern,
        c.difficulty,
        JSON.stringify(c.focusAreas),
        JSON.stringify(c.rounds),
        JSON.stringify(c.checklist),
        JSON.stringify(c.resources),
      ],
    );
    seededCompanies += 1;
  }

  // 4. Seed Achievements
  for (const a of ACHIEVEMENTS) {
    await client.query(
      `INSERT INTO achievement_definitions
         (slug, title, description, category, icon, metric_key, threshold, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (slug) DO UPDATE
         SET title = EXCLUDED.title,
             description = EXCLUDED.description,
             category = EXCLUDED.category,
             icon = EXCLUDED.icon,
             metric_key = EXCLUDED.metric_key,
             threshold = EXCLUDED.threshold,
             sort_order = EXCLUDED.sort_order`,
      [a.slug, a.title, a.description, a.category, a.icon, a.metricKey, a.threshold, a.sortOrder],
    );
  }

  // 5. Seed starter curated Assessments (only if title does not already exist)
  let seededAssessments = 0;
  for (const def of STARTER_ASSESSMENTS) {
    const node = nodeBySlug.get(def.topicSlug);
    if (!node) continue;

    const existing = await client.query(
      `SELECT id FROM assessments WHERE roadmap_node_id = $1 AND title = $2 LIMIT 1`,
      [node.id, def.title],
    );
    if (existing.rows[0]) continue;

    const qIds = [];
    for (const q of def.questions) {
      const contentHash = hashQuestion(node.id, q.questionType, q.prompt);
      const insertedQ = await client.query(
        `INSERT INTO question_bank
           (roadmap_node_id, question_type, difficulty, prompt, options_json, correct_answer_json,
            explanation, concept_tags_json, marks, tolerance, content_hash, validation_status, source)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'APPROVED','CURATED')
         ON CONFLICT (content_hash) DO UPDATE SET validation_status = 'APPROVED'
         RETURNING id`,
        [
          node.id,
          q.questionType,
          q.difficulty,
          q.prompt,
          q.options ? JSON.stringify(q.options) : null,
          JSON.stringify(q.correctAnswer),
          q.explanation,
          JSON.stringify(q.conceptTags || []),
          q.marks,
          q.tolerance ?? null,
          contentHash,
        ],
      );
      qIds.push(insertedQ.rows[0].id);
    }

    const createdA = await client.query(
      `INSERT INTO assessments
         (roadmap_node_id, title, description, difficulty, exam_mode, time_limit_seconds, negative_marks, passing_percentage, proctoring_enabled, shuffle_questions, is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,TRUE)
       RETURNING id`,
      [
        node.id,
        def.title,
        def.description,
        def.difficulty,
        def.examMode,
        def.timeLimitSeconds,
        def.negativeMarks,
        def.passingPercentage,
        def.proctoringEnabled,
      ],
    );
    for (let i = 0; i < qIds.length; i += 1) {
      await client.query(
        `INSERT INTO assessment_questions (assessment_id, question_id, sort_order)
         VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
        [createdA.rows[0].id, qIds[i], i],
      );
    }
    seededAssessments += 1;
  }

  await client.query("COMMIT");
  console.log(JSON.stringify({
    seededTopics,
    seededLessons,
    seededProblems,
    seededCompanies,
    seededAchievements: ACHIEVEMENTS.length,
    seededAssessments,
  }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
