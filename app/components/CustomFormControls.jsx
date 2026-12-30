'use client';

export function CustomSelect({ children, className = '', ...props }) {
  return (
    <span className={`custom-select ${className}`}>
      <select {...props}>{children}</select>
      <span aria-hidden="true" className="custom-select-chevron">⌄</span>
    </span>
  );
}

export function CustomInput({ className = '', type = 'text', ...props }) {
  return (
    <span className={`custom-input ${type === 'search' ? 'custom-input-search' : ''} ${className}`}>
      {type === 'search' && <span aria-hidden="true" className="custom-input-search-icon">⌕</span>}
      <input type={type} {...props} />
    </span>
  );
}

export function CustomTextarea({ className = '', ...props }) {
  return <span className={`custom-textarea ${className}`}><textarea {...props} /></span>;
}
