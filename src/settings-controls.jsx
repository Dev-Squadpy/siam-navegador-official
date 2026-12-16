import React from "react";
export function Toggle({ value, onChange, label, disabled }) {
  return (
    <button
      role="switch"
      aria-checked={value}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!value)}
      className={`toggle ${value ? "on" : ""}`}
    >
      <span />
    </button>
  );
}

export function Setting({ title, description, children }) {
  return (
    <div className="setting">
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}
