import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const inventory = JSON.parse(readFileSync(new URL("../src/data/roadmapInventory.json", import.meta.url), "utf8"));

function findNode(node, slug) {
  if (node.slug === slug) return node;
  for (const child of node.children || []) {
    const found = findNode(child, slug);
    if (found) return found;
  }
  return null;
}

test("structured roadmap inventory preserves supplied labels and reports exact missing counts", () => {
  assert.equal(inventory.root.title, "Your Career Journey");
  const learningDomains = inventory.root.children[0];
  const companies = inventory.root.children[1];
  assert.equal(learningDomains.title, "Learning Domains");
  assert.equal(companies.title, "Target Companies");
  assert.deepEqual(learningDomains.children.map((node) => node.title), [
    "Personality",
    "Aptitude",
    "Programming (MCQ)",
    "Programming (Coding)",
    "Assessment / Interview",
    "Communication",
  ]);
  assert.deepEqual(companies.children.map((node) => node.title), [
    "Infosys",
    "Capgemini",
    "HCLTech",
    "Cognizant",
    "Wipro",
    "Deloitte",
    "Accenture",
    "IBM",
    "Tata Consultancy Services",
  ]);

  const knownSkills = {
    personality: [
      "Agile & Project Management",
      "Career Development & Soft Skills",
      "Leadership & Mentoring",
    ],
    aptitude: [
      "Algebra",
      "Assertion & Reason",
      "Average",
      "Blood Relations & Family",
      "Calendar & Clock Problems",
      "Coding & Decoding",
      "Dice & Cube Problems",
      "Logical Reasoning",
    ],
    "programming-mcq": [
      "API Design & REST Best Practices",
      "API Gateway & Service Mesh",
      "AWS Services & Cloud Architecture",
      "Blockchain Basics",
      "Data Engineering Fundamentals",
      "Data Science – Data Processing",
      "DevOps – CI/CD Pipelines",
      "DevOps – Infrastructure as Code",
      "Distributed Systems – Concepts",
    ],
    "programming-coding": [
      "Arrays – Basics & Searching",
      "Arrays – Sorting & Advanced Operations",
      "Backtracking & Recursion",
      "Binary Search & Variants",
      "Bit Manipulation & Tricks",
      "Divide & Conquer",
      "Dynamic Programming – Advanced Patterns",
      "Dynamic Programming – Fundamentals",
      "Geometry Problems",
      "Graphs – Shortest Path & Advanced",
      "Graphs – Traversal & Connectivity",
      "Greedy Algorithms",
      "Hash Tables – Design & Optimization",
      "Heaps & Priority Queues",
      "Linked Lists – Advanced Problems",
      "Linked Lists – Basics & Manipulation",
      "Math & Number Theory",
      "Matrix Problems",
      "Searching & Selection Algorithms",
      "Segment Tree & Fenwick Tree",
      "Sliding Window & Two Pointers",
      "Sorting Algorithms Deep Dive",
      "Stacks & Queues – Implementation & Applications",
      "Strings – Advanced Algorithms",
      "Strings – Manipulation & Patterns",
    ],
    communication: [
      "Grammar & Vocabulary",
      "Listening: Corporate Meetings",
      "Listening: Lectures & Seminars",
      "Reading: Academic & Critical",
      "Reading: Business & Corporate",
      "Reading: Technical Documentation",
      "Speaking: Impromptu & Situational",
      "Speaking: Presentation & Delivery",
    ],
  };
  const expectedCounts = {
    personality: 3,
    aptitude: 25,
    "programming-mcq": 40,
    "programming-coding": 29,
    communication: 10,
  };

  for (const [slug, labels] of Object.entries(knownSkills)) {
    const section = findNode(inventory.root, slug);
    assert.ok(section, `Missing structured section ${slug}`);
    assert.deepEqual(section.children.map((node) => node.title), labels, `${slug} labels differ from supplied text`);
    assert.equal(section.expectedSkillCount, expectedCounts[slug]);
  }

  const aiInterview = findNode(inventory.root, "ai-mock-interview");
  assert.ok(aiInterview);
  assert.equal(aiInterview.title, "AI Mock Interview");
  assert.equal(aiInterview.expectedSkillCount, 7);
  assert.deepEqual(aiInterview.children, []);
  assert.equal(findNode(inventory.root, "assessment-interview").inventoryStatus, "not_supplied");
  assert.ok(companies.children.every((company) => company.assessmentInventoryStatus === "not_supplied"));

  assert.deepEqual(
    Object.fromEntries(
      Object.entries({ ...expectedCounts, "ai-mock-interview": 7 }).map(([slug, expected]) => {
        const section = findNode(inventory.root, slug);
        return [slug, expected - section.children.length];
      }),
    ),
    {
      personality: 0,
      aptitude: 17,
      "programming-mcq": 31,
      "programming-coding": 4,
      communication: 2,
      "ai-mock-interview": 7,
    },
  );
});
