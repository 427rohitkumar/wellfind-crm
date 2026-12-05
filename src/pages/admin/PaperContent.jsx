const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F']

const isSubjective = (q) => q.questionType === 'subjective' || ['short_answer', 'long_answer', 'practical'].includes(q.subType || q.pattern)

/** On-screen view of a saved paper. `answers` also shows the answer key, for staff and the teacher only. */
export default function PaperContent({ paper, answers = false }) {
  const academic = paper.testCategory === 'academic'
  return (
    <div style={{ maxHeight: 500, overflowY: 'auto', padding: 18, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10 }}>
      {paper.instructions && (
        <div
          style={{ fontSize: 12.5, background: '#f8fafc', padding: '8px 12px', borderRadius: 8, marginBottom: 14, border: '1px solid #e2e8f0' }}
          dangerouslySetInnerHTML={{ __html: paper.instructions }}
        />
      )}
      {(paper.sections || []).map((sec, idx) => (
        <div key={idx} style={{ marginBottom: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14, borderBottom: '1px solid #cbd5e1', paddingBottom: 4, marginBottom: 10, display: 'flex', justifyContent: 'space-between' }}>
            <span>{sec.title}</span>
            {!academic && <span style={{ fontSize: 11.5, color: '#64748b', textTransform: 'capitalize' }}>{sec.category}</span>}
          </div>
          {sec.instructions && <p style={{ fontSize: 12, color: '#475569', marginTop: 0 }}>{sec.instructions}</p>}
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13 }}>
            {(sec.questions || []).map((item, qIdx) => (
              <li key={qIdx}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div dangerouslySetInnerHTML={{ __html: item.prompt }} />
                  <span style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', color: '#475569' }}>[{item.marks} marks]</span>
                </div>
                {!isSubjective(item) && item.options?.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px', marginTop: 6, fontSize: 12.5 }}>
                    {item.options.map((opt, oIdx) => {
                      const right = answers && item.correctOptions?.includes(oIdx)
                      return (
                        <div key={oIdx} style={right ? { color: '#15803d', fontWeight: 700 } : undefined}>
                          <b>({OPTION_LABELS[oIdx] || oIdx + 1})</b> {opt}{right ? ' ✓' : ''}
                        </div>
                      )
                    })}
                  </div>
                )}
                {answers && item.rubric && <div style={{ fontSize: 12, color: '#15803d', marginTop: 4 }}>Answer key: {item.rubric}</div>}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  )
}
