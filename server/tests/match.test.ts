import { test } from "node:test";
import assert from "node:assert/strict";
import { resumeHasSkill, scoreMatch, buildFlags } from "../src/services/match";
import type { Analysis } from "../src/services/analyze";

// A blank job posting. Each test changes only the parts it cares about.
function makeAnalysis(changes: Partial<Analysis> = {}): Analysis {
  return {
    title: "Software Engineer",
    company: null,
    requiredSkills: [],
    preferredSkills: [],
    anyOfSkills: [],
    minYearsExperience: null,
    minGpa: null,
    clearanceRequired: false,
    citizenshipRequired: false,
    location: null,
    salaryMin: null,
    salaryMax: null,
    ...changes,
  };
}

test("finds a skill no matter the capital letters", () => {
  assert.equal(resumeHasSkill("Built APIs in JAVA", "java"), true);
});

test("Java does not match JavaScript", () => {
  assert.equal(resumeHasSkill("Built a website with JavaScript", "Java"), false);
});

test("SQL databases matches MySQL", () => {
  assert.equal(resumeHasSkill("Stored data in MySQL", "SQL databases"), true);
});

test("handles C++ and Node.js, even at the end of a sentence", () => {
  assert.equal(resumeHasSkill("Wrote services in C++ and Node.js.", "C++"), true);
  assert.equal(resumeHasSkill("Wrote services in C++ and Node.js.", "Node.js"), true);
});

test("required skills count double", () => {
  const analysis = makeAnalysis({ requiredSkills: ["Java", "Python"], preferredSkills: ["Docker"] });
  const result = scoreMatch(analysis, "I know Java and Docker", null);
  // earned: Java 2 + Docker 1 = 3. total: 2 + 2 + 1 = 5. 3/5 = 60
  assert.equal(result.score, 60);
  assert.deepEqual(result.missingRequired, ["Python"]);
});

test("GPA below the cutoff is a blocker", () => {
  const flags = buildFlags(makeAnalysis({ minGpa: 3.0 }), 2.8);
  assert.equal(flags[0].level, "blocker");
});

test("unknown GPA is only a warning", () => {
  const flags = buildFlags(makeAnalysis({ minGpa: 3.0 }), null);
  assert.equal(flags[0].level, "warning");
});

test("a posting with no requirements has no flags", () => {
  assert.equal(buildFlags(makeAnalysis(), 3.5).length, 0);
});

test("ReactJS matches React", () => {
  assert.equal(resumeHasSkill("Built the UI in React", "ReactJS"), true);
});

test("having 3 of a 'several of' list is full credit", () => {
  const analysis = makeAnalysis({ anyOfSkills: ["Java", "Python", "React", "MongoDB", "CSS"] });
  const result = scoreMatch(analysis, "Java, Python, React", null);
  assert.equal(result.score, 100);
});

test("Kubernetes node groups is not Node.js", () => {
  assert.equal(resumeHasSkill("Provisioned managed node groups on EKS", "Node.js"), false);
});