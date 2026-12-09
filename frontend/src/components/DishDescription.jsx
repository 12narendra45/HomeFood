/**
 * src/components/DishDescription.jsx
 * ----------------------------------------------------
 * Renders single-line descriptions as a clean paragraph and
 * multi-line admin-entered descriptions (items + quantities)
 * neatly line-by-line for customers.
 */

import '../styles/dishDescription.css';

export default function DishDescription({ text, compact = false }) {
  if (!text || !text.trim()) return null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  if (lines.length === 1) {
    return (
      <p className={compact ? 'dish-desc-single-compact' : 'dish-desc-single'}>
        {lines[0]}
      </p>
    );
  }

  return (
    <ul className={compact ? 'dish-desc-list-compact' : 'dish-desc-list'}>
      {lines.map((line, idx) => (
        <li key={`${idx}-${line.slice(0, 16)}`} className="dish-desc-item">
          <span className="dish-desc-dot" aria-hidden="true" />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}

