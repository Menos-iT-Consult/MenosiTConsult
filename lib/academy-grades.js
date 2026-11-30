const CA_MAX_SCORE = 30;
const EXAM_MAX_SCORE = 70;

function isValidGradeComponents(ca, exam) {
  return Number.isFinite(ca) && ca >= 0 && ca <= CA_MAX_SCORE &&
    Number.isFinite(exam) && exam >= 0 && exam <= EXAM_MAX_SCORE;
}

function calculateGradeTotal(ca, exam) {
  return (ca == null ? 0 : Number(ca)) + (exam == null ? 0 : Number(exam));
}

module.exports = {
  CA_MAX_SCORE,
  EXAM_MAX_SCORE,
  isValidGradeComponents,
  calculateGradeTotal,
};
