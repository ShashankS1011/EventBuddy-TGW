const { test } = require("node:test");
const assert = require("node:assert/strict");
const { groupSubmissions } = require("../utils/submissionAnalytics");

const sub = (overrides = {}) => ({
  round: { _id: "round-1", name: "Qualification" },
  track: { _id: "track-1", name: "AI" },
  aiScore: null,
  shortlistStatus: "pending",
  ...overrides,
});

test("groups counts and score summaries by round", () => {
  const groups = groupSubmissions(
    [
      sub({ aiScore: 80, shortlistStatus: "shortlisted" }),
      sub({ aiScore: 60 }),
      sub({ round: { _id: "round-2", name: "Final" }, aiScore: 90, shortlistStatus: "shortlisted" }),
      sub({ round: { _id: "round-2", name: "Final" } }),
    ],
    "round"
  );
  assert.deepEqual(groups, [
    {
      id: "round-2", name: "Final", total: 2, screened: 1, shortlisted: 1,
      scoredCount: 1, avgScore: 90, minScore: 90, maxScore: 90,
    },
    {
      id: "round-1", name: "Qualification", total: 2, screened: 2, shortlisted: 1,
      scoredCount: 2, avgScore: 70, minScore: 60, maxScore: 80,
    },
  ]);
});

test("groups by track and resolves bare ids through the name map", () => {
  const groups = groupSubmissions(
    [
      sub({ track: "track-9", aiScore: 50 }),
      sub({ track: { _id: "track-2", name: "Web" }, aiScore: 100, shortlistStatus: "shortlisted" }),
    ],
    "track",
    new Map([["track-9", "Robotics"]])
  );
  assert.deepEqual(
    groups.map((g) => [g.id, g.name, g.total, g.avgScore]),
    [
      ["track-9", "Robotics", 1, 50],
      ["track-2", "Web", 1, 100],
    ]
  );
});

test("missing, null, and unresolved groups land in Unassigned, sorted last", () => {
  const groups = groupSubmissions(
    [
      sub({ round: null, aiScore: 40 }),
      sub({ round: undefined }),
      sub({ round: "deleted-round-id", aiScore: 20, shortlistStatus: "shortlisted" }),
      sub({ aiScore: 70 }),
    ],
    "round"
  );
  assert.equal(groups.length, 2);
  assert.equal(groups[0].name, "Qualification");
  assert.deepEqual(groups[1], {
    id: null, name: "Unassigned", total: 3, screened: 2, shortlisted: 1,
    scoredCount: 2, avgScore: 30, minScore: 20, maxScore: 40,
  });
});

test("empty input returns no groups", () => {
  assert.deepEqual(groupSubmissions([], "round"), []);
  assert.deepEqual(groupSubmissions(undefined, "track"), []);
});

test("unscored submissions keep a zero average and null score bounds", () => {
  const [group] = groupSubmissions([sub({ aiScore: null }), sub({ aiScore: undefined })], "track");
  assert.equal(group.total, 2);
  assert.equal(group.screened, 0);
  assert.equal(group.avgScore, 0);
  assert.equal(group.minScore, null);
  assert.equal(group.maxScore, null);
});
