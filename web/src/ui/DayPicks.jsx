const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** Dias da semana (folgas): toque liga e desliga. */
export default function DayPicks({ value, onToggle, label }) {
  return (
    <div className="day-picks" role="group" aria-label={label}>
      {DAYS.map((name, d) => (
        <button key={name} type="button" aria-pressed={value.includes(d)} aria-label={name} className={value.includes(d) ? 'on' : ''} onClick={() => onToggle(d)}>
          {name.slice(0, 3)}
        </button>
      ))}
    </div>
  );
}
