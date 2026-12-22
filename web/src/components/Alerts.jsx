export default function Alerts({ alerts, max }) {
  if (!alerts.length) return null;
  const shown = max ? alerts.slice(0, max) : alerts;
  return (
    <ul className="alerts">
      {shown.map((a, i) => (
        <li key={i} className={`alert-item ${a.level}`}>
          <span>{a.level === 'danger' ? '🔴' : '🟡'}</span>
          <span>{a.text}</span>
        </li>
      ))}
      {max && alerts.length > max && <li className="alert-item more">+ {alerts.length - max} aviso(s) na aba Contas</li>}
    </ul>
  );
}
