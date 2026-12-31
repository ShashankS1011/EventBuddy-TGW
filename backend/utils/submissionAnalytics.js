// Grouped submission analytics for the organizer dashboard.
//
// Semantics match the existing event wide analytics in
// routes/submissions.js: a submission is screened (and eligible for the
// average score) when it carries a numeric aiScore, and it counts as
// shortlisted when shortlistStatus is "shortlisted". Submissions whose
// round or track is missing, null, or no longer resolves to a named
// document fall into a stable "Unassigned" group instead of being dropped.

const UNASSIGNED_NAME = "Unassigned";

function isScored(submission) {
  return typeof submission?.aiScore === "number" && Number.isFinite(submission.aiScore);
}

function groupIdentity(value, nameById) {
  if (value && typeof value === "object") {
    const id = value._id ? String(value._id) : null;
    const name = typeof value.name === "string" && value.name.trim() ? value.name : null;
    if (name) return { id, name };
    if (id && nameById?.get(id)) return { id, name: nameById.get(id) };
    return { id: null, name: UNASSIGNED_NAME };
  }
  if (typeof value === "string" && value) {
    const name = nameById?.get(value);
    return name ? { id: value, name } : { id: null, name: UNASSIGNED_NAME };
  }
  return { id: null, name: UNASSIGNED_NAME };
}

function emptyGroup(id, name) {
  return {
    id,
    name,
    total: 0,
    screened: 0,
    shortlisted: 0,
    scoredCount: 0,
    avgScore: 0,
    minScore: null,
    maxScore: null,
  };
}

// submissions: array of submission documents (plain objects work too).
// key: "round" or "track". nameById: optional Map of id to display name
// for submissions whose round or track is a bare id rather than populated.
function groupSubmissions(submissions, key, nameById) {
  const groups = new Map();
  const scoreSums = new Map();

  for (const submission of submissions || []) {
    const { id, name } = groupIdentity(submission?.[key], nameById);
    const mapKey = id || UNASSIGNED_NAME;
    if (!groups.has(mapKey)) {
      groups.set(mapKey, emptyGroup(id, name));
      scoreSums.set(mapKey, 0);
    }
    const group = groups.get(mapKey);
    group.total += 1;
    if (submission?.shortlistStatus === "shortlisted") group.shortlisted += 1;
    if (isScored(submission)) {
      group.screened += 1;
      group.scoredCount += 1;
      scoreSums.set(mapKey, scoreSums.get(mapKey) + submission.aiScore);
      group.minScore = group.minScore === null ? submission.aiScore : Math.min(group.minScore, submission.aiScore);
      group.maxScore = group.maxScore === null ? submission.aiScore : Math.max(group.maxScore, submission.aiScore);
    }
  }

  const result = [...groups.entries()].map(([mapKey, group]) => ({
    ...group,
    avgScore: group.scoredCount ? Math.round(scoreSums.get(mapKey) / group.scoredCount) : 0,
  }));

  // Largest groups first, ties by name, with Unassigned always last so the
  // ordering stays stable as counts change.
  result.sort((a, b) => {
    if ((a.id === null) !== (b.id === null)) return a.id === null ? 1 : -1;
    if (b.total !== a.total) return b.total - a.total;
    return a.name.localeCompare(b.name);
  });
  return result;
}

module.exports = { groupSubmissions, isScored, UNASSIGNED_NAME };
