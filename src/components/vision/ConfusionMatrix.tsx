type Props = { matrix: number[][]; classes: string[] }

// Rows are true classes, columns are predictions; cell intensity reflects row recall share.
export default function ConfusionMatrix({ matrix, classes }: Props) {
  const compact = classes.length > 3

  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-1.5 text-xs">
        <thead>
          <tr>
            <th className="pr-2 text-left text-[11px] font-medium text-muted-foreground">Actual \ Pred</th>
            {classes.map((name, i) => (
              <th
                key={name}
                title={name}
                className="max-w-20 truncate px-1 text-center font-semibold text-muted-foreground"
              >
                {compact ? i + 1 : name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => {
            const total = row.reduce((a, b) => a + b, 0) || 1
            return (
              <tr key={classes[i]}>
                <th className="whitespace-nowrap pr-2 text-left font-medium text-foreground/80">
                  {compact ? `${i + 1}. ${classes[i]}` : classes[i]}
                </th>
                {row.map((count, j) => {
                  const share = count / total
                  const pct = Math.round(share * 100)
                  return (
                    <td
                      key={j}
                      title={`${classes[i]} predicted as ${classes[j]}: ${count} (${pct}%)`}
                      className={`h-9 min-w-10 rounded-lg text-center tabular-nums transition-transform hover:scale-105 ${
                        i === j ? "font-bold ring-1 ring-[#7C5CFF]/30" : "font-medium"
                      } ${share > 0.45 ? "text-white" : "text-[#1A2049] dark:text-[#E2E7FF]"}`}
                      style={{
                        backgroundColor:
                          share > 0.01
                            ? `rgba(91, 82, 236, ${Math.max(0.1, Math.min(0.92, share))})`
                            : "rgba(199, 201, 255, 0.22)",
                      }}
                    >
                      {count}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
