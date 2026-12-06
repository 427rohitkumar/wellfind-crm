import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Badge, Button, Card, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { Notice, Pager } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { listStudyMaterials } from '@/services/studyMaterialService'
import { SUBJECT_SUGGESTIONS } from './paperMeta'
import { CONTENT_TYPES, COURSE_CATEGORIES, STUDY_BOARDS, STUDY_CLASSES, placeLine, statusOf } from './studyMaterialsData'

const PAGE_SIZE = 25

/** The filtered, paged list used by editors and teachers. Filters live in the address bar. */
export default function StudyLibrary({ base, fixed = {}, course = false, showStatus = true, emptyText }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const get = (key) => params.get(key) || ''
  const page = Number(params.get('page')) || 1
  const set = (changes) => {
    const next = new URLSearchParams(params)
    next.delete('page')
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  const [search, setSearch] = useState(get('search'))
  useEffect(() => {
    if (search.trim() === get('search')) return undefined
    const timer = setTimeout(() => set({ search: search.trim() }), 350)
    return () => clearTimeout(timer)
  })

  const query = {
    ...(course ? { courseCategory: get('category') } : { board: get('board'), studentClass: get('class'), subject: get('subject') }),
    contentType: get('type'),
    access: showStatus ? get('access') : '',
    search: get('search'),
    status: showStatus ? get('status') : '',
    page,
    limit: PAGE_SIZE,
    ...fixed,
  }
  const { data, loading, error } = useLoad(() => listStudyMaterials(query), [JSON.stringify(query)])
  const docs = data?.docs || []

  const select = (key, label, options) => (
    <select className={inputCls} style={{ width: 'auto', minWidth: 140 }} aria-label={label} value={get(key)} onChange={(e) => set({ [key]: e.target.value })}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  )

  const goTo = (p) => {
    const next = new URLSearchParams(params)
    next.set('page', String(p))
    setParams(next)
  }

  return (
    <>
      {showStatus && (
        <div className="toggle-group" role="group" aria-label="Status" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
          {['', 'pending_review', 'published', 'draft', 'rejected'].map((s) => (
            <button key={s || 'all'} type="button" className="toggle" data-state={get('status') === s ? 'active' : undefined} aria-pressed={get('status') === s} onClick={() => set({ status: s })}>
              <span>{s ? statusOf(s).label : 'All'}</span>
              <span className="badge badge--soft ms-2">{data?.statusCounts?.[s || 'all'] ?? '…'}</span>
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input className={inputCls} style={{ paddingLeft: 32 }} type="search" aria-label="Search study material" placeholder="Search title, chapter, course…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {course ? select('category', 'All categories', COURSE_CATEGORIES) : (
          <>
            {select('board', 'All boards', STUDY_BOARDS)}
            {select('class', 'All classes', STUDY_CLASSES)}
            {select('subject', 'All subjects', SUBJECT_SUGGESTIONS)}
          </>
        )}
        {select('type', 'All types', CONTENT_TYPES)}
        {showStatus && (
          <select className={inputCls} style={{ width: 'auto', minWidth: 140 }} aria-label="Who can read" value={get('access')} onChange={(e) => set({ access: e.target.value })}>
            <option value="">Public and private</option>
            <option value="public">Public only</option>
            <option value="private">Private only</option>
          </select>
        )}
      </div>

      <Notice error={error} />

      {loading ? <PageLoader label="Loading study materials…" /> : !docs.length ? (
        <Card><p className="wf-muted" style={{ padding: 28, textAlign: 'center', margin: 0 }}>{emptyText || 'No study material matches these filters.'}</p></Card>
      ) : (
        <Card>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Note</TableHeaderCell>
                <TableHeaderCell>Type</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell align="end">Open</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {docs.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <Link to={`${base}/${d.id}`} className="wf-cell-title">{d.title}</Link>
                    <div className="wf-cell-sub">{placeLine(d)} · by {d.createdByName}</div>
                  </TableCell>
                  <TableCell>{d.contentType}{d.videoCount ? ` · ${d.videoCount} video${d.videoCount > 1 ? 's' : ''}` : ''}</TableCell>
                  <TableCell>
                    <Badge size="sm" variant={statusOf(d.status).variant}>{statusOf(d.status).label}</Badge>
                    {d.access === 'private' && <Badge size="sm" variant="info" style={{ marginLeft: 6 }}>Private</Badge>}
                  </TableCell>
                  <TableCell align="end">
                    <div className="wf-actions">
                      <Button size="sm" variant="outline" onClick={() => navigate(`${base}/${d.id}`)}>{d.canReject ? 'Review' : 'View'}</Button>
                      {d.canEdit && <Button size="sm" variant="ghost" onClick={() => navigate(`${base}/${d.id}/edit`)}>Edit</Button>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pager data={{ page, totalPages: data.totalPages, totalDocs: data.totalDocs, hasPrevPage: page > 1, hasNextPage: page < data.totalPages }} page={page} onPage={goTo} />
        </Card>
      )}
    </>
  )
}
