const getTicketsByUserId = `
  SELECT 
    id, 
    raisedBy, 
    priority, 
    status, 
    issueType, 
    assignedID, 
    subject, 
    DATE_FORMAT(addedOn, '%Y-%m-%d %H:%i:%s') AS formattedAddedOn,
    DATE_FORMAT(dueDate, '%Y-%m-%d %H:%i:%s') AS formattedDueDate,
    DATE_FORMAT(closeDate, '%Y-%m-%d %H:%i:%s') AS formattedCloseDate,
    description, 
    attachmentFile,
    CASE 
      WHEN status = 2 THEN 'Closed'
      ELSE 'OpenOrPending'
    END AS statusGroup
  FROM 
    tickets 
  WHERE 
    raisedBy = ?
  ORDER BY 
    statusGroup DESC, -- Ensure 'Closed' group comes first
    addedOn DESC      -- Order within groups by the added date
`;

module.exports = {
  getTicketsByUserId,
};
