import { useState } from 'react';

export default function ReportPanel() {
  const [notes, setNotes] = useState('');
  return (
    <div>
      <h2>Monthly report</h2>
      <p>Completed orders: 12</p>
      <label>
        Report notes
        <input value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
    </div>
  );
}
