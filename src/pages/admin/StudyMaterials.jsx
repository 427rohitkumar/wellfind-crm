import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BookOpen, Search, X, Layers, ListFilter } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  InputGroup,
  InputGroupText,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui'
import { BOARD_OPTIONS, CLASS_OPTIONS, CONTENT_TYPES, INITIAL_STUDY_MATERIALS } from './studyMaterialsData'

const BOARD_BADGE_MAP = Object.fromEntries(BOARD_OPTIONS.map((b) => [b.key, b.badge]))

export default function StudyMaterials() {
  const [searchParams] = useSearchParams()
  const [searchQuery, setSearchQuery] = useState('')
  const [boardFilter, setBoardFilter] = useState('')
  const [classFilter, setClassFilter] = useState(() => searchParams.get('class') || '')
  const [typeFilter, setTypeFilter] = useState('')
  const [viewMode, setViewMode] = useState('grouped') // 'grouped' | 'table'

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return INITIAL_STUDY_MATERIALS.filter((item) => {
      if (boardFilter && item.board !== boardFilter) return false
      if (classFilter && item.studentClass !== classFilter) return false
      if (typeFilter && item.contentType !== typeFilter) return false
      if (q) {
        const hay = `${item.title} ${item.subject} ${item.board} ${item.studentClass} ${item.contentType}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [searchQuery, boardFilter, classFilter, typeFilter])

  const groupedByBoardAndClass = useMemo(() => {
    const groups = {}
    for (const item of filtered) {
      const boardKey = item.board
      if (!groups[boardKey]) groups[boardKey] = {}
      if (!groups[boardKey][item.studentClass]) groups[boardKey][item.studentClass] = []
      groups[boardKey][item.studentClass].push(item)
    }
    return groups
  }, [filtered])

  const hasFilters = Boolean(searchQuery || boardFilter || classFilter || typeFilter)

  const clearFilters = () => {
    setSearchQuery('')
    setBoardFilter('')
    setClassFilter('')
    setTypeFilter('')
  }

  return (
    <div className="page__section space-y-6">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Study Materials</h1>
          <p className="page__description">
            Class-wise and board-wise academic content directory — notes, worksheets, formula sheets, and revision guides.
          </p>
        </div>
        <div className="page__action flex items-center gap-2">
          <div className="toggle-group" role="group" aria-label="View mode">
            <button
              type="button"
              className="toggle"
              data-state={viewMode === 'grouped' ? 'active' : undefined}
              onClick={() => setViewMode('grouped')}
            >
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Board &amp; Class View</span>
            </button>
            <button
              type="button"
              className="toggle"
              data-state={viewMode === 'table' ? 'active' : undefined}
              onClick={() => setViewMode('table')}
            >
              <ListFilter className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>List View</span>
            </button>
          </div>
        </div>
      </header>

      {/* Filters Toolbar */}
      <Card variant="bordered">
        <CardBody className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <InputGroup variant="search" className="w-full sm:w-64 lg:w-72">
              <InputGroupText aria-hidden="true">
                <Search className="w-4 h-4 text-muted-foreground" />
              </InputGroupText>
              <input
                type="search"
                placeholder="Search title, subject, board, class…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input"
                aria-label="Search study materials"
              />
            </InputGroup>

            <select
              value={boardFilter}
              onChange={(e) => setBoardFilter(e.target.value)}
              className="select text-xs"
              style={{ width: 'auto', minWidth: '150px' }}
              aria-label="Filter by board"
            >
              <option value="">All Boards</option>
              {BOARD_OPTIONS.map((b) => (
                <option key={b.key} value={b.key}>{b.label}</option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="select text-xs"
              style={{ width: 'auto', minWidth: '140px' }}
              aria-label="Filter by class"
            >
              <option value="">All Classes</option>
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="select text-xs"
              style={{ width: 'auto', minWidth: '150px' }}
              aria-label="Filter by content type"
            >
              <option value="">All Content Types</option>
              {CONTENT_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs text-muted-foreground">
                <X className="w-3.5 h-3.5 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </CardBody>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <CardBody className="p-10 text-center text-sm text-muted-foreground">
            No study materials match your selected board/class filters.
          </CardBody>
        </Card>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-4">
          {Object.entries(groupedByBoardAndClass).map(([boardName, classesObj]) => (
            <Card key={boardName}>
              <CardHeader variant="flex">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-primary" />
                  <h3 className="card__title">{boardName}</h3>
                  <Badge size="sm" variant={BOARD_BADGE_MAP[boardName] || 'neutral'}>
                    {Object.values(classesObj).reduce((sum, list) => sum + list.length, 0)} items
                  </Badge>
                </div>
              </CardHeader>
              <CardBody className="space-y-4">
                {Object.entries(classesObj).map(([clsName, items]) => (
                  <div key={clsName} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: '12px 14px', background: '#f8fafc' }}>
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                        {clsName}
                      </span>
                      <span className="text-xs text-muted-foreground">{items.length} {items.length === 1 ? 'material' : 'materials'}</span>
                    </div>
                    <div className="space-y-2">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: '10px 12px',
                            borderRadius: 8,
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          <div>
                            <div className="text-sm font-medium text-foreground">{item.title}</div>
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {item.subject} · {item.contentType} · Updated {item.updatedAt}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge size="sm" variant="neutral">{item.contentType}</Badge>
                            <Badge size="sm" variant={item.status === 'published' ? 'success' : 'warning'}>
                              {item.status === 'published' ? 'Published' : 'Draft'}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardBody>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader variant="flex">
            <div>
              <h3 className="card__title">All Study Materials</h3>
              <p className="card__description">
                {filtered.length} {filtered.length === 1 ? 'item' : 'items'} found
              </p>
            </div>
          </CardHeader>
          <CardBody style={{ padding: 0 }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Title</TableHeaderCell>
                  <TableHeaderCell>Board</TableHeaderCell>
                  <TableHeaderCell>Class</TableHeaderCell>
                  <TableHeaderCell>Subject</TableHeaderCell>
                  <TableHeaderCell>Type</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Updated</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="font-medium text-sm text-foreground">{item.title}</div>
                      <div className="text-xs text-muted-foreground font-mono">{item.id}</div>
                    </TableCell>
                    <TableCell>
                      <Badge size="sm" variant={BOARD_BADGE_MAP[item.board] || 'neutral'}>{item.board}</Badge>
                    </TableCell>
                    <TableCell className="text-xs font-medium">{item.studentClass}</TableCell>
                    <TableCell className="text-xs">{item.subject}</TableCell>
                    <TableCell className="text-xs">{item.contentType}</TableCell>
                    <TableCell>
                      <Badge size="sm" variant={item.status === 'published' ? 'success' : 'warning'}>
                        {item.status === 'published' ? 'Published' : 'Draft'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{item.updatedAt}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
