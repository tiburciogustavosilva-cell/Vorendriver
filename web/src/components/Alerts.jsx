import Icon from '../nav/Icon.jsx';

export default function Alerts({ alerts }) {
  if (!alerts.length) return null;
  return (
    <ul className="alerts">
      {alerts.map((a) => (
        <li key={a.text} className={a.level === 'danger' ? 'red' : 'amber'}>
          <Icon name={a.level === 'danger' ? 'alert' : 'clock'} size={22} weight="duotone" />
          <span>{a.text}</span>
        </li>
      ))}
    </ul>
  );
}
