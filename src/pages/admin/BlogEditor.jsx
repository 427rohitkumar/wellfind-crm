import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ExternalLink, Save, Send } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { FormRow, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { createStudyMaterial, getStudyMaterial, updateStudyMaterial } from '@/services/studyMaterialService'
import { LinesField, SeoFields } from './ArticleParts'
import { toLines } from './articleData'
import NoteEditor from './NoteEditor'
import { WEB_BASE } from './openWebPreview'
import { BLOG_COURSE_NAME } from './PublicBlogs'
import { statusOf } from './studyMaterialsData'

const BLOG_CATEGORIES = ['Blog', 'Study Tips', 'Parenting', 'Exam Prep', 'Patna Education']

const toSlug = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 88)
    .replace(/-+$/g, '')

export default function BlogEditor() {
  const { id } = useParams()
  const { data, loading, error } = useLoad(() => (id ? getStudyMaterial(id) : null), [id])
  if (id && loading) return <PageLoader label="Loading blog post…" />
  if (error) {
    return (
      <div className="page__section">
        <Notice error={error} />
        <Link to="/admin/blogs">Back to Public Blog</Link>
      </div>
    )
  }
  return <BlogForm key={id || 'new'} doc={data?.doc || null} />
}

function BlogForm({ doc }) {
  const navigate = useNavigate()
  const [form, setForm] = useState(() => ({
    title: doc?.title || '',
    courseCategory: doc?.courseCategory || 'Blog',
    summary: doc?.summary || '',
    intro: doc?.intro || '',
    body: doc?.body || '',
    keyPoints: (doc?.keyPoints || []).join('\n'),
    urlSlug: doc?.urlSlug || '',
    metaTitle: doc?.metaTitle || '',
    metaDescription: doc?.metaDescription || '',
    focusKeyword: doc?.focusKeyword || '',
    shareImage: doc?.shareImage || '',
  }))
  const [slugTouched, setSlugTouched] = useState(() => Boolean(doc?.urlSlug))
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState({ error: '', success: '' })

  const change = (patch) => setForm((f) => ({ ...f, ...patch }))
  const onTitleChange = (val) => {
    setForm((f) => ({
      ...f,
      title: val,
      ...(slugTouched ? {} : { urlSlug: toSlug(val) }),
    }))
  }
  const onSlugChange = (val) => {
    setSlugTouched(Boolean(val.trim()))
    change({ urlSlug: val.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, '').slice(0, 88) })
  }

  const save = async (action) => {
    if (!form.title.trim()) {
      setMsg({ error: 'Blog title is required.', success: '' })
      return
    }
    setBusy(action || 'save')
    setMsg({ error: '', success: '' })
    const payload = {
      track: 'course',
      courseName: BLOG_COURSE_NAME,
      courseCategory: form.courseCategory || 'Blog',
      title: form.title.trim(),
      chapterTitle: form.title.trim(),
      contentType: 'Chapter Notes',
      access: 'public',
      summary: form.summary.trim(),
      intro: form.intro.trim(),
      body: form.body,
      keyPoints: toLines(form.keyPoints),
      urlSlug: toSlug(form.urlSlug || form.title),
      metaTitle: form.metaTitle.trim(),
      metaDescription: form.metaDescription.trim(),
      focusKeyword: form.focusKeyword.trim(),
      shareImage: form.shareImage.trim(),
      ...(action ? { action } : {}),
    }
    try {
      const res = doc ? await updateStudyMaterial(doc.id, payload) : await createStudyMaterial(payload)
      setMsg({
        error: '',
        success: action === 'publish' ? 'Blog published to /blog!' : 'Blog draft saved.',
      })
      if (!doc && res?.doc?.id) {
        navigate(`/admin/blogs/${res.doc.id}`, { replace: true })
      }
    } catch (e) {
      setMsg({ error: e.message || 'Could not save blog.', success: '' })
    } finally {
      setBusy('')
    }
  }

  const published = doc?.status === 'published'
  const slug = toSlug(form.urlSlug || form.title) || 'post'

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <nav className="breadcrumb mb-2">
            <span className="breadcrumb__item">
              <Link to="/admin/blogs" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <ChevronLeft size={14} /> Public Blog
              </Link>
            </span>
          </nav>
          <h1 className="page__title">{doc ? 'Edit Blog Post' : 'New Blog Post'}</h1>
          <p className="page__description">
            {doc ? `${statusOf(doc.status).label}. ` : ''}
            Write rich articles for parents &amp; students; published posts appear on /blog.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {published && doc?.id && (
            <a href={`${WEB_BASE}/blogs/${slug}`} target="_blank" rel="noreferrer" className="button button--outline">
              <ExternalLink size={15} /> View Live
            </a>
          )}
          <Button variant="outline" loading={busy === 'save'} disabled={Boolean(busy)} onClick={() => save('')}>
            <Save size={15} /> {published ? 'Save Changes' : 'Save Draft'}
          </Button>
          <Button loading={busy === 'publish'} disabled={Boolean(busy)} onClick={() => save('publish')}>
            <Send size={15} /> {published ? 'Update & Publish' : 'Publish to /blogs'}
          </Button>
        </div>
      </header>

      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20 }}>
        <Card style={{ padding: 18 }}>
          <FormRow label="Blog Title *">
            <input
              className={inputCls}
              value={form.title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="e.g., How to Choose the Best Home Tutor in Patna"
            />
          </FormRow>

          <FormRow label="URL Slug (Auto-generated from title for SEO)">
            <input
              className={inputCls}
              value={form.urlSlug}
              onChange={(e) => onSlugChange(e.target.value)}
              placeholder="auto-generated-from-blog-title"
            />
            <span className="wf-muted" style={{ display: 'block', marginTop: 4, fontSize: 12 }}>
              Live URL: <code>{`${WEB_BASE}/blogs/${slug}`}</code>
            </span>
          </FormRow>

          <FormRow label="Opening Intro (Short Hook)">
            <textarea
              className={inputCls}
              rows={2}
              value={form.intro}
              onChange={(e) => change({ intro: e.target.value })}
              placeholder="A brief opening paragraph shown at the top of the article…"
            />
          </FormRow>

          <div style={{ marginTop: 14 }}>
            <label className="wf-label" style={{ display: 'block', marginBottom: 6 }}>Article Body</label>
            <NoteEditor value={form.body} onChange={(val) => change({ body: val })} />
          </div>
        </Card>

        <Card style={{ padding: 18 }}>
          <h3 style={{ marginBottom: 12, fontSize: 15, fontWeight: 700 }}>Blog Settings &amp; SEO</h3>
          <FormRow label="Category">
            <select
              className={inputCls}
              value={form.courseCategory}
              onChange={(e) => change({ courseCategory: e.target.value })}
            >
              {BLOG_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </FormRow>

          <FormRow label="Summary / Excerpt (shown on /blog cards)">
            <textarea
              className={inputCls}
              rows={2}
              value={form.summary}
              onChange={(e) => change({ summary: e.target.value })}
              placeholder="1–2 sentence summary for the blog listing card…"
            />
          </FormRow>

          <LinesField
            label="Key Takeaways (one per line)"
            value={form.keyPoints}
            onChange={(val) => change({ keyPoints: val })}
            placeholder="Important takeaways shown at the bottom of the blog…"
          />

          <SeoFields form={form} change={change} doc={doc} webBase={WEB_BASE} />
        </Card>
      </div>
    </div>
  )
}
