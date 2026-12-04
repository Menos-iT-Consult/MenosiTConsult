function selectActiveRecipients(activeRecipients, selectedRecipientIds, recipientLabel = 'recipient') {
  if (!Array.isArray(selectedRecipientIds) || selectedRecipientIds.length === 0) {
    return { error: `Select at least one active ${recipientLabel}.` };
  }

  const ids = selectedRecipientIds.map((id) => typeof id === 'string' ? id.trim() : '');
  if (ids.some((id) => !id) || new Set(ids).size !== ids.length) {
    return { error: `The selected ${recipientLabel} list is invalid.` };
  }

  const recipientsById = new Map(activeRecipients.map((recipient) => [recipient.id, recipient]));
  const recipients = ids.map((id) => recipientsById.get(id));
  if (recipients.some((recipient) => !recipient)) {
    return { error: `One or more selected ${recipientLabel}s are no longer active.` };
  }

  return { recipients };
}

function selectActiveStudents(activeStudents, selectedStudentIds) {
  const result = selectActiveRecipients(activeStudents, selectedStudentIds, 'student');
  return result.error ? result : { students: result.recipients };
}

module.exports = { selectActiveRecipients, selectActiveStudents };
