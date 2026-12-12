import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { FormRow } from '@/pages/admin/adminUi'
import { inputCls } from '@/pages/admin/useLoad'
import { uploadStudyImage } from '@/services/studyMaterialService'
import { MAX_QUESTIONS, MAX_SECTIONS, QUESTION_TYPES, blankQuestion, blankSection, splitHtmlIntoSections, toLines } from './articleData'
import { highlightCodeHtml } from './codeHighlight'
import NoteEditor from './NoteEditor'
import { withApiImages } from './noteHtml'
import { McqOptionInput, QuestionAnswerEditor, RichAnswerView } from './QuestionRichAnswer'

/** Slide-by-slide sections builder inside one module/lesson. */
export function SectionsField({ value, bodyHtml, onChange }) {
  const sections = Array.isArray(value) ? value : []
  const set = (i, patch) => onChange(sections.map((s, n) => (n === i ? { ...s, ...patch } : s)))
  const move = (i, step) => {
    const next = [...sections]
    const [item] = next.splice(i, 1)
    next.splice(i + step, 0, item)
    onChange(next)
  }
  const canSplitBody = sections.length === 0 && Boolean(String(bodyHtml || '').trim())

  return (
    <div className="wf-field" role="group" aria-label="Module sections">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <span className="wf-field__label">Module Sections (Slides)</span>
          <span className="wf-field__hint" style={{ display: 'block' }}>
            Divide this module into focused topic slides. Each section shows as its own slide with Next / Previous navigation. {sections.length}/{MAX_SECTIONS}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canSplitBody && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const split = splitHtmlIntoSections(bodyHtml)
                if (split.length > 0) onChange(split)
              }}
            >
              Split current note into sections
            </Button>
          )}
          {sections.length < MAX_SECTIONS && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (sections.length === 0 && String(bodyHtml || '').trim()) {
                  const existing = splitHtmlIntoSections(bodyHtml)
                  onChange([...existing, blankSection(existing.length + 1)])
                } else {
                  onChange([...sections, blankSection(sections.length + 1)])
                }
              }}
            >
              <Plus size={14} /> Add section
            </Button>
          )}
        </div>
      </div>

      {sections.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 10 }}>
          {sections.map((sec, i) => (
            <div key={sec.id || i} className="wf-question" style={{ padding: 14 }}>
              <div className="wf-question__head" style={{ marginBottom: 10 }}>
                <strong>Section {i + 1}</strong>
                <input
                  className={inputCls}
                  style={{ flex: '1 1 220px', width: 'auto' }}
                  maxLength={200}
                  aria-label={`Section ${i + 1} title`}
                  value={sec.title}
                  onChange={(e) => set(i, { title: e.target.value })}
                  placeholder="Section / Topic title (e.g. What is C?)"
                />
                <Button size="sm" variant="ghost" aria-label={`Move section ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></Button>
                <Button size="sm" variant="ghost" aria-label={`Move section ${i + 1} down`} disabled={i === sections.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></Button>
                <Button size="sm" variant="ghost" aria-label={`Remove section ${i + 1}`} onClick={() => onChange(sections.filter((_, n) => n !== i))}><Trash2 size={14} /></Button>
              </div>
              <NoteEditor value={sec.body || ''} onChange={(body) => set(i, { body })} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** One point on each line. */
export function LinesField({ label, hint, value, onChange, placeholder, max = 12 }) {
  const count = toLines(value).length
  return (
    <FormRow label={label} hint={`${hint} ${count}/${max}`}>
      <textarea className={inputCls} style={{ height: 96, resize: 'vertical' }} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </FormRow>
  )
}

/** Practice questions at the end of the note: plain list, no marks. */
export function QuestionsField({ value, onChange }) {
  const set = (i, changes) => onChange(value.map((q, n) => (n === i ? { ...q, ...changes } : q)))
  const move = (i, step) => {
    const next = [...value]
    const [item] = next.splice(i, 1)
    next.splice(i + step, 0, item)
    onChange(next)
  }
  const setType = (i, type) =>
    set(i, {
      type,
      mcqMode: type === 'mcq' ? (value[i].mcqMode || 'dynamic') : undefined,
      minWords: type === 'long' ? (value[i].minWords || 50) : type === 'short' ? (value[i].minWords || 15) : undefined,
      options: type === 'mcq' ? (value[i].options.length ? value[i].options : ['', '', '', '']) : [],
    })
  const setOption = (i, o, text) => set(i, { options: value[i].options.map((x, n) => (n === o ? text : x)) })

  return (
    <div className="wf-field" role="group" aria-label="Practice questions">
      <span className="wf-field__label">Practice questions</span>
      <span className="wf-field__hint">Shown as a plain list at the end of the article. Students do not tick or score them. The answer and hint are optional; the answer opens only when the reader asks for it. {value.length}/{MAX_QUESTIONS}</span>
      {value.map((q, i) => (
        <div key={i} className="wf-question">
          <div className="wf-question__head">
            <strong>Q{i + 1}</strong>
            <select className={inputCls} style={{ width: 'auto' }} aria-label={`Question ${i + 1} type`} value={q.type} onChange={(e) => setType(i, e.target.value)}>
              {QUESTION_TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            {q.type === 'mcq' && (
              <select
                className={inputCls}
                style={{ width: 'auto' }}
                aria-label={`Question ${i + 1} MCQ mode`}
                value={q.mcqMode || 'static'}
                onChange={(e) => set(i, { mcqMode: e.target.value })}
                title="Static = reading/reveal mode, Dynamic Quiz = interactive score & feedback"
              >
                <option value="dynamic">Dynamic Quiz (Scored)</option>
                <option value="static">Static (Read & Reveal)</option>
              </select>
            )}
            {(q.type === 'short' || q.type === 'long') && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#475569' }}>
                Min words:
                <input
                  type="number"
                  min={1}
                  max={1000}
                  className={inputCls}
                  style={{ width: 72 }}
                  aria-label={`Question ${i + 1} minimum words`}
                  value={q.minWords ?? (q.type === 'long' ? 50 : 15)}
                  onChange={(e) => set(i, { minWords: Math.max(1, Number(e.target.value) || 1) })}
                />
              </label>
            )}
            <span style={{ flex: 1 }} />
            <Button size="sm" variant="ghost" aria-label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></Button>
            <Button size="sm" variant="ghost" aria-label={`Move question ${i + 1} down`} disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></Button>
            <Button size="sm" variant="ghost" aria-label={`Remove question ${i + 1}`} onClick={() => onChange(value.filter((_, n) => n !== i))}><Trash2 size={14} /></Button>
          </div>
          <textarea className={inputCls} style={{ height: q.type === 'long' ? 90 : 64, resize: 'vertical' }} maxLength={1500} aria-label={`Question ${i + 1}`} value={q.text} onChange={(e) => set(i, { text: e.target.value })} placeholder="Write the question" />
          {q.type === 'mcq' && (
            <div className="wf-question__options">
              {q.options.map((o, n) => (
                <McqOptionInput
                  key={n}
                  value={o}
                  index={i}
                  optionIndex={n}
                  canRemove={q.options.length > 2}
                  onChange={(text) => setOption(i, n, text)}
                  onRemove={() => set(i, { options: q.options.filter((_, x) => x !== n) })}
                />
              ))}
              {q.options.length < 6 && <div><Button size="sm" variant="ghost" onClick={() => set(i, { options: [...q.options, ''] })}><Plus size={13} /> Add option</Button></div>}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <QuestionAnswerEditor
              value={q.answer}
              questionType={q.type}
              index={i}
              onChange={(answer) => set(i, { answer })}
            />
            <input className={inputCls} maxLength={600} aria-label={`Question ${i + 1} hint`} value={q.hint} onChange={(e) => set(i, { hint: e.target.value })} placeholder="Hint (optional)" />
          </div>
        </div>
      ))}
      {value.length < MAX_QUESTIONS && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" variant="outline" onClick={() => onChange([...value, blankQuestion('mcq')])}><Plus size={14} /> Multiple choice</Button>
          <Button size="sm" variant="outline" onClick={() => onChange([...value, blankQuestion('short')])}><Plus size={14} /> Short answer</Button>
          <Button size="sm" variant="outline" onClick={() => onChange([...value, blankQuestion('long')])}><Plus size={14} /> Long answer</Button>
        </div>
      )}
    </div>
  )
}

/** Web address and search fields, for the Content Manager. */
export function SeoFields({ form, change, doc, webBase }) {
  const picker = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const upload = async (file) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      change({ shareImage: (await uploadStudyImage(file)).url })
    } catch (e) {
      setError(e.message || 'Could not upload the picture.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="wf-field" role="group" aria-label="Search and sharing">
      <span className="wf-field__label">Search and sharing</span>
      <span className="wf-field__hint">Optional. Empty fields use the title, summary and website logo.</span>
      <div className="wf-fields">
        <FormRow label="Web address" hint={doc?.webPath ? `Now: ${webBase}${doc.webPath}` : 'Last part of the address, for example chapter-3-light. Empty makes it from the chapter.'}>
          <input className={inputCls} maxLength={90} value={form.urlSlug} onChange={(e) => change({ urlSlug: e.target.value })} placeholder="chapter-3-light-and-shadows" />
        </FormRow>
        <FormRow label="Focus keyword">
          <input className={inputCls} maxLength={80} value={form.focusKeyword} onChange={(e) => change({ focusKeyword: e.target.value })} placeholder="e.g. class 6 science light notes" />
        </FormRow>
      </div>
      <FormRow label="Search title" hint={`${form.metaTitle.length}/60 letters is best.`}>
        <input className={inputCls} maxLength={120} value={form.metaTitle} onChange={(e) => change({ metaTitle: e.target.value })} />
      </FormRow>
      <FormRow label="Search description" hint={`${form.metaDescription.length}/160 letters is best.`}>
        <textarea className={inputCls} style={{ height: 64, resize: 'vertical' }} maxLength={320} value={form.metaDescription} onChange={(e) => change({ metaDescription: e.target.value })} />
      </FormRow>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        {form.shareImage && <img src={withApiImages(form.shareImage)} alt="Share picture" style={{ height: 64, borderRadius: 6 }} />}
        <Button size="sm" variant="outline" loading={busy} onClick={() => picker.current.click()}><ImagePlus size={14} /> {form.shareImage ? 'Change share picture' : 'Add share picture'}</Button>
        {form.shareImage && <Button size="sm" variant="ghost" onClick={() => change({ shareImage: '' })}>Remove</Button>}
        <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { upload(e.target.files[0]); e.target.value = '' }} />
      </div>
      {error && <span role="alert" className="wf-field__hint" style={{ color: '#b91c1c' }}>{error}</span>}
    </div>
  )
}

const isRichCodeHtml = (html) => /<style[\s>]|<script[\s>]|<!doctype\b|<html\b/i.test(String(html || ''))

const IFRAME_RESPONSIVE_STYLE = `<style data-wf-frame-reset>html,body{max-width:100%!important;overflow-x:hidden!important;box-sizing:border-box;margin:0;padding:8px 4px;}img,video,svg,canvas{max-width:100%!important;height:auto!important;}pre,table{max-width:100%!important;overflow-x:auto!important;}</style>`

function injectFrameReset(rawHtml) {
  const html = withApiImages(rawHtml)
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${IFRAME_RESPONSIVE_STYLE}</head>`)
  return `${IFRAME_RESPONSIVE_STYLE}${html}`
}

function AutoHeightHtmlFrame({ html }) {
  const [height, setHeight] = useState(420)
  const cleanupRef = useRef(null)

  const attachAutoResize = (iframe) => {
    cleanupRef.current?.()
    try {
      const doc = iframe?.contentDocument
      if (!doc) return
      const measure = () => {
        const h = Math.max(doc.documentElement?.scrollHeight || 0, doc.body?.scrollHeight || 0, 200)
        setHeight(h + 12)
      }
      measure()
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
      if (ro && doc.body) ro.observe(doc.body)
      if (ro && doc.documentElement) ro.observe(doc.documentElement)
      const imgs = Array.from(doc.images || [])
      imgs.forEach((img) => {
        if (!img.complete) img.addEventListener('load', measure, { once: true })
      })
      const t1 = setTimeout(measure, 200)
      const t2 = setTimeout(measure, 800)
      cleanupRef.current = () => {
        ro?.disconnect()
        clearTimeout(t1)
        clearTimeout(t2)
      }
    } catch {
      /* ignore cross-origin */
    }
  }

  return (
    <iframe
      title="Lesson HTML content"
      sandbox="allow-scripts allow-same-origin"
      scrolling="no"
      srcDoc={injectFrameReset(html)}
      onLoad={(e) => attachAutoResize(e.currentTarget)}
      style={{ width: '100%', height, border: 0, display: 'block', background: '#fff', borderRadius: 8, overflow: 'hidden' }}
    />
  )
}

/** The article parts of a note as a reader sees them, in the review page. */
export function ArticleBody({ doc }) {
  return (
    <>
      {doc.intro && <p style={{ fontSize: 16 }}>{doc.intro}</p>}
      {doc.learnPoints?.length > 0 && (
        <div className="wf-article-box">
          <strong>What you will learn</strong>
          <ul>{doc.learnPoints.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
      )}
      {doc.body ? (
        isRichCodeHtml(doc.body) ? (
          <AutoHeightHtmlFrame html={doc.body} />
        ) : (
          <div className="wf-article" dangerouslySetInnerHTML={{ __html: highlightCodeHtml(withApiImages(doc.body)) }} />
        )
      ) : (
        <p className="wf-muted">No text in this note.</p>
      )}
      {doc.keyPoints?.length > 0 && (
        <div className="wf-article-box">
          <strong>Key points</strong>
          <ul>{doc.keyPoints.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
      )}
    </>
  )
}

export function QuestionsView({ questions, title = 'Practice questions' }) {
  if (!questions?.length) return null
  return (
    <section style={{ marginTop: 22 }} aria-label="Practice questions">
      <h3 style={{ margin: '0 0 8px' }}>{title}</h3>
      <ol className="wf-qlist">
        {questions.map((q, i) => (
          <li key={i}>
            <div>{q.text}</div>
            {q.type === 'mcq' && (
              <ol type="a" className="wf-qoptions">
                {q.options.map((o, n) => <li key={n}><RichAnswerView text={o} inline /></li>)}
              </ol>
            )}
            {q.hint && <div className="wf-muted">Hint: {q.hint}</div>}
            {q.answer && <div className="wf-muted"><b>Answer:</b> <RichAnswerView text={q.answer} /></div>}
          </li>
        ))}
      </ol>
    </section>
  )
}
