const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F']

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Prints a clean multi-page A4 assessment paper via a hidden iframe so fixed modals,
 * scrollbars, and CRM chrome never appear or repeat across printed pages.
 */
export function printQuestionPaper(paper) {
  const sections = Array.isArray(paper?.sections) ? paper.sections : []
  const sectionsHtml = sections
    .map((sec) => {
      const qs = (sec.questions || []).filter((q) => String(q.prompt || '').replace(/<[^>]*>/g, '').trim())
      if (!qs.length) return ''
      const qHtml = qs
        .map((qItem, qIdx) => {
          const isSubj =
            qItem.questionType === 'subjective' ||
            ['short_answer', 'long_answer', 'practical'].includes(qItem.subType || qItem.pattern)
          const opts = Array.isArray(qItem.options) ? qItem.options.filter(Boolean) : []
          const bodyHtml = !isSubj && opts.length > 0
            ? `<div class="opts">${opts.map((o, i) => `<div><b>(${OPTION_LABELS[i] || i + 1})</b> ${esc(o)}</div>`).join('')}</div>`
            : isSubj
              ? `<div class="lines">${Array.from({ length: Number(qItem.answerLines || 4) }).map(() => '<div class="line"></div>').join('')}</div>`
              : ''
          return `
            <li class="q-item">
              <div class="q-head">
                <div class="q-prompt"><span class="q-num">Q${qIdx + 1}.</span> ${qItem.prompt}</div>
                <span class="q-marks">[${Number(qItem.marks || 0)} marks]</span>
              </div>
              ${bodyHtml}
            </li>`
        })
        .join('')

      return `
        <section class="sec">
          <div class="sec-head">
            <span>${esc(sec.title)}</span>
            ${paper?.testCategory === 'academic' ? '' : `<span class="sec-cat">${esc(sec.category)}</span>`}
          </div>
          ${sec.instructions ? `<p class="sec-inst">${esc(sec.instructions)}</p>` : ''}
          <ol class="q-list">${qHtml}</ol>
        </section>`
    })
    .join('')

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(paper?.code || 'Question Paper')} — ${esc(paper?.title || 'Wellfind Academic')}</title>
  <style>
    @page { size: A4; margin: 14mm 15mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 13px; line-height: 1.45; }
    .paper-header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; display: flex; justify-content: space-between; gap: 16px; }
    .brand { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #475569; }
    h1 { font-size: 18px; margin: 4px 0; }
    .meta { font-size: 12px; color: #334155; }
    .meta-right { text-align: right; font-size: 12px; white-space: nowrap; }
    .student-strip { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 12px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; margin-bottom: 12px; font-size: 12px; }
    .instructions { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; margin-bottom: 14px; font-size: 12px; }
    .instructions p, .instructions ul { margin: 4px 0; }
    .sec { margin-bottom: 16px; }
    .sec-head { font-weight: 700; font-size: 14px; border-bottom: 1px solid #94a3b8; padding-bottom: 4px; margin-bottom: 8px; display: flex; justify-content: space-between; page-break-after: avoid; }
    .sec-cat { font-size: 11px; text-transform: capitalize; color: #475569; }
    .sec-inst { font-size: 12px; color: #475569; margin: 0 0 8px; }
    .q-list { list-style: none; padding: 0; margin: 0; }
    .q-item { margin-bottom: 12px; break-inside: avoid; page-break-inside: avoid; }
    .q-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .q-prompt { flex: 1; }
    .q-prompt p { margin: 0; display: inline; }
    .q-num { font-weight: 700; margin-right: 4px; }
    .q-marks { font-size: 11.5px; font-weight: 600; color: #334155; white-space: nowrap; }
    .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; margin: 6px 0 0 20px; font-size: 12.5px; }
    .lines { margin: 8px 0 0 20px; display: flex; flex-direction: column; gap: 14px; }
    .line { border-bottom: 1px dashed #94a3b8; height: 14px; }
  </style>
</head>
<body>
  <div class="paper-header">
    <div>
      <div class="brand">Wellfind Academic · Assessment Paper</div>
      <h1>${esc(paper?.title || 'Assessment Question Paper')}</h1>
      <div class="meta">Code: <b>${esc(paper?.code || '—')}</b> · Class: <b>${esc(paper?.studentClass || '—')}</b>${paper?.subject ? ` · Subject: <b>${esc(paper.subject)}</b>` : ''}${paper?.topic ? ` · Topic: <b>${esc(paper.topic)}</b>` : ''}${paper?.testCategory === 'academic' ? (paper.academicSession ? ` · Session: <b>${esc(paper.academicSession)}</b>` : '') : ` · Mode: <b>${paper?.mode === 'physical' ? 'Offline' : paper?.mode === 'digital' ? 'Online' : 'Offline / Online'}</b>`}</div>
    </div>
    <div class="meta-right">
      <div>Time: <b>${Number(paper?.durationMinutes || 45)} mins</b></div>
      <div>Max Marks: <b>${Number(paper?.totalMarks || 100)}</b></div>
    </div>
  </div>
  <div class="student-strip">
    <div>Student Name: ___________________________</div>
    <div>Date: ______________</div>
    <div>Score: ______ / ${Number(paper?.totalMarks || 100)}</div>
  </div>
  ${paper?.instructions ? `<div class="instructions">${paper.instructions}</div>` : ''}
  ${sectionsHtml}
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    iframe.remove()
    return
  }
  doc.open()
  doc.write(html)
  doc.close()
  iframe.contentWindow.focus()
  setTimeout(() => {
    iframe.contentWindow?.print()
    setTimeout(() => iframe.remove(), 1000)
  }, 150)
}
