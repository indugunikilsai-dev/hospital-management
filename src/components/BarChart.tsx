/**
 * Minimal single-series bar charts (one hue, so identity never relies on colour).
 * Every bar has a hover/focus tooltip and an accessible label; a screen-reader
 * table mirrors the data.
 */
export function ColumnChart({ data, format = String, label }: { data: { label: string; value: number }[]; format?: (v: number) => string; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <figure className="chart" aria-label={label}>
      <div className="columns">
        {data.map((d) => (
          <div key={d.label} className="columns__item" tabIndex={0} aria-label={`${d.label}: ${format(d.value)}`}>
            <div className="columns__track">
              <div className="columns__bar" style={{ height: `${(d.value / max) * 100}%` }} />
              <span className="chart-tip">
                <strong>{format(d.value)}</strong>
                {d.label}
              </span>
            </div>
            <span className="columns__label">{d.label}</span>
          </div>
        ))}
      </div>
      <ChartTable data={data} format={format} label={label} />
    </figure>
  )
}

export function HBarChart({ data, format = String, label }: { data: { label: string; value: number }[]; format?: (v: number) => string; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <figure className="chart" aria-label={label}>
      <div className="hbars">
        {data.map((d) => (
          <div key={d.label} className="hbars__row" tabIndex={0}>
            <span className="hbars__label">{d.label}</span>
            <div className="hbars__track">
              <div className="hbars__bar" style={{ width: `${(d.value / max) * 100}%` }} />
            </div>
            <span className="hbars__value">{format(d.value)}</span>
          </div>
        ))}
      </div>
      <ChartTable data={data} format={format} label={label} />
    </figure>
  )
}

function ChartTable({ data, format, label }: { data: { label: string; value: number }[]; format: (v: number) => string; label: string }) {
  return (
    <table className="sr-only">
      <caption>{label}</caption>
      <tbody>
        {data.map((d) => (
          <tr key={d.label}>
            <th>{d.label}</th>
            <td>{format(d.value)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
