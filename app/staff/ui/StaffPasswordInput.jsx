'use client';

import { useState } from 'react';

export default function StaffPasswordInput(props) {
  const [visible, setVisible] = useState(false);
  const action = visible ? 'Hide' : 'Show';

  return (
    <span className="staff-password-input">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        aria-label={`${action} password`}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {action}
      </button>
    </span>
  );
}
