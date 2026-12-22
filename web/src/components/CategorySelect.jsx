export default function CategorySelect({ categories, value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {categories.map((c) => (
        <option key={c.name} value={c.name}>
          {c.icon} {c.name}
        </option>
      ))}
    </select>
  );
}
