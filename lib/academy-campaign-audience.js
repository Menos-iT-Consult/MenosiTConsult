function selectActiveStudents(activeStudents, selectedStudentIds) {
  if (!Array.isArray(selectedStudentIds) || selectedStudentIds.length === 0) {
    return { error: 'Select at least one active student.' };
  }

  const ids = selectedStudentIds.map((id) => typeof id === 'string' ? id.trim() : '');
  if (ids.some((id) => !id) || new Set(ids).size !== ids.length) {
    return { error: 'The selected student list is invalid.' };
  }

  const studentsById = new Map(activeStudents.map((student) => [student.id, student]));
  const students = ids.map((id) => studentsById.get(id));
  if (students.some((student) => !student)) {
    return { error: 'One or more selected students are no longer active.' };
  }

  return { students };
}

module.exports = { selectActiveStudents };
